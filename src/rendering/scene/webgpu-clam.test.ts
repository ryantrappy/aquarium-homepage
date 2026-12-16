import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  type WebGPURenderer,
} from 'three/webgpu'
import {
  WEBGPU_CLAM_PRIMITIVE_ID,
  classifyWebGPUClamPart,
  evaluateTridacnaMantleBand,
  getWebGPUClamPart,
  isWebGPUClamMaterial,
  prepareWebGPUClam,
} from './webgpu-clam'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-clam (AQ-70.11.5)', () => {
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

  it('separates authored shell and mantle materials cleanly and ignores non-clam corals', () => {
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
    const shellNode = renderer.library.fromMaterial(shellMat) as MeshStandardNodeMaterial
    const mantleNode = renderer.library.fromMaterial(mantleMat) as MeshStandardNodeMaterial
    expect(shellNode.roughnessNode).not.toBeNull()
    expect(mantleNode.roughnessNode).not.toBeNull()
    expect(shellNode.colorNode).not.toBeNull()
    expect(mantleNode.colorNode).not.toBeNull()

    geom.dispose()
    shellMat.dispose()
    mantleMat.dispose()
    otherMat.dispose()
  })
})
