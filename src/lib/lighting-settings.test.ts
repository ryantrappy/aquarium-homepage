import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LIGHTING_MODE,
  DEFAULT_WEATHER_MODE_ENABLED,
  LIGHTING_MODE_OPTIONS,
  LIGHTING_MODE_STORAGE_KEY,
  WEATHER_MODE_STORAGE_KEY,
  dampPhotoperiodWeights,
  describeLightingMode,
  describePhotoperiodPhase,
  normalizeLightingMode,
  parseLightingModeOverride,
  parseWeatherModeOverride,
  photoperiodWeightsDistance,
  readLightingMode,
  readWeatherModeEnabled,
  resolveInitialLightingMode,
  resolveInitialWeatherModeEnabled,
  resolveLocalHour,
  resolvePhotoperiodWeights,
  writeLightingMode,
  writeWeatherModeEnabled,
} from './lighting-settings'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null
    },
    setItem(key: string, value: string) {
      data.set(key, value)
    },
  }
}

describe('lighting-settings (AQ-171)', () => {
  it('normalizes valid lighting modes and falls back safely to daylight', () => {
    expect(DEFAULT_LIGHTING_MODE).toBe('daylight')
    expect(normalizeLightingMode('daylight')).toBe('daylight')
    expect(normalizeLightingMode('SUNSET')).toBe('sunset')
    expect(normalizeLightingMode('  Actinic ')).toBe('actinic')
    expect(normalizeLightingMode('auto')).toBe('auto')
    expect(normalizeLightingMode('moonlight')).toBe('daylight')
    expect(normalizeLightingMode(null)).toBe('daylight')
    expect(normalizeLightingMode(undefined)).toBe('daylight')
    expect(normalizeLightingMode(42)).toBe('daylight')
  })

  it('persists and reads lighting mode safely across storage failures', () => {
    const store = createMemoryStorage()
    expect(readLightingMode(store)).toBe('daylight')

    writeLightingMode('actinic', store)
    expect(store.getItem(LIGHTING_MODE_STORAGE_KEY)).toBe('actinic')
    expect(readLightingMode(store)).toBe('actinic')

    writeLightingMode('sunset', store)
    expect(readLightingMode(store)).toBe('sunset')

    const corrupt = createMemoryStorage({ [LIGHTING_MODE_STORAGE_KEY]: 'invalid-value' })
    expect(readLightingMode(corrupt)).toBe('daylight')

    const broken = {
      getItem() { throw new Error('storage blocked') },
      setItem() { throw new Error('storage blocked') },
    }
    expect(readLightingMode(broken)).toBe('daylight')
    expect(() => writeLightingMode('auto', broken)).not.toThrow()
  })

  it('parses ?lighting= query overrides and gives them precedence over localStorage', () => {
    expect(parseLightingModeOverride('')).toBeUndefined()
    expect(parseLightingModeOverride('?renderer=webgpu')).toBeUndefined()
    expect(parseLightingModeOverride('?lighting=sunset')).toBe('sunset')
    expect(parseLightingModeOverride('?lighting=ACTINIC')).toBe('actinic')
    expect(parseLightingModeOverride('?lighting=auto&foo=1')).toBe('auto')
    expect(parseLightingModeOverride('?lighting=daylight')).toBe('daylight')
    expect(parseLightingModeOverride('?lighting=bogus')).toBeUndefined()

    const savedActinic = createMemoryStorage({ [LIGHTING_MODE_STORAGE_KEY]: 'actinic' })
    expect(resolveInitialLightingMode('', savedActinic)).toBe('actinic')
    expect(resolveInitialLightingMode('?lighting=sunset', savedActinic)).toBe('sunset')
    expect(resolveInitialLightingMode('?lighting=bogus', savedActinic)).toBe('actinic')
    expect(resolveInitialLightingMode('?lighting=daylight', savedActinic)).toBe('daylight')
  })

  it('returns exact one-hot weights for fixed lighting modes regardless of local hour', () => {
    expect(resolvePhotoperiodWeights('daylight', 23)).toEqual({ daylight: 1, sunset: 0, actinic: 0 })
    expect(resolvePhotoperiodWeights('sunset', 12)).toEqual({ daylight: 0, sunset: 1, actinic: 0 })
    expect(resolvePhotoperiodWeights('actinic', 12)).toEqual({ daylight: 0, sunset: 0, actinic: 1 })
  })

  it('interpolates smoothly and continuously across the 24-hour local diurnal cycle in auto mode', () => {
    // Deep night (20:00-06:00) -> full actinic
    expect(resolvePhotoperiodWeights('auto', 0)).toEqual({ daylight: 0, sunset: 0, actinic: 1 })
    expect(resolvePhotoperiodWeights('auto', 3.5)).toEqual({ daylight: 0, sunset: 0, actinic: 1 })
    expect(resolvePhotoperiodWeights('auto', 20)).toEqual({ daylight: 0, sunset: 0, actinic: 1 })
    expect(resolvePhotoperiodWeights('auto', 23.75)).toEqual({ daylight: 0, sunset: 0, actinic: 1 })

    // Dawn ramp (06:00-08:00): actinic -> warm dawn -> daylight
    const dawn630 = resolvePhotoperiodWeights('auto', 6.5)
    expect(dawn630.daylight).toBe(0)
    expect(dawn630.sunset).toBeCloseTo(0.5, 6)
    expect(dawn630.actinic).toBeCloseTo(0.5, 6)

    const dawn700 = resolvePhotoperiodWeights('auto', 7)
    expect(dawn700).toEqual({ daylight: 0, sunset: 1, actinic: 0 })

    const dawn730 = resolvePhotoperiodWeights('auto', 7.5)
    expect(dawn730.daylight).toBeCloseTo(0.5, 6)
    expect(dawn730.sunset).toBeCloseTo(0.5, 6)
    expect(dawn730.actinic).toBe(0)

    // Midday reef daylight (08:00-17:00)
    expect(resolvePhotoperiodWeights('auto', 8)).toEqual({ daylight: 1, sunset: 0, actinic: 0 })
    expect(resolvePhotoperiodWeights('auto', 12.5)).toEqual({ daylight: 1, sunset: 0, actinic: 0 })
    expect(resolvePhotoperiodWeights('auto', 16.99)).toEqual({ daylight: 1, sunset: 0, actinic: 0 })

    // Dusk ramp (17:00-20:00): daylight -> sunset peak at 18:30 -> actinic night
    const dusk1745 = resolvePhotoperiodWeights('auto', 17.75)
    expect(dusk1745.daylight).toBeCloseTo(0.5, 6)
    expect(dusk1745.sunset).toBeCloseTo(0.5, 6)
    expect(dusk1745.actinic).toBe(0)

    const dusk1830 = resolvePhotoperiodWeights('auto', 18.5)
    expect(dusk1830).toEqual({ daylight: 0, sunset: 1, actinic: 0 })

    const dusk1915 = resolvePhotoperiodWeights('auto', 19.25)
    expect(dusk1915.daylight).toBe(0)
    expect(dusk1915.sunset).toBeCloseTo(0.5, 6)
    expect(dusk1915.actinic).toBeCloseTo(0.5, 6)

    // Sample every 5 minutes over 24 hours: always normalized, bounded in [0, 1], and continuous.
    let previous = resolvePhotoperiodWeights('auto', 0)
    for (let minute = 5; minute <= 24 * 60; minute += 5) {
      const next = resolvePhotoperiodWeights('auto', minute / 60)
      expect(next.daylight).toBeGreaterThanOrEqual(0)
      expect(next.sunset).toBeGreaterThanOrEqual(0)
      expect(next.actinic).toBeGreaterThanOrEqual(0)
      expect(next.daylight + next.sunset + next.actinic).toBeCloseTo(1, 10)
      expect(photoperiodWeightsDistance(previous, next)).toBeLessThan(0.15)
      previous = next
    }
  })

  it('handles Date instances, hour wrapping, and non-finite inputs cleanly', () => {
    const localMidday = new Date(2026, 5, 15, 13, 30, 0)
    expect(resolveLocalHour(localMidday)).toBeCloseTo(13.5, 5)
    expect(resolvePhotoperiodWeights('auto', localMidday)).toEqual({ daylight: 1, sunset: 0, actinic: 0 })

    const localNight = new Date(2026, 5, 15, 22, 15, 0)
    expect(resolvePhotoperiodWeights('auto', localNight)).toEqual({ daylight: 0, sunset: 0, actinic: 1 })

    expect(resolveLocalHour(-2)).toBeCloseTo(22, 6)
    expect(resolveLocalHour(26)).toBeCloseTo(2, 6)
    expect(resolveLocalHour(Number.NaN)).toBe(12)
    expect(resolveLocalHour(new Date(Number.NaN))).toBe(12)
  })

  it('damps photoperiod transitions smoothly and snaps immediately when paused or reduced-motion', () => {
    const day = { daylight: 1, sunset: 0, actinic: 0 }
    const night = { daylight: 0, sunset: 0, actinic: 1 }

    // Pause / reduced-motion snap (dt <= 0 or tau <= 0)
    expect(dampPhotoperiodWeights(day, night, 0)).toEqual(night)
    expect(dampPhotoperiodWeights(day, night, 0.016, 0)).toEqual(night)

    // Smooth monotonic glide while running
    let current = day
    let prevActinic = 0
    for (let i = 0; i < 60; i++) {
      current = dampPhotoperiodWeights(current, night, 0.1, 0.5)
      expect(current.daylight + current.sunset + current.actinic).toBeCloseTo(1, 10)
      expect(current.actinic).toBeGreaterThanOrEqual(prevActinic)
      prevActinic = current.actinic
    }
    expect(current).toEqual(night)
  })

  it('provides concise UI options, descriptions, and live phase summaries', () => {
    expect(LIGHTING_MODE_OPTIONS.map(o => o.value)).toEqual(['daylight', 'sunset', 'actinic', 'auto'])
    for (const option of LIGHTING_MODE_OPTIONS) {
      expect(describeLightingMode(option.value)).toBe(option.description)
      expect(option.description.length).toBeGreaterThan(10)
    }
    expect(describePhotoperiodPhase({ daylight: 1, sunset: 0, actinic: 0 })).toBe('Daylight')
    expect(describePhotoperiodPhase({ daylight: 0, sunset: 1, actinic: 0 })).toBe('Sunset')
    expect(describePhotoperiodPhase({ daylight: 0, sunset: 0, actinic: 1 })).toBe('Actinic Night')
    expect(describePhotoperiodPhase({ daylight: 0.5, sunset: 0.5, actinic: 0 })).toContain('Sunset')
    expect(describePhotoperiodPhase({ daylight: 0, sunset: 0.5, actinic: 0.5 })).toContain('Actinic')
  })

  it('persists opt-in Weather Mode locally and supports ?weather= URL overrides (AQ-200)', () => {
    const store = createMemoryStorage()
    expect(DEFAULT_WEATHER_MODE_ENABLED).toBe(false)
    expect(readWeatherModeEnabled(store)).toBe(false)

    writeWeatherModeEnabled(true, store)
    expect(store.getItem(WEATHER_MODE_STORAGE_KEY)).toBe('true')
    expect(readWeatherModeEnabled(store)).toBe(true)

    writeWeatherModeEnabled(false, store)
    expect(store.getItem(WEATHER_MODE_STORAGE_KEY)).toBe('false')
    expect(readWeatherModeEnabled(store)).toBe(false)

    expect(parseWeatherModeOverride('?weather=on')).toBe(true)
    expect(parseWeatherModeOverride('?weather=clouds')).toBe(true)
    expect(parseWeatherModeOverride('?weather=1')).toBe(true)
    expect(parseWeatherModeOverride('?weather=off')).toBe(false)
    expect(parseWeatherModeOverride('?weather=invalid')).toBeUndefined()
    expect(resolveInitialWeatherModeEnabled('?weather=on', store)).toBe(true)

    writeWeatherModeEnabled(true, store)
    expect(resolveInitialWeatherModeEnabled('', store)).toBe(true)
    expect(resolveInitialWeatherModeEnabled('?weather=off', store)).toBe(false)
  })
})
