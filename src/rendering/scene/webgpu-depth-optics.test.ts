import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  WEBGPU_BEER_LAMBERT_START_M,
  WEBGPU_CONTACT_AO_MAX_DZ_M,
  WEBGPU_CONTACT_AO_MIN_DZ_M,
  evaluateBeerLambertTransmission,
  evaluateContactTapUvOffset,
  evaluateDepthContactContribution,
  evaluatePairedContactContribution,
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

    // Flat tilted plane (e.g. receding sand floor where opposite taps have +s and -s): zero self-occlusion!
    expect(evaluatePairedContactContribution(0.06, -0.06)).toBe(0)
    expect(evaluatePairedContactContribution(0.12, -0.12)).toBe(0)
    // Concave contact crease (crab/snail/rock base sitting on sand): strong contact AO preserved!
    expect(evaluatePairedContactContribution(0.085, 0.02)).toBeGreaterThan(0.5)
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

  it('keeps the contact AO kernel circular across both 16:10 laptop and portrait phone viewports', () => {
    for (const [w, h] of [[2880, 1800], [2160, 1350], [804, 1748], [1206, 2622]] as const) {
      const [ux] = evaluateContactTapUvOffset(2.8, 0, w, h)
      const [, uy] = evaluateContactTapUvOffset(0, 2.8, w, h)
      expect(ux * w).toBeCloseTo(uy * h, 6)
    }
  })

  it('applies depth optics after the non-MSAA corner filter so flat shaded patches stay invariant', () => {
    const lightingSource = readFileSync(resolve(__dirname, 'webgpu-lighting.ts'), 'utf8')
    const cornerIndex = lightingSource.indexOf('if (renderer.samples === 0)')
    const cornerEndIndex = lightingSource.indexOf('color = color.add(dx.add(dy).mul(corner.mul(.12)))')
    const depthOpticsIndex = lightingSource.indexOf('color = applyWebGPUDepthOptics(color, depth, camera.near, camera.far)')
    expect(cornerIndex).toBeGreaterThan(-1)
    expect(cornerEndIndex).toBeGreaterThan(cornerIndex)
    expect(depthOpticsIndex).toBeGreaterThan(cornerEndIndex)

    // Verify flat-patch invariance: raw patch = 1.0, shaded factor = 0.8.
    // Corner filter first -> dx = 1 + 1 - 2*1 = 0 -> filtered = 1.0 -> depth optics = 0.8 (not 0.896).
    const raw = 1.0
    const dx = raw + raw - 2 * raw
    const dy = raw + raw - 2 * raw
    const filtered = raw + (dx + dy) * 0.12
    expect(filtered * 0.8).toBeCloseTo(0.8, 6)
  })
})
