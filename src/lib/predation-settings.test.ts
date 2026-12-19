import { describe, expect, it } from 'vitest'
import { FLAGTAIL_GROUPER_ID, isInvertebrateSpecies } from './fish'
import {
  PREDATION_ENABLED_STORAGE_KEY,
  PREDATION_PREY_SPECIES_IDS,
  formatEatenDomain,
  isPredationPreySpecies,
  isPredatorSpecies,
  readPredationEnabled,
  writePredationEnabled,
} from './predation-settings'

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
  }
}

describe('predation settings (AQ-151)', () => {
  it('defaults to disabled and round-trips opt-in state through storage', () => {
    const storage = memoryStorage()
    expect(readPredationEnabled(storage)).toBe(false)
    writePredationEnabled(true, storage)
    expect(storage.getItem(PREDATION_ENABLED_STORAGE_KEY)).toBe('1')
    expect(readPredationEnabled(storage)).toBe(true)
    writePredationEnabled(false, storage)
    expect(storage.getItem(PREDATION_ENABLED_STORAGE_KEY)).toBe('0')
    expect(readPredationEnabled(storage)).toBe(false)
  })

  it('handles throwing storage safely without breaking callers', () => {
    const broken = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    expect(readPredationEnabled(broken)).toBe(false)
    expect(() => writePredationEnabled(true, broken)).not.toThrow()
  })

  it('targets only the seven smallest reef fish species and never invertebrates or larger species', () => {
    expect(PREDATION_PREY_SPECIES_IDS).toHaveLength(7)
    for (const id of PREDATION_PREY_SPECIES_IDS) {
      expect(isPredationPreySpecies(id)).toBe(true)
      expect(isInvertebrateSpecies(id)).toBe(false)
    }
    expect(isPredationPreySpecies('blue-tang')).toBe(false)
    expect(isPredationPreySpecies('yellow-tang')).toBe(false)
    expect(isPredationPreySpecies('ocellaris-clownfish')).toBe(false)
    expect(isPredationPreySpecies('banded-trochus-snail')).toBe(false)
    expect(isPredationPreySpecies('flagtail-grouper')).toBe(false)
    expect(isPredatorSpecies(FLAGTAIL_GROUPER_ID)).toBe(true)
    expect(isPredatorSpecies('yellow-tang')).toBe(false)
  })

  it('formats eaten domains cleanly from URLs or display-only names', () => {
    expect(formatEatenDomain('https://plex.home.arpa:32400/web', 'Plex')).toBe('plex.home.arpa')
    expect(formatEatenDomain('', 'Royal Gramma')).toBe('royal-gramma.reef.local')
    expect(formatEatenDomain('not-a-url', 'My Fish!')).toBe('my-fish.reef.local')
    expect(formatEatenDomain('', '   ')).toBe('fish.reef.local')
  })
})
