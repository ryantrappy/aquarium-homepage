import { describe, expect, it } from 'vitest'
import { WEBGPU_BLOOM_CONFIG, evaluateSelectiveBloomActivation } from './webgpu-bloom'

describe('webgpu-bloom (AQ-70.5.2)', () => {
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
})
