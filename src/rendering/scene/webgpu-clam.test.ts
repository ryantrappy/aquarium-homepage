import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { NodeIO, type Primitive } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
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
  writeWebGPUClamUniforms,
} from './webgpu-clam'
import { reefFreshAssetUrls } from './reef-fresh'
import { createSurfaceLibrary } from './webgpu-surfaces'

// Project the two real primitives toward the overview camera. Bucket at
// 0.004 local units so UV seams and the two shell tessellations agree.
// The relaxed margin drapes over the rim. As it folds away, no patches
// of blue should appear further down the outside of the shell.
function overhang(shell: Primitive, mantle: Primitive, retract: number, seconds: number) {
  const cols = 150, rows = 100
  const front = new Float32Array(cols * rows).fill(-Infinity)
  const rim = new Float32Array(cols).fill(-Infinity)
  let depth = 0
  for (const part of ['shell', 'mantle'] as const) {
    const primitive = part === 'shell' ? shell : mantle
    const p = primitive.getAttribute('POSITION')!.getArray()!
    const mask = primitive.getAttribute('TEXCOORD_1')!.getArray()!
    for (let i = 0; i < p.length / 3; i++) {
      const { x, y, z } = evaluateWebGPUClamDisplacement(
        p[3 * i], p[3 * i + 1], p[3 * i + 2], mask[2 * i], mask[2 * i + 1], part, retract, seconds,
      )
      const h = y - .15 * z
      const col = Math.floor((x + .30) * 250)
      const cell = Math.floor((h + .02) * 250) * cols + col
      if (part === 'shell') {
        // Ignore the far valve visible across the open throat.
        if (z < .36 * (y - .015) - .0736 + .16 * x) continue
        front[cell] = Math.max(front[cell], z)
        rim[col] = Math.max(rim[col], h)
      } else if (Number.isFinite(front[cell]) && z > front[cell] + .001) {
        depth = Math.max(depth, rim[col] - h)
      }
    }
  }
  return depth
}

it.each(['standard', 'medium', 'max'] as const)('keeps the %s mantle behind the closing valve', async tier => {
  const draco = createRequire(import.meta.url)('draco3dgltf') as { createDecoderModule(): Promise<unknown> }
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() })
  const urls = reefFreshAssetUrls(tier, pathToFileURL(resolve('public')).href, true)
  const doc = await io.read(fileURLToPath(urls.corals[WEBGPU_CLAM_PRIMITIVE_ID]))
  const parts = doc.getRoot().listMeshes()[0].listPrimitives()
  const shell = parts.find(p => p.getMaterial()?.getName().includes('Shell'))!
  const mantle = parts.find(p => p.getMaterial()?.getName().includes('Mantle'))!
  const depth = [0, .25, .4, .5, .625, .75, .9, 1].map((r, i) => overhang(shell, mantle, r, i * .44))
  expect(depth[0]).toBeGreaterThan(.02)
  expect(depth[1]).toBeLessThan(.025)
  expect(Math.max(...depth.slice(2))).toBeLessThan(.016)
  expect(Math.max(...depth.slice(4))).toBeLessThan(.008)
  expect(depth.at(-1)).toBe(0)
})

describe('webgpu-clam (AQ-70.11.5 / AQ-173)', () => {
  it('rolls the overhang clear before sinking, returning through the same poses on recovery', () => {
    const uniforms = createWebGPUClamUniforms()
    const fold = uniforms.uClamFold.value
    writeWebGPUClamUniforms(uniforms, .22, 1)
    const early = fold.clone()
    expect(early.x).toBeGreaterThan(0)
    expect(early.z).toBe(0)
    expect(early.w).toBeGreaterThan(0)
    writeWebGPUClamUniforms(uniforms, 1.1, 2)
    expect(fold.toArray()).toEqual([1, 1, 1, 0])
    writeWebGPUClamUniforms(uniforms, .22, 3)
    expect(fold).toEqual(early)
    writeWebGPUClamUniforms(uniforms, NaN, -1)
    expect(fold.toArray()).toEqual([0, 0, 0, 0])
    expect(uniforms.uClamBreathTime.value).toBe(0)
  })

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
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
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
