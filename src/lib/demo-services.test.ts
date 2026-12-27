import { describe, expect, it } from 'vitest'
import { isInvertebrateSpecies, REEF_FISH } from './fish'
import {
  DEFAULT_DEMO_FISH_COUNT,
  DEMO_FISH_COUNT_STORAGE_KEY,
  DEMO_FISH_SERVICES,
  DEMO_INVERT_COUNT,
  DEMO_INVERT_SERVICES,
  DEMO_MAX_FISH_STORAGE_KEY,
  DEMO_MAX_SERVICES,
  MAX_DEMO_FISH_COUNT,
  MIN_DEMO_FISH_COUNT,
  TOTAL_DEMO_INHABITANTS,
  normalizeDemoFishCount,
  readDemoStockingPrefs,
  selectDemoServices,
  writeDemoStockingPrefs,
} from './demo-services'
import { serviceListSchema } from './validation'

describe('public demo reef roster and stocking helpers (AQ-158)', () => {
  it('covers every fish and invertebrate in REEF_FISH with valid public HTTPS links', () => {
    const fishSpecies = REEF_FISH.filter((species) => !isInvertebrateSpecies(species.id))
    const invertSpecies = REEF_FISH.filter((species) => isInvertebrateSpecies(species.id))

    expect(DEMO_FISH_SERVICES).toHaveLength(fishSpecies.length)
    expect(DEMO_INVERT_SERVICES).toHaveLength(invertSpecies.length)
    expect(DEMO_MAX_SERVICES).toHaveLength(REEF_FISH.length)
    expect(MAX_DEMO_FISH_COUNT).toBe(fishSpecies.length)
    expect(DEMO_INVERT_COUNT).toBe(invertSpecies.length)
    expect(TOTAL_DEMO_INHABITANTS).toBe(REEF_FISH.length)

    expect(DEMO_FISH_SERVICES.every((service) => !isInvertebrateSpecies(service.fishId))).toBe(true)
    expect(DEMO_INVERT_SERVICES.every((service) => isInvertebrateSpecies(service.fishId))).toBe(true)

    const coveredIds = new Set(DEMO_MAX_SERVICES.map((service) => service.fishId))
    expect(coveredIds).toEqual(new Set(REEF_FISH.map((species) => species.id)))

    expect(() => serviceListSchema.parse(DEMO_MAX_SERVICES)).not.toThrow()
    for (const service of DEMO_MAX_SERVICES) {
      expect(service.isExample).toBe(true)
      expect(service.requiresAuth).toBeUndefined()
      const parsedUrl = new URL(service.url)
      expect(parsedUrl.protocol).toBe('https:')
      expect(parsedUrl.hostname).not.toMatch(/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$|\.arpa$|\.lan$/i)
    }
  })

  it('orders fish from most common reef aquarium species first and starts with popular sites', () => {
    expect(DEMO_FISH_SERVICES.slice(0, 6).map((service) => service.fishId)).toEqual([
      'ocellaris-clownfish',
      'yellow-tang',
      'blue-tang',
      'royal-gramma',
      'banggai-cardinalfish',
      'blue-green-chromis',
    ])
    expect(DEMO_FISH_SERVICES.slice(0, 5).map((service) => service.name)).toEqual([
      'GitHub',
      'Google',
      'YouTube',
      'Wikipedia',
      'Internet Archive',
    ])
  })

  it('selects exact prefix counts for 1..max fish and returns all fish plus inverts when maxFish is enabled', () => {
    expect(selectDemoServices().map((service) => service.fishId)).toEqual(
      DEMO_FISH_SERVICES.slice(0, DEFAULT_DEMO_FISH_COUNT).map((service) => service.fishId),
    )

    expect(selectDemoServices({ fishCount: 1, maxFish: false })).toEqual([DEMO_FISH_SERVICES[0]])
    expect(selectDemoServices({ fishCount: 8, maxFish: false })).toEqual(DEMO_FISH_SERVICES.slice(0, 8))
    expect(selectDemoServices({ fishCount: MAX_DEMO_FISH_COUNT, maxFish: false })).toEqual([...DEMO_FISH_SERVICES])

    const maxed = selectDemoServices({ fishCount: 3, maxFish: true })
    expect(maxed).toEqual([...DEMO_MAX_SERVICES])
    expect(maxed.filter((service) => isInvertebrateSpecies(service.fishId))).toHaveLength(DEMO_INVERT_COUNT)
  })

  it('clamps and normalizes fish counts and persists preferences safely', () => {
    expect(normalizeDemoFishCount(0)).toBe(MIN_DEMO_FISH_COUNT)
    expect(normalizeDemoFishCount(-4)).toBe(MIN_DEMO_FISH_COUNT)
    expect(normalizeDemoFishCount(999)).toBe(MAX_DEMO_FISH_COUNT)
    expect(normalizeDemoFishCount('11')).toBe(11)
    expect(normalizeDemoFishCount('not-a-number')).toBe(DEFAULT_DEMO_FISH_COUNT)
    expect(normalizeDemoFishCount(null)).toBe(DEFAULT_DEMO_FISH_COUNT)

    const backing = new Map<string, string>()
    const fakeStorage = {
      getItem: (key: string) => backing.get(key) ?? null,
      setItem: (key: string, value: string) => { backing.set(key, value) },
    }

    expect(readDemoStockingPrefs(fakeStorage)).toEqual({
      fishCount: DEFAULT_DEMO_FISH_COUNT,
      maxFish: false,
    })

    writeDemoStockingPrefs({ fishCount: 12, maxFish: true }, fakeStorage)
    expect(backing.get(DEMO_FISH_COUNT_STORAGE_KEY)).toBe('12')
    expect(backing.get(DEMO_MAX_FISH_STORAGE_KEY)).toBe('true')
    expect(readDemoStockingPrefs(fakeStorage)).toEqual({ fishCount: 12, maxFish: true })
  })
})
