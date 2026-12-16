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
  evaluateTridacnaMantleBand,
  isWebGPUClamMaterial,
  prepareWebGPUClam,
} from './webgpu-clam'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-clam (AQ-70.11.5)', () => {
  it('generates bounded sinuous mantle iridophore wave-banding across rest coordinates', () => {
    const samples: number[] = []
    for (let i = 0; i < 48; i++) {
      const x = (i % 8) * 0.06 - 0.24
      const z = Math.floor(i / 8) * 0.06 - 0.18
      const v = evaluateTridacnaMantleBand(x, 0.08, z)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
      samples.push(v)
    }
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.55)
    expect(evaluateTridacnaMantleBand(Number.NaN, 0, 0)).toBe(0.5)
  })

  it('registers only Tridacna clam materials and applies WebGPU iridescent mantle shading', () => {
    const mat = new MeshStandardMaterial({ color: 0x1030b8 })
    const clamMesh = new Mesh(new BoxGeometry(), mat)
    clamMesh.userData.reefPrimitive = { id: WEBGPU_CLAM_PRIMITIVE_ID, role: 'coral-soft' }

    const otherMat = new MeshStandardMaterial()
    const otherMesh = new Mesh(new BoxGeometry(), otherMat)
    otherMesh.userData.reefPrimitive = { id: 'coral_01_acropora_staghorn_left', role: 'coral-rigid' }

    prepareWebGPUClam(clamMesh)
    prepareWebGPUClam(otherMesh)
    expect(isWebGPUClamMaterial(mat)).toBe(true)
    expect(isWebGPUClamMaterial(otherMat)).toBe(false)

    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
    library.bind(mat, { grade: { kind: 'coral', fluorescence: 0.22, subsurfaceRim: 0.24 } })
    const node = renderer.library.fromMaterial(mat) as MeshStandardNodeMaterial
    expect(node.roughnessNode).not.toBeNull()
    expect(node.emissiveNode).not.toBeNull()

    clamMesh.geometry.dispose()
    otherMesh.geometry.dispose()
    mat.dispose()
    otherMat.dispose()
  })
})
