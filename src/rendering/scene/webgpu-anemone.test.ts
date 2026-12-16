import { describe, expect, it, vi } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  type WebGPURenderer,
} from 'three/webgpu'
import {
  WEBGPU_ANEMONE_PRIMITIVE_ID,
  evaluateAnemoneBubbleProfile,
  isWebGPUAnemoneMaterial,
  prepareWebGPUAnemone,
  sculptWebGPUAnemoneGeometry,
} from './webgpu-anemone'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-anemone (AQ-70.11.4)', () => {
  it('forms a distinct plump bubble-tip profile peaking near t=0.77 and tapering at base/tip', () => {
    expect(evaluateAnemoneBubbleProfile(0)).toBe(0)
    const stalk = evaluateAnemoneBubbleProfile(0.35)
    const bulb = evaluateAnemoneBubbleProfile(0.77)
    const tip = evaluateAnemoneBubbleProfile(1.0)
    expect(bulb).toBeGreaterThan(stalk * 2)
    expect(bulb).toBeGreaterThan(tip * 3)
    expect(evaluateAnemoneBubbleProfile(Number.NaN)).toBe(0)
  })

  it('sculpts anemone geometry idempotently and binds translucent WebGPU tissue shading', () => {
    const geom = new BoxGeometry(0.1, 0.1, 0.1)
    const count = geom.getAttribute('position').count
    const uv1 = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      uv1[i * 2] = i % 2 === 0 ? 0.0 : 0.8
      uv1[i * 2 + 1] = 0.42
    }
    geom.setAttribute('uv1', new Float32BufferAttribute(uv1, 2))
    const sculpted = sculptWebGPUAnemoneGeometry(geom)
    expect(sculpted).not.toBe(geom)

    const mat = new MeshStandardMaterial()
    const mesh = new Mesh(geom, mat)
    mesh.userData.reefPrimitive = { id: WEBGPU_ANEMONE_PRIMITIVE_ID, role: 'coral-soft' }

    prepareWebGPUAnemone(mesh)
    expect(isWebGPUAnemoneMaterial(mat)).toBe(true)
    const sculptedRef = mesh.geometry
    expect(sculptedRef).not.toBe(geom)
    const disposeSpy = vi.spyOn(sculptedRef, 'dispose')

    // Second prepare must be idempotent and never register a duplicate clone/listener.
    prepareWebGPUAnemone(mesh)
    expect(mesh.geometry).toBe(sculptedRef)

    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
    library.bind(mat, { grade: { kind: 'coral', fluorescence: 0.24, subsurfaceRim: 0.3 } })
    const node = renderer.library.fromMaterial(mat) as MeshStandardNodeMaterial
    expect(node.transparent).toBe(true)
    expect(node.opacityNode).not.toBeNull()
    expect(node.roughnessNode).not.toBeNull()

    // Disposing the original reef-fresh owned source geometry must tear down the sculpted clone exactly once.
    geom.dispose()
    geom.dispose()
    expect(disposeSpy).toHaveBeenCalledTimes(1)

    sculpted.dispose()
    mat.dispose()
  })
})
