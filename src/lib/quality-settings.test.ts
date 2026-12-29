import { describe, expect, it } from 'vitest'
import {
  DEFAULT_REEF_QUALITY,
  DEFAULT_REEF_QUALITY_PREFERENCE,
  REEF_QUALITY_STORAGE_KEY,
  buildReefQualityOptions,
  describeReefQualitySummary,
  normalizeReefQuality,
  normalizeReefQualityPreference,
  parseReefQuality,
  readReefQualityPreference,
  readReefQualityQueryOverride,
  resolveBuildDefaultReefQuality,
  resolveEffectiveReefQuality,
  writeReefQualityPreference,
} from './quality-settings'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
    removeItem: (key: string) => { store.delete(key) },
    snapshot: () => Object.fromEntries(store.entries()),
  }
}

describe('quality-settings (AQ-215)', () => {
  it('parses and normalizes quality tiers and aliases safely', () => {
    expect(parseReefQuality('standard')).toBe('standard')
    expect(parseReefQuality('MEDIUM')).toBe('medium')
    expect(parseReefQuality(' high ')).toBe('medium')
    expect(parseReefQuality('Max')).toBe('max')
    expect(parseReefQuality('')).toBeUndefined()
    expect(parseReefQuality('ultra')).toBeUndefined()
    expect(parseReefQuality(null)).toBeUndefined()

    expect(normalizeReefQuality('high')).toBe('medium')
    expect(normalizeReefQuality('bogus', 'max')).toBe('max')
    expect(normalizeReefQuality(undefined)).toBe(DEFAULT_REEF_QUALITY)

    expect(normalizeReefQualityPreference('default')).toBe('default')
    expect(normalizeReefQualityPreference('server')).toBe('default')
    expect(normalizeReefQualityPreference('auto')).toBe('default')
    expect(normalizeReefQualityPreference('high')).toBe('medium')
    expect(normalizeReefQualityPreference('max')).toBe('max')
    expect(normalizeReefQualityPreference('invalid')).toBe(DEFAULT_REEF_QUALITY_PREFERENCE)
  })

  it('reads and writes device preferences safely in localStorage', () => {
    const storage = createMemoryStorage()
    expect(readReefQualityPreference(storage)).toBe('default')

    writeReefQualityPreference('max', storage)
    expect(storage.snapshot()[REEF_QUALITY_STORAGE_KEY]).toBe('max')
    expect(readReefQualityPreference(storage)).toBe('max')

    writeReefQualityPreference('default', storage)
    expect(storage.snapshot()[REEF_QUALITY_STORAGE_KEY]).toBeUndefined()
    expect(readReefQualityPreference(storage)).toBe('default')
  })

  it('enforces strict precedence: ?reefQuality > device preference > server env > VITE build env > standard', () => {
    expect(readReefQualityQueryOverride('?reefQuality=high')).toBe('medium')
    expect(readReefQualityQueryOverride('?reefQuality=invalid')).toBeUndefined()
    expect(resolveBuildDefaultReefQuality({ VITE_REEF_DEFAULT_QUALITY: 'MAX' })).toBe('max')

    // 1. Query override wins over everything (including explicitly stepping down to standard)
    expect(resolveEffectiveReefQuality({
      search: '?reefQuality=standard',
      preference: 'max',
      serverDefaultQuality: 'max',
      serverDefaultSource: 'env',
      buildDefaultQuality: 'medium',
    })).toEqual({
      quality: 'standard',
      source: 'query',
      queryOverride: 'standard',
      serverDefault: 'max',
    })

    // 2. Device preference wins over server env & build env when no query override
    expect(resolveEffectiveReefQuality({
      search: '',
      preference: 'medium',
      serverDefaultQuality: 'max',
      serverDefaultSource: 'env',
      buildDefaultQuality: 'standard',
    })).toEqual({
      quality: 'medium',
      source: 'device',
      queryOverride: undefined,
      serverDefault: 'max',
    })

    // 3. Server runtime REEF_DEFAULT_QUALITY wins over build-time VITE_REEF_DEFAULT_QUALITY when device is default
    expect(resolveEffectiveReefQuality({
      search: '',
      preference: 'default',
      serverDefaultQuality: 'max',
      serverDefaultSource: 'env',
      buildDefaultQuality: 'medium',
    })).toEqual({
      quality: 'max',
      source: 'server',
      queryOverride: undefined,
      serverDefault: 'max',
    })

    // 4. Build-time VITE_REEF_DEFAULT_QUALITY wins over standard fallback
    expect(resolveEffectiveReefQuality({
      search: '',
      preference: 'default',
      buildDefaultQuality: 'medium',
    })).toEqual({
      quality: 'medium',
      source: 'build',
      queryOverride: undefined,
      serverDefault: 'medium',
    })

    // 5. Fallback to standard when nothing configured
    expect(resolveEffectiveReefQuality({
      search: '',
      preference: 'default',
      buildDefaultQuality: undefined,
    })).toEqual({
      quality: 'standard',
      source: 'fallback',
      queryOverride: undefined,
      serverDefault: 'standard',
    })
  })

  it('builds accessible radio options and summaries reflecting active source', () => {
    const options = buildReefQualityOptions('max')
    expect(options.map(option => option.value)).toEqual(['default', 'standard', 'medium', 'max'])
    expect(options[0]?.subtitle).toBe('Currently Max')

    expect(describeReefQualitySummary({
      quality: 'standard',
      source: 'query',
      queryOverride: 'standard',
      serverDefault: 'max',
    })).toContain('?reefQuality=standard')

    expect(describeReefQualitySummary({
      quality: 'max',
      source: 'server',
      queryOverride: undefined,
      serverDefault: 'max',
    })).toContain('following server default')
  })
})
