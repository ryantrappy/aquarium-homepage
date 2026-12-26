import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  type NodeBuilder,
  type WebGPURenderer,
} from 'three/webgpu'
import {
  WEBGPU_CLAM_PRIMITIVE_ID,
  classifyWebGPUClamPart,
  createWebGPUClamUniforms,
  evaluateTridacnaMantleBand,
  evaluateWebGPUClamDisplacement,
  getWebGPUClamPart,
  isWebGPUClamMaterial,
  prepareWebGPUClam,
} from './webgpu-clam'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-clam (AQ-70.11.5 / AQ-173)', () => {
  it('evaluates smooth bounded Tridacna iridophore wave-banding across rest coordinates', () => {
    const samples = [
      evaluateTridacnaMantleBand(0, 0.1, 0),
      evaluateTridacnaMantleBand(0.03, 0.12, 0.02),
      evaluateTridacnaMantleBand(-0.04, 0.08, 0.05),
      evaluateTridacnaMantleBand(0.09, 0.15, -0.06),
    ]
    for (const s of samples) {
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(1)
    }
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.15)
    expect(evaluateTridacnaMantleBand(Number.NaN, 0, 0)).toBe(0.5)
  })

  it('deforms mantle breathing within sway bounds, pulls retracted mantle cleanly inside closing shell valves, and keeps hinge anchored', () => {
    // At rest (retract = 0, breathTime = 0), displacement is exact identity for both parts.
    const restMantle = evaluateWebGPUClamDisplacement(0.22, 0.24, 0.18, 0.9, 0.25, 'mantle', 0, 0)
    expect(restMantle.x).toBeCloseTo(0.22, 5)
    expect(restMantle.y).toBeCloseTo(0.24, 5)
    expect(restMantle.z).toBeCloseTo(0.18, 5)

    const restShell = evaluateWebGPUClamDisplacement(0.12, 0.19, 0.16, 0, 0, 'shell', 0, 2.5)
    expect(restShell).toEqual({ x: 0.12, y: 0.19, z: 0.16 })

    // Gentle continuous breathing moves the outer ruffled lip smoothly while staying inside the 0.014875 m sway margin.
    const breathA = evaluateWebGPUClamDisplacement(0.22, 0.24, 0.18, 0.92, 0.2, 'mantle', 0, 1.1)
    const breathB = evaluateWebGPUClamDisplacement(0.22, 0.24, 0.18, 0.92, 0.2, 'mantle', 0, 3.3)
    const dispA = Math.hypot(breathA.x - 0.22, breathA.y - 0.24, breathA.z - 0.18)
    const dispB = Math.hypot(breathB.x - 0.22, breathB.y - 0.24, breathB.z - 0.18)
    expect(Math.max(dispA, dispB)).toBeGreaterThan(0.001)
    expect(Math.max(dispA, dispB)).toBeLessThan(0.014875)
    expect(Math.hypot(breathA.x - breathB.x, breathA.y - breathB.y, breathA.z - breathB.z)).toBeGreaterThan(0.001)

    // Full protective flinch (retract = 1) pulls front outer mantle lip strongly inward & down into cavity.
    const frontLipRelaxed = { x: 0.20, y: 0.22, z: 0.20 }
    const frontLipRetracted = evaluateWebGPUClamDisplacement(
      frontLipRelaxed.x, frontLipRelaxed.y, frontLipRelaxed.z, 0.95, 0.5, 'mantle', 1, 2.0,
    )
    expect(Math.abs(frontLipRetracted.x)).toBeLessThan(Math.abs(frontLipRelaxed.x) - 0.04)
    expect(frontLipRetracted.z).toBeLessThan(frontLipRelaxed.z - 0.08)
    expect(frontLipRetracted.y).toBeLessThan(frontLipRelaxed.y - 0.03)

    // Outer front fluted shell rim closes slightly inward (smaller z) and lifts slightly around the ventral hinge.
    const frontShellRim = evaluateWebGPUClamDisplacement(0.0, 0.189, 0.16, 0, 0, 'shell', 1, 2.0)
    expect(frontShellRim.z).toBeLessThan(0.16 - 0.02)
    expect(frontShellRim.y).toBeGreaterThan(0.189)
    // Retracted mantle lip stays tucked behind the closing shell rim.
    expect(frontLipRetracted.z).toBeLessThan(frontShellRim.z)

    // Ventral shell hinge stays anchored on the sand bed (y = 0).
    const shellBase = evaluateWebGPUClamDisplacement(0.02, 0.0, -0.06, 0, 0, 'shell', 1, 2.0)
    expect(Math.hypot(shellBase.x - 0.02, shellBase.y, shellBase.z + 0.06)).toBeLessThan(1e-4)
  })

  it('separates authored shell and mantle materials, binds live WebGPU position/observer nodes, and ignores non-clam corals', () => {
    expect(classifyWebGPUClamPart('Mat_Tridacna_Shell_glTF')).toBe('shell')
    expect(classifyWebGPUClamPart('Mat_Tridacna_Mantle_glTF')).toBe('mantle')

    const geom = new BoxGeometry(0.1, 0.1, 0.1)
    const shellMat = new MeshStandardMaterial({ name: 'Mat_Tridacna_Shell_glTF' })
    const mantleMat = new MeshStandardMaterial({ name: 'Mat_Tridacna_Mantle_glTF' })
    const clamMesh = new Mesh(geom, [shellMat, mantleMat])
    clamMesh.userData.reefPrimitive = { id: WEBGPU_CLAM_PRIMITIVE_ID, role: 'coral-soft' }

    const otherMat = new MeshStandardMaterial({ name: 'OtherCoral' })
    const otherMesh = new Mesh(geom, otherMat)
    otherMesh.userData.reefPrimitive = { id: 'coral_01_acropora', role: 'coral-sps' }

    prepareWebGPUClam(clamMesh)
    prepareWebGPUClam(otherMesh)

    expect(isWebGPUClamMaterial(shellMat)).toBe(true)
    expect(isWebGPUClamMaterial(mantleMat)).toBe(true)
    expect(getWebGPUClamPart(shellMat)).toBe('shell')
    expect(getWebGPUClamPart(mantleMat)).toBe('mantle')
    expect(isWebGPUClamMaterial(otherMat)).toBe(false)

    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const clamUniforms = createWebGPUClamUniforms()
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture(), undefined, clamUniforms)
    library.bind(shellMat, { grade: { kind: 'coral', fluorescence: 0.1, subsurfaceRim: 0.1 } })
    library.bind(mantleMat, { grade: { kind: 'coral', fluorescence: 0.3, subsurfaceRim: 0.2 } })
    library.bind(otherMat, { grade: { kind: 'coral', fluorescence: 0.2, subsurfaceRim: 0.1 } })
    const shellNode = renderer.library.fromMaterial(shellMat) as MeshStandardNodeMaterial
    const mantleNode = renderer.library.fromMaterial(mantleMat) as MeshStandardNodeMaterial
    const otherNode = renderer.library.fromMaterial(otherMat) as MeshStandardNodeMaterial
    expect(shellNode.positionNode).not.toBeNull()
    expect(mantleNode.positionNode).not.toBeNull()
    expect(otherNode.positionNode).toBeNull()
    expect(shellNode.roughnessNode).not.toBeNull()
    expect(mantleNode.roughnessNode).not.toBeNull()
    expect(shellNode.colorNode).not.toBeNull()
    expect(mantleNode.colorNode).not.toBeNull()
    expect(mantleNode.emissiveNode).not.toBeNull()

    // Ensure Three's observer refreshes live clam uniforms even when the camera is stationary.
    const shellObserver = shellNode.setupObserver({ material: shellMat, object: clamMesh, context: {} } as unknown as NodeBuilder)
    const mantleObserver = mantleNode.setupObserver({ material: mantleMat, object: clamMesh, context: {} } as unknown as NodeBuilder)
    expect(shellObserver.hasNode).toBe(true)
    expect(mantleObserver.hasNode).toBe(true)

    geom.dispose()
    shellMat.dispose()
    mantleMat.dispose()
    otherMat.dispose()
  })
})
