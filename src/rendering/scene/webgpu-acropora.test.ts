import { describe, expect, it } from 'vitest'
import {
  CubeTexture,
  DataTexture,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  type WebGPURenderer,
} from 'three/webgpu'
import { evaluateAcroporaCoralliteWrap } from './webgpu-acropora'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-acropora (AQ-70.11.6)', () => {
  it('lifts steep downward corallite undersides gently while leaving sunlit faces untouched', () => {
    // Upward-facing sunlit facets get zero wrap fill (no chalky washout).
    expect(evaluateAcroporaCoralliteWrap(0.5, 0.8)).toBe(0)
    expect(evaluateAcroporaCoralliteWrap(0.1, 0.5)).toBe(0)

    // Steep downward radial corallite undersides get restrained subsurface lift.
    const baseShade = evaluateAcroporaCoralliteWrap(-0.8, 0.1)
    const tipShade = evaluateAcroporaCoralliteWrap(-0.8, 0.9)
    expect(baseShade).toBeGreaterThan(0.03)
    expect(tipShade).toBeGreaterThan(baseShade)
    expect(tipShade).toBeLessThanOrEqual(0.11)
    expect(evaluateAcroporaCoralliteWrap(Number.NaN, 0.5)).toBe(0)
  })

  it('wires waxy coenosarc roughness and soft corallite shading onto branching SPS materials', () => {
    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
    const mat = new MeshStandardMaterial({ color: 0x6a5899 })
    library.bind(mat, { grade: { kind: 'coral', fluorescence: 0.24, subsurfaceRim: 0.18, branchHeight: 0.48 } })

    const node = renderer.library.fromMaterial(mat) as MeshStandardNodeMaterial
    expect(node.roughnessNode).not.toBeNull()
    expect(node.emissiveNode).not.toBeNull()
    mat.dispose()
  })
})
