import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import * as THREE from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { getSurfaceInputs } from './surface-inputs'
import { applyCaustics, createCaustics } from './caustics'
import { REEF_FRESH_WIDE_LAYOUT } from './reef-fresh'
import { applyReefVisibility, loadReefVisibility } from './reef-visibility'

afterEach(() => vi.unstubAllGlobals())

it('samples the raised arch and shares its local-space light field with caustics', async () => {
  const asset = readFileSync('src/rendering/assets/reef-fresh/visibility.bin')
  vi.stubGlobal('fetch', async () => new Response(asset))
  const grid = (await loadReefVisibility())!
  expect(grid.internalFormat).toBe('RGB8')
  const { data, width, height, depth } = grid.image
  expect([width, height, depth]).toEqual([160, 80, 64])
  const sky = (y: number) => data![((32 * height + y) * width + 80) * 3 + 1]!
  expect(sky(26)).toBeLessThan(100)
  expect(sky(60)).toBe(255)
  const material = new THREE.MeshStandardMaterial()
  const light = createCaustics(8)
  applyCaustics(material, light)
  applyReefVisibility(material, grid, REEF_FRESH_WIDE_LAYOUT)
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
  expect(shader.uniforms.uReefVisibility.value).toBe(grid)
  expect(shader.fragmentShader).toContain('texture(uReefVisibility')
  expect(shader.fragmentShader).toContain('fixtureVisibility')
  light.dispose()
  grid.dispose()
})

it('keeps live lighting available if the bake is missing or incomplete', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }))
  expect(await loadReefVisibility()).toBeUndefined()
  vi.stubGlobal('fetch', async () => new Response(gzipSync('short')))
  expect(await loadReefVisibility()).toBeUndefined()
})

it('preserves the visibility channels while packing four-byte texels for WebGPU', async () => {
  const asset = readFileSync('src/rendering/assets/reef-fresh/visibility-webgpu.bin')
  const fetch = vi.fn(async (_url: URL) => new Response(asset))
  vi.stubGlobal('fetch', fetch)
  const native = (await loadReefVisibility(true))!
  expect(fetch.mock.calls[0][0].pathname).toMatch(/\/visibility-webgpu\.bin$/)
  expect(native.format).toBe(THREE.RGBAFormat)
  const rgba = native.image.data as Uint8Array
  const rgb = new Uint8Array(gunzipSync(asset))
  expect(rgba.length).toBe(160 * 80 * 64 * 4)
  for (const i of [0, 161, 360513, 160 * 80 * 64 - 1]) {
    expect(rgba.slice(i*4, i*4 + 3)).toEqual(rgb.slice(i*3, i*3 + 3))
    expect(rgba[i*4+3]).toBe(255)
  }
  native.dispose()
})

it('keeps older RGB-only WebGPU bakes usable without contact shading', async () => {
  const asset = readFileSync('src/rendering/assets/reef-fresh/visibility.bin')
  vi.stubGlobal('fetch', async () => new Response(asset))
  const native = (await loadReefVisibility(true))!
  const material = new THREE.MeshStandardMaterial()
  applyReefVisibility(material, native, REEF_FRESH_WIDE_LAYOUT)
  expect(getSurfaceInputs(material)!.visibility!.grid).toBe(native)
  expect(getSurfaceInputs(material)!.visibility!.contacts).toBeUndefined()
  native.dispose()
  material.dispose()
})

it('restricts contact light to the appropriate mounts and releases it with the grid', async () => {
  const asset = readFileSync('src/rendering/assets/reef-fresh/visibility-webgpu.bin')
  vi.stubGlobal('fetch', async () => new Response(asset))
  const native = (await loadReefVisibility(true))!
  const material = new THREE.MeshStandardMaterial()
  applyReefVisibility(material, native, REEF_FRESH_WIDE_LAYOUT)
  const contacts = getSurfaceInputs(material)!.visibility!.contacts!
  const data = contacts.image.data as Uint8Array
  const at = (x: number, y: number, z: number) => {
    const start = 4 * ((z * 80 + y) * 160 + x)
    return data.slice(start, start + 4)
  }
  // Sample the Acan and chalice feet, then the lowered leading edge
  // of the cushion where the green tissue meets the sloping shelf.
  for (const [sample, channel] of [
    [at(63, 18, 42), 0], [at(59, 10, 45), 2], [at(105, 28, 33), 1],
  ] as const) {
    expect(sample[3]).toBeGreaterThan(120)
    expect(sample[channel]).toBeGreaterThan(170)
    expect(sample[channel]).toBeGreaterThan(sample[(channel + 1) % 3] * 1.5)
    expect(sample[channel]).toBeGreaterThan(sample[(channel + 2) % 3] * 1.5)
  }
  expect([...at(80, 60, 50)]).toEqual([0, 0, 0, 0])
  const dispose = vi.spyOn(contacts, 'dispose')
  native.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  material.dispose()
})
