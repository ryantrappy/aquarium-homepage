import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import * as THREE from 'three'
import { afterEach, expect, it, vi } from 'vitest'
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
