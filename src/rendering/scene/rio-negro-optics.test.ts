import { describe, expect, it } from 'vitest'
import {
  RIO_NEGRO_BEER_LAMBERT_COEFFS,
  RIO_NEGRO_DEPTH_HAZE_ALPHA,
  evaluateRioNegroBeerLambertTransmission,
  evaluateRioNegroPhotoperiod,
} from './rio-negro-optics'

describe('rio-negro-optics', () => {
  it('models CDOM blue-heavy Beer-Lambert absorption for translucent cognac blackwater', () => {
    // Blue must absorb much faster than green, and green faster than red
    expect(RIO_NEGRO_BEER_LAMBERT_COEFFS[2]).toBeGreaterThan(RIO_NEGRO_BEER_LAMBERT_COEFFS[1])
    expect(RIO_NEGRO_BEER_LAMBERT_COEFFS[1]).toBeGreaterThan(RIO_NEGRO_BEER_LAMBERT_COEFFS[0])
    expect(RIO_NEGRO_DEPTH_HAZE_ALPHA).toBeGreaterThan(0.1)
    expect(RIO_NEGRO_DEPTH_HAZE_ALPHA).toBeLessThan(0.35)

    // Near foreground stays crystal clear; rear depth attenuates blue strongly while preserving warm amber red
    expect(evaluateRioNegroBeerLambertTransmission(5.5)).toEqual([1, 1, 1])
    const rear = evaluateRioNegroBeerLambertTransmission(11.0)
    expect(rear[0]).toBeGreaterThan(rear[1])
    expect(rear[1]).toBeGreaterThan(rear[2])
    expect(rear[0]).toBeGreaterThan(0.8)
    expect(rear[2]).toBeLessThan(0.55)
  })

  it('produces warm tannin-amber daylight with zero marine fluorescence and warm golden shafts', () => {
    const day = evaluateRioNegroPhotoperiod({ daylight: 1, sunset: 0, actinic: 0 })
    expect(day.fluorescenceGain).toBe(0)
    // Red channel dominates blue in warm cognac blackwater backdrop, key light, and canopy sunbeams
    expect(day.rearCrown[0]).toBeGreaterThan(day.rearCrown[2])
    expect(day.backgroundLinear[0]).toBeGreaterThan(day.backgroundLinear[2])
    expect(day.shaftTintScale[0]).toBeGreaterThan(day.shaftTintScale[2])
    expect(day.keyColorLinear[0]).toBeGreaterThan(day.keyColorLinear[2])
  })

  it('shifts smoothly from warm daylight to sunset ember and dim amber twilight with zero actinic fluorescence', () => {
    const day = evaluateRioNegroPhotoperiod({ daylight: 1, sunset: 0, actinic: 0 })
    const sunset = evaluateRioNegroPhotoperiod({ daylight: 0, sunset: 1, actinic: 0 })
    const night = evaluateRioNegroPhotoperiod({ daylight: 0, sunset: 0, actinic: 1 })
    expect(sunset.fluorescenceGain).toBe(0)
    expect(night.fluorescenceGain).toBe(0)
    expect(sunset.keyIntensityScale).toBeLessThan(day.keyIntensityScale)
    expect(night.keyIntensityScale).toBeLessThan(sunset.keyIntensityScale)
  })
})
