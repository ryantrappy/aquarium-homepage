import {
  CubeTexture, DataTexture, LinearMipmapLinearFilter, MeshStandardMaterial, MeshStandardNodeMaterial,
  RepeatWrapping, type WebGPURenderer,
} from 'three/webgpu'
import { expect, it, vi } from 'vitest'
import { createCoralliteMap } from './webgpu-corallites'
import { createSurfaceLibrary } from './webgpu-surfaces'

it('produces repeatable, mipmapped cups with recessed mouths and raised rims', () => {
  const a = createCoralliteMap(), b = createCoralliteMap()
  expect(a.image.data).not.toBe(b.image.data)
  expect(a.wrapS).toBe(RepeatWrapping)
  expect(a.wrapT).toBe(RepeatWrapping)
  expect(a.generateMipmaps).toBe(true)
  expect(a.minFilter).toBe(LinearMipmapLinearFilter)
  const p = a.image.data as Uint8Array
  expect(p.every((n, i) => n === b.image.data![i])).toBe(true)
  let rims = 0, rimHeight = 0, mouths = 0, mouthHeight = 0
  for (let i = 0; i < p.length; i += 4) {
    if (p[i] > 160) { rims++; rimHeight += p[i + 3] }
    if (p[i + 1] > 200) { mouths++; mouthHeight += p[i + 3] }
  }
  expect(mouths).toBeGreaterThan(1000)
  expect(rims).toBeGreaterThan(1000)
  expect(rimHeight / rims).toBeGreaterThan(mouthHeight / mouths + 64)
  a.dispose()
  b.dispose()
})

it('uses a single disposable detail map across the native coral materials', () => {
  const renderer = {
    library: { fromMaterial: () => new MeshStandardNodeMaterial() },
  } as unknown as WebGPURenderer
  const probe = new CubeTexture(), led = new DataTexture()
  const library = createSurfaceLibrary(renderer, probe, led)
  for (const tissue of ['acan', 'bubble', 'cushion', 'plate', 'torch', 'zoanthid'] as const) {
    const material = new MeshStandardMaterial()
    library.bind(material, { tissue })
    const node = renderer.library.fromMaterial(material) as MeshStandardNodeMaterial
    expect(node.colorNode).not.toBeNull()
    expect(node.emissiveNode).not.toBeNull()
    expect(node.roughnessNode).not.toBeNull()
    if (['acan', 'plate', 'cushion'].includes(tissue)) expect(node.normalNode).not.toBeNull()
    node.dispose()
    material.dispose()
  }
  const dispose = vi.spyOn(DataTexture.prototype, 'dispose')
  try {
    library.dispose()
    expect(dispose).toHaveBeenCalledOnce()
    expect(dispose.mock.contexts[0]).not.toBe(led)
  } finally {
    dispose.mockRestore()
    probe.dispose()
    led.dispose()
  }
})
