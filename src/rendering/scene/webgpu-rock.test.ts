import { CubeTexture, DataTexture, MeshStandardMaterial, type MeshStandardNodeMaterial, WebGPURenderer } from 'three/webgpu'
import { describe, expect, it } from 'vitest'
import { createWebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { createSurfaceLibrary } from './webgpu-surfaces'
import {
  WEBGPU_ROCK_PIT_DARKENING,
  WEBGPU_ROCK_UNDERSIDE_BOUNCE,
  evaluateWebGPURockTone,
} from './webgpu-rock'

describe('WebGPU live rock', () => {
  it('keeps exposed limestone warm, with a distinct rose-violet crust under blue LEDs', () => {
    const [r, g, b] = evaluateWebGPURockTone(0.18, 0, 0)
    expect(r).toBeGreaterThan(g)
    expect(g).toBeGreaterThan(b)
    const [cr, cg, cb] = evaluateWebGPURockTone(0.18, 1, 0)
    expect(cr).toBeGreaterThan(cg * 1.8)
    expect(cb).toBeGreaterThan(cg * 1.8)
    expect(cg).toBeLessThan(g)
  })

  it('retains detail inside pores and bounds the brightest mineral inclusions', () => {
    const lit = evaluateWebGPURockTone(0.02, 0, 0)
    const recessed = evaluateWebGPURockTone(0.02, 0, 1)
    for (const [i, channel] of recessed.entries()) {
      expect(channel).toBeGreaterThan(0.04)
      expect(channel).toBeCloseTo(lit[i] * (1 - WEBGPU_ROCK_PIT_DARKENING))
    }
    for (const v of [0, 0.25, 1, 2, NaN]) {
      for (const channel of evaluateWebGPURockTone(v, 0, 0)) {
        expect(channel).toBeGreaterThan(0)
        expect(channel).toBeLessThanOrEqual(1)
      }
    }
  })

  it('binds relief and light-dependent sand bounce to the reef rock grade alone', () => {
    const [r, g, b] = WEBGPU_ROCK_UNDERSIDE_BOUNCE
    expect(b).toBeGreaterThan(g)
    expect(g).toBeGreaterThan(r)
    const renderer = new WebGPURenderer({ canvas: { width: 1, height: 1 } as HTMLCanvasElement })
    const lights = createWebGPUPhotoperiodUniforms()
    const probe = new CubeTexture()
    const led = new DataTexture()
    const details = new DataTexture()
    const library = createSurfaceLibrary(renderer, probe, led, undefined, lights)
    const rock = new MeshStandardMaterial()
    const plain = new MeshStandardMaterial()
    try {
      library.bind(rock, { grade: { kind: 'rock', stoneMap: details } })
      library.bind(plain, {})
      for (const material of [rock, plain]) {
        const node = renderer.library.fromMaterial(material) as MeshStandardNodeMaterial
        const dependencies = new Set<unknown>()
        node.normalNode?.traverse(child => {
          if ('value' in child) dependencies.add(child.value)
        })
        node.emissiveNode?.traverse(child => dependencies.add(child))
        expect(dependencies.has(details)).toBe(material === rock)
        expect(dependencies.has(lights.rockBounceScale)).toBe(material === rock)
      }
    } finally {
      library.dispose()
      for (const resource of [rock, plain, probe, led, details]) resource.dispose()
    }
  })
})
