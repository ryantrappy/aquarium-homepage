import { describe, expect, it } from 'vitest'
import {
  WEBGPU_BEER_LAMBERT_START_M,
  WEBGPU_CONTACT_AO_MAX_DZ_M,
  WEBGPU_CONTACT_AO_MIN_DZ_M,
  evaluateBeerLambertTransmission,
  evaluateDepthContactContribution,
} from './webgpu-depth-optics'

describe('webgpu-depth-optics (AQ-70.5.1)', () => {
  it('grounds short-range contacts while rejecting distant fish-to-reef halos', () => {
    // Behind or coplanar: zero occlusion.
    expect(evaluateDepthContactContribution(-0.05)).toBe(0)
    expect(evaluateDepthContactContribution(0)).toBe(0)
    expect(evaluateDepthContactContribution(WEBGPU_CONTACT_AO_MIN_DZ_M)).toBe(0)

    // Tight invertebrate / pebble / polyp contact (~6-12 cm): strong contact AO.
    const contact = evaluateDepthContactContribution(0.085)
    expect(contact).toBeGreaterThan(0.85)

    // Distant fish swimming meters in front of reef: strictly zero halo.
    expect(evaluateDepthContactContribution(WEBGPU_CONTACT_AO_MAX_DZ_M)).toBe(0)
    expect(evaluateDepthContactContribution(2.5)).toBe(0)
    expect(evaluateDepthContactContribution(Number.NaN)).toBe(0)
  })

  it('applies physically ordered Beer-Lambert wavelength absorption only behind the foreground plane', () => {
    // Foreground swimming plane stays unattenuated.
    expect(evaluateBeerLambertTransmission(5.5)).toEqual([1, 1, 1])
    expect(evaluateBeerLambertTransmission(WEBGPU_BEER_LAMBERT_START_M)).toEqual([1, 1, 1])

    // Deeper rear reef attenuates red more than green and green more than blue (Pope & Fry).
    const [r, g, b] = evaluateBeerLambertTransmission(11.0)
    expect(r).toBeLessThan(g)
    expect(g).toBeLessThan(b)
    expect(r).toBeGreaterThan(0.75)
    expect(b).toBeGreaterThan(0.97)
  })
})
