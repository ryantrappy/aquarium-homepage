import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  SkinnedMesh,
  type WebGPURenderer,
} from 'three/webgpu'
import { applyCaustics, createCaustics } from './caustics'
import { getSurfaceInputs } from './surface-inputs'
import { bindFishFlexToModel } from './fish-flex-material'
import { createWebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import {
  WEBGPU_CAUSTIC_DISPERSION,
  WEBGPU_CAUSTIC_REEF_SCALE,
  WEBGPU_CAUSTIC_SAND_SCALE,
  evaluateCausticShadowGate,
  evaluateFishCausticFactor,
  evaluateOrganicCausticLayer,
} from './webgpu-caustics'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { bakeReefCaustics } from './webgpu-refraction'
import { createWaterDisturbances } from './water-disturbances'

it.each([256, 512])('bakes a continuous, repeatable %dpx refraction pattern in the spare green channel', size => {
  const bytes = new Uint8Array(size * size * 4).fill(91)
  const texture = new DataTexture(bytes, size, size)
  bakeReefCaustics(texture)
  const first = bytes.slice()
  const value = (x: number, y: number) => first[4 * (y * size + x) + 1]
  let total = 0, peaks = 0, interior = 0, seam = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const light = value(x, y)
      total += light
      if (light > 192) peaks++
      const dx = Math.abs(light - value((x + 1) % size, y))
      const dy = Math.abs(light - value(x, (y + 1) % size))
      if (x === size - 1) seam += dx
      else interior += dx
      if (y === size - 1) seam += dy
      else interior += dy
    }
  }
  // Wrapping has comparable contrast to a step inside the tile. Both
  // quality levels preserve a broad dim field with sparse focal ridges.
  expect(seam * (size - 1)).toBeLessThan(2 * interior)
  expect(total / (size * size)).toBeGreaterThan(29)
  expect(total / (size * size)).toBeLessThan(44)
  expect(peaks / (size * size)).toBeGreaterThan(.01)
  expect(peaks / (size * size)).toBeLessThan(.08)
  expect(first.every((byte, i) => i % 4 === 1 || byte === 91)).toBe(true)
  bakeReefCaustics(texture)
  expect(bytes.every((byte, i) => first[i] === byte)).toBe(true)
  texture.dispose()
})

describe('webgpu-caustics (AQ-70.6.3)', () => {
  it('extinguishes caustics in cast shadows and ramps cleanly into direct overhead light', () => {
    // Deep cast shadow (ambient/fill only: lit/albedo <= 0.30) must gate to 0.
    expect(evaluateCausticShadowGate(0.05, 0.5)).toBe(0)
    expect(evaluateCausticShadowGate(0.15, 0.5)).toBe(0)
    // Mid-penumbra transitions smoothly strictly between 0 and 1.
    const penumbra = evaluateCausticShadowGate(0.27, 0.5)
    expect(penumbra).toBeGreaterThan(0.2)
    expect(penumbra).toBeLessThan(0.8)
    // Directly lit surface (lit/albedo >= 0.78) reaches full strength.
    expect(evaluateCausticShadowGate(0.45, 0.5)).toBe(1)
    expect(evaluateCausticShadowGate(0.95, 0.5)).toBe(1)
    // Non-finite inputs fail safely to 0.
    expect(evaluateCausticShadowGate(Number.NaN, 0.5)).toBe(0)
    expect(evaluateCausticShadowGate(0.5, Number.POSITIVE_INFINITY)).toBe(0)
  })

  it('produces organic curl-warped filaments bounded in [0, 1] that evolve with time', () => {
    const samplesT0: number[] = []
    const samplesT3: number[] = []
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * 0.43 - 1.5
      const y = Math.floor(i / 8) * 0.43 - 1.5
      const v0 = evaluateOrganicCausticLayer(x, y, 0)
      const v3 = evaluateOrganicCausticLayer(x, y, 3.2)
      expect(v0).toBeGreaterThanOrEqual(0)
      expect(v0).toBeLessThanOrEqual(1)
      expect(v3).toBeGreaterThanOrEqual(0)
      expect(v3).toBeLessThanOrEqual(1)
      samplesT0.push(v0)
      samplesT3.push(v3)
    }
    // Network should have both bright ridges and dark interiors (not flat).
    const maxVal = Math.max(...samplesT0)
    const minVal = Math.min(...samplesT0)
    expect(maxVal - minVal).toBeGreaterThan(0.25)
    // Time evolution shifts the filaments across the bed.
    const meanDelta =
      samplesT0.reduce((sum, v, idx) => sum + Math.abs(v - samplesT3[idx]!), 0) / samplesT0.length
    expect(meanDelta).toBeGreaterThan(0.01)
    // Non-finite inputs fail safely to 0.
    expect(evaluateOrganicCausticLayer(Number.NaN, 0, 0)).toBe(0)
  })

  it('wires post-shadow outputNode caustics without unmasked caustic emissive glow', () => {
    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
    const caustics = createCaustics(32)
    const mat = new MeshStandardMaterial({ color: 0xd8d0c0 })
    applyCaustics(mat, caustics, { scaleA: 0.235, scaleB: 0.49, maxAdd: 0.34, darkening: 0.22 })
    const inputs = getSurfaceInputs(mat)!
    library.bind(mat, inputs)

    const node = renderer.library.fromMaterial(mat) as MeshStandardNodeMaterial
    expect(node.outputNode).not.toBeNull()
    const samples = new Set()
    node.outputNode!.traverse(child => {
      if ('value' in child && child.value === caustics.uniforms.uCausticMap.value) samples.add(child)
    })
    // Non-sand surfaces share two lookups across all three color channels.
    expect(samples.size).toBe(2)
    expect(WEBGPU_CAUSTIC_SAND_SCALE).toBeGreaterThan(WEBGPU_CAUSTIC_REEF_SCALE)
    expect(WEBGPU_CAUSTIC_DISPERSION).toBeGreaterThan(0)
    expect(WEBGPU_CAUSTIC_DISPERSION).toBeLessThan(0.06)

    // Verify caustics time freezes at 0 under pause or reduced motion.
    caustics.update(4.5, false, false)
    expect(caustics.uniforms.uCausticTime.value).toBeCloseTo(4.5)
    caustics.update(4.5, true, false)
    expect(caustics.uniforms.uCausticTime.value).toBe(0)
    caustics.update(4.5, false, true)
    expect(caustics.uniforms.uCausticTime.value).toBe(0)
    caustics.dispose()
  })
})

it('confines the moving highlights to lit upper flanks and attenuates depth and actinic light', () => {
  const lighting = createWebGPUPhotoperiodUniforms()
  const daylight = lighting.fishCausticGainScale.value
  lighting.apply({ daylight: 0, sunset: 1, actinic: 0 })
  const sunset = lighting.fishCausticGainScale.value
  lighting.apply({ daylight: 0, sunset: 0, actinic: 1 })
  const actinic = lighting.fishCausticGainScale.value
  const bright = evaluateFishCausticFactor(0.8, 1, 1, daylight, 1.2, 1)
  expect(bright).toBeGreaterThan(1.15)
  expect(bright).toBeLessThanOrEqual(1.24)
  expect(evaluateFishCausticFactor(-0.25, 1, 1, daylight, 1.2, 1)).toBe(1)
  expect(evaluateFishCausticFactor(0.8, 1, 0, daylight, 1.2, 1)).toBe(1)
  expect(evaluateFishCausticFactor(0.8, 6, 1, daylight, 1.2, 1)).toBeLessThan(1.06)
  expect(evaluateFishCausticFactor(0.8, 1, 1, daylight, 0, 0)).toBeGreaterThanOrEqual(0.975)
  expect(evaluateFishCausticFactor(0.8, 1, 1, sunset, 1.2, 1)).toBeLessThan(bright)
  expect(evaluateFishCausticFactor(0.8, 1, 1, actinic, 1.2, 1)).toBeLessThan(1.1)
})

it('samples the two shared wave layers with the live swimmer phase and skips separate eye and fin surfaces', () => {
  const renderer = {
    library: {
      fromMaterial: (source: MeshStandardMaterial) => {
        const node = new MeshStandardNodeMaterial()
        Object.assign(node, { defines: source.defines })
        return node
      },
    },
  } as unknown as WebGPURenderer
  const lighting = createWebGPUPhotoperiodUniforms()
  const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture(), undefined, lighting)
  const caustics = createCaustics(32)
  const water = createWaterDisturbances().uniforms
  caustics.uniforms.uReefWaveTime = water.time
  caustics.uniforms.uReefShimmerTime = water.shimmerTime
  const source = new MeshStandardMaterial()
  const mesh = new SkinnedMesh(new BoxGeometry(0.4, 1.1, 2), source)
  const binding = bindFishFlexToModel(mesh, 'ocellaris-clownfish', 42)!
  const material = mesh.material
  applyCaustics(material, caustics, { skinned: true })
  library.bind(material, getSurfaceInputs(material)!)

  function readSampling() {
    const node = renderer.library.fromMaterial(material) as MeshStandardNodeMaterial
    const samples = new Set()
    const inputs = new Set()
    node.outputNode!.traverse(child => {
      if ('value' in child && child.value === caustics.texture) samples.add(child)
      if ('object' in child) inputs.add(child.object)
      if (child === lighting.fishCausticGainScale) inputs.add(child)
    })
    return { samples, inputs }
  }

  const flank = readSampling()
  expect(flank.samples.size).toBe(2)
  expect(flank.inputs.has(caustics.uniforms.uCausticTime)).toBe(true)
  expect(flank.inputs.has(water.time)).toBe(true)
  expect(flank.inputs.has(water.shimmerTime)).toBe(true)
  expect(flank.inputs.has(lighting.fishCausticGainScale)).toBe(true)
  for (const part of ['FISH_EYE', 'FISH_FIN']) {
    material.defines = { [part]: 1 }
    expect(readSampling().samples.size).toBe(0)
  }
  binding.dispose()
  source.dispose()
  mesh.geometry.dispose()
  caustics.dispose()
})
