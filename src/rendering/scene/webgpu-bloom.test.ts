import { describe, expect, it } from 'vitest'
import {
  WEBGPU_BLOOM_CONFIG,
  WEBGPU_BLOOM_MAX_BASE_WIDTH_PX,
  computeWebGPUBloomResolutionScale,
  evaluateSelectiveBloomActivation,
} from './webgpu-bloom'

describe('webgpu-bloom (AQ-70.5.2 / AQ-182)', () => {
  it('excludes normal fish, rock, and sand midtones while activating only on linear HDR peaks', () => {
    expect(WEBGPU_BLOOM_CONFIG.threshold).toBeGreaterThanOrEqual(1.0)
    expect(WEBGPU_BLOOM_CONFIG.strength).toBeGreaterThan(0)
    expect(WEBGPU_BLOOM_CONFIG.strength).toBeLessThanOrEqual(0.35)

    // Midtones strictly below HDR threshold produce zero bloom.
    expect(evaluateSelectiveBloomActivation(0.0)).toBe(0)
    expect(evaluateSelectiveBloomActivation(0.55)).toBe(0)
    expect(evaluateSelectiveBloomActivation(1.0)).toBe(0)

    // Peak water glints and super-white cusps smoothly trigger bloom.
    expect(evaluateSelectiveBloomActivation(1.35)).toBe(1)
    expect(evaluateSelectiveBloomActivation(4.0)).toBe(1)

    // Non-finite values fail safely to 0.
    expect(evaluateSelectiveBloomActivation(Number.NaN)).toBe(0)
    expect(evaluateSelectiveBloomActivation(Number.POSITIVE_INFINITY)).toBe(0)
  })

  it('caps selective bloom mip0 width at <= 720px on Retina displays (AQ-182)', () => {
    expect(WEBGPU_BLOOM_MAX_BASE_WIDTH_PX).toBe(720)
    expect(computeWebGPUBloomResolutionScale(2880)).toBeCloseTo(0.25, 6)
    expect(computeWebGPUBloomResolutionScale(2160)).toBeCloseTo(1 / 3, 6)
    expect(computeWebGPUBloomResolutionScale(1440)).toBe(0.5)
    expect(computeWebGPUBloomResolutionScale(804)).toBe(0.5)
    expect(computeWebGPUBloomResolutionScale(Number.NaN)).toBe(0.5)
  })
})
