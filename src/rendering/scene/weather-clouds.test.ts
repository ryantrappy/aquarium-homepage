import { describe, expect, it } from 'vitest'
import {
  CLEAR_WEATHER_CLOUD_MODULATION,
  WEATHER_CLOUD_LIMITS,
  createWeatherCloudController,
  evaluateWeatherCloudEnvelope,
  evaluateWeatherCloudSpatialAttenuation,
} from './weather-clouds'
import {
  createWebGPUPhotoperiodUniforms,
  evaluateWebGPUPhotoperiod,
} from './webgpu-photoperiod'

describe('weather-clouds passing-cloud Weather Mode (AQ-200)', () => {
  it('evaluates deterministic, C2-smooth passing cloud envelopes bounded above harsh dark drops', () => {
    const start = evaluateWeatherCloudEnvelope(0, 1)
    expect(start).toEqual(CLEAR_WEATHER_CLOUD_MODULATION)

    // Mid-primary cloud passage around t = 14s should soften shafts, key light, caustics, and LED ceiling smoothly
    const peak = evaluateWeatherCloudEnvelope(14, 1)
    const peakRepeat = evaluateWeatherCloudEnvelope(14 + WEATHER_CLOUD_LIMITS.CYCLE_SECONDS, 1)
    expect(peak).toEqual(peakRepeat)
    expect(peak.cloudCover).toBeGreaterThan(0.65)
    expect(peak.cloudCover).toBeLessThanOrEqual(WEATHER_CLOUD_LIMITS.PRIMARY_PEAK_COVER)
    expect(peak.keyScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_KEY_SCALE)
    expect(peak.keyScale).toBeLessThan(0.85)
    expect(peak.shaftScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_SHAFT_SCALE)
    expect(peak.shaftScale).toBeLessThan(0.75)
    expect(peak.causticScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_CAUSTIC_SCALE)
    expect(peak.causticScale).toBeLessThan(0.78)
    expect(peak.ledScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_LED_SCALE)
    expect(peak.crownScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_CROWN_SCALE)

    // Verify zero strobing across the entire 76s cycle at 0.25s steps
    let prev = evaluateWeatherCloudEnvelope(0, 1)
    let maxCoverStep = 0
    for (let t = 0.25; t <= WEATHER_CLOUD_LIMITS.CYCLE_SECONDS; t += 0.25) {
      const next = evaluateWeatherCloudEnvelope(t, 1)
      maxCoverStep = Math.max(maxCoverStep, Math.abs(next.cloudCover - prev.cloudCover))
      expect(next.keyScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_KEY_SCALE)
      expect(next.shaftScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_SHAFT_SCALE)
      expect(next.causticScale).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.MIN_CAUSTIC_SCALE)
      prev = next
    }
    // Smooth rate of change (< 0.05 cover change per 0.25s step — never strobes)
    expect(maxCoverStep).toBeLessThan(0.05)

    // Sunlit clear interval between clouds returns to exact 1.0 identity
    expect(evaluateWeatherCloudEnvelope(35, 1)).toEqual(CLEAR_WEATHER_CLOUD_MODULATION)
  })

  it('sweeps a localized soft cloud shadow band smoothly across world-space X', () => {
    const early = evaluateWeatherCloudEnvelope(8, 1)
    const late = evaluateWeatherCloudEnvelope(20, 1)
    expect(early.cloudCenterX).toBeLessThan(0)
    expect(late.cloudCenterX).toBeGreaterThan(0)

    const underCloud = evaluateWeatherCloudSpatialAttenuation(
      early.cloudCenterX,
      early.cloudCenterX,
      early.cloudHalfWidth,
      early.spatialDepth,
      WEATHER_CLOUD_LIMITS.SPATIAL_SHAFT_FLOOR,
    )
    const farSunlitFlank = evaluateWeatherCloudSpatialAttenuation(
      early.cloudCenterX + 7.5,
      early.cloudCenterX,
      early.cloudHalfWidth,
      early.spatialDepth,
      WEATHER_CLOUD_LIMITS.SPATIAL_SHAFT_FLOOR,
    )
    expect(underCloud).toBeLessThan(farSunlitFlank)
    expect(underCloud).toBeGreaterThanOrEqual(WEATHER_CLOUD_LIMITS.SPATIAL_SHAFT_FLOOR)
    expect(farSunlitFlank).toBeGreaterThan(0.95)
    expect(evaluateWeatherCloudSpatialAttenuation(0, 0, 2.75, 0, 0.38)).toBe(1)
  })

  it('gates passing clouds strictly to daytime Auto photoperiod, leaving Sunset, Actinic Night, and manual presets unaffected', () => {
    // Sunset / Actinic Night daylight weight = 0 -> strictly clear identity
    expect(evaluateWeatherCloudEnvelope(14, 0)).toEqual(CLEAR_WEATHER_CLOUD_MODULATION)
    expect(evaluateWeatherCloudEnvelope(14, 0.25)).toEqual(CLEAR_WEATHER_CLOUD_MODULATION)

    const ctrl = createWeatherCloudController()
    // Manual daylight preset (isAutoMode = false) stays exact clear sky
    for (let i = 0; i < 160; i++) {
      const snap = ctrl.step({
        dtSeconds: 0.1,
        enabled: true,
        isAutoMode: false,
        daylightWeight: 1,
        paused: false,
        reducedMotion: false,
      })
      expect(snap).toEqual(CLEAR_WEATHER_CLOUD_MODULATION)
    }
    expect(ctrl.getElapsedSeconds()).toBe(0)
  })

  it('freezes cloud progression during Pause and disables motion cleanly under reduced motion', () => {
    const ctrl = createWeatherCloudController()
    // Advance into the primary cloud passage (~12s)
    for (let i = 0; i < 120; i++) {
      ctrl.step({
        dtSeconds: 0.1,
        enabled: true,
        isAutoMode: true,
        daylightWeight: 1,
        paused: false,
        reducedMotion: false,
      })
    }
    const beforePauseElapsed = ctrl.getElapsedSeconds()
    const beforePauseCover = ctrl.getSnapshot().cloudCover
    const beforePauseX = ctrl.getSnapshot().cloudCenterX
    expect(beforePauseCover).toBeGreaterThan(0.45)

    // Pause freezes both elapsed time and cloud modulation in place
    for (let i = 0; i < 40; i++) {
      const frozen = ctrl.step({
        dtSeconds: 0.1,
        enabled: true,
        isAutoMode: true,
        daylightWeight: 1,
        paused: true,
        reducedMotion: false,
      })
      expect(frozen.cloudCover).toBeCloseTo(beforePauseCover, 6)
      expect(frozen.cloudCenterX).toBeCloseTo(beforePauseX, 6)
    }
    expect(ctrl.getElapsedSeconds()).toBeCloseTo(beforePauseElapsed, 6)

    // Switching to reduced motion immediately clears weather motion
    const reduced = ctrl.step({
      dtSeconds: 0.1,
      enabled: true,
      isAutoMode: true,
      daylightWeight: 1,
      paused: false,
      reducedMotion: true,
    })
    expect(reduced).toEqual(CLEAR_WEATHER_CLOUD_MODULATION)
  })

  it('modulates WebGPU photoperiod uniforms in place while keeping clear-sky Daylight bit-identical', () => {
    const clearDay = evaluateWebGPUPhotoperiod({ daylight: 1, sunset: 0, actinic: 0 })
    const clearWithWeather = evaluateWebGPUPhotoperiod(
      { daylight: 1, sunset: 0, actinic: 0 },
      CLEAR_WEATHER_CLOUD_MODULATION,
    )
    expect(clearWithWeather).toEqual(clearDay)

    const peakCloud = evaluateWeatherCloudEnvelope(14, 1)
    const cloudyDay = evaluateWebGPUPhotoperiod({ daylight: 1, sunset: 0, actinic: 0 }, peakCloud)
    expect(cloudyDay.keyIntensityScale).toBeLessThan(clearDay.keyIntensityScale)
    expect(cloudyDay.causticGainScale).toBeLessThan(clearDay.causticGainScale)
    expect(cloudyDay.shaftTintScale[0]).toBeLessThan(clearDay.shaftTintScale[0])
    expect(cloudyDay.ledTint[0]).toBeLessThan(clearDay.ledTint[0])
    expect(cloudyDay.fixtureCrown[0]).toBeLessThan(clearDay.fixtureCrown[0])
    // Ambient shadow floor & rear water remain untouched so coral readability never collapses
    expect(cloudyDay.fixtureShade).toEqual(clearDay.fixtureShade)
    expect(cloudyDay.fluorescenceGain).toBe(0)

    const uniforms = createWebGPUPhotoperiodUniforms()
    const cloudRef = uniforms.weatherCloud.value
    uniforms.apply({ daylight: 1, sunset: 0, actinic: 0 }, peakCloud)
    expect(uniforms.weatherCloud.value).toBe(cloudRef)
    expect(cloudRef.z).toBeGreaterThan(0.5)
    expect(cloudRef.w).toBeCloseTo(peakCloud.cloudCover, 6)
    expect(uniforms.causticGainScale.value).toBeCloseTo(cloudyDay.causticGainScale, 6)
  })
})
