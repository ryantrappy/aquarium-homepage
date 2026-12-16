import { describe, expect, it } from 'vitest'
import {
  WEBGPU_FISH_EYE_ROUGHNESS_RANGE,
  WEBGPU_FISH_FIN_ROUGHNESS_RANGE,
  WEBGPU_FISH_SKIN_ROUGHNESS_RANGE,
  evaluateWebGPUFishRoughness,
} from './webgpu-fish-shading'

describe('webgpu-fish-shading (AQ-70.8.4)', () => {
  it('replaces the chalky 0.54 matte floor with wet mucus specular roughness while keeping eyes glossy', () => {
    // Glassy eyes stay clamped within [0.04, 0.14] matching shadeWebGPUFish.
    expect(evaluateWebGPUFishRoughness(0.08, true, false)).toBeCloseTo(0.08, 4)
    expect(evaluateWebGPUFishRoughness(0.3, true, false)).toBeCloseTo(WEBGPU_FISH_EYE_ROUGHNESS_RANGE[1], 4)
    expect(evaluateWebGPUFishRoughness(0.01, true, false)).toBeCloseTo(WEBGPU_FISH_EYE_ROUGHNESS_RANGE[0], 4)

    // Scaled fish flanks drop well below the legacy 0.54 matte floor into [0.24, 0.38].
    const flank = evaluateWebGPUFishRoughness(0.65, false, false)
    expect(flank).toBeGreaterThanOrEqual(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[0])
    expect(flank).toBeLessThanOrEqual(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[1])
    expect(flank).toBeLessThan(0.54)

    // Fin membranes stay sleek and translucent within [0.18, 0.34].
    const fin = evaluateWebGPUFishRoughness(0.50, false, true)
    expect(fin).toBeGreaterThanOrEqual(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[0])
    expect(fin).toBeLessThanOrEqual(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[1])

    // Non-finite input falls back safely.
    expect(evaluateWebGPUFishRoughness(Number.NaN, false, false)).toBe(0.34)
  })
})
