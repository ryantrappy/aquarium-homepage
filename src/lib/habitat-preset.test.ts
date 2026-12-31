import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HABITAT_PRESET,
  HABITAT_PRESET_OPTIONS,
  HABITAT_PRESET_STORAGE_KEY,
  describeHabitatPreset,
  habitatPathForPreset,
  normalizeHabitatPreset,
  parseHabitatPreset,
  readHabitatPreset,
  readStoredHabitatPreset,
  resolveInitialHabitatPreset,
  writeHabitatPreset,
} from './habitat-preset'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

describe('habitat-preset', () => {
  it('defaults to Reef Tank and exposes both habitat options', () => {
    expect(DEFAULT_HABITAT_PRESET).toBe('reef')
    expect(HABITAT_PRESET_OPTIONS.map((option) => option.value)).toEqual(['reef', 'rio-negro'])
    expect(describeHabitatPreset('rio-negro')).toContain('saved service links')
    expect(habitatPathForPreset('reef')).toBe('/reef')
    expect(habitatPathForPreset('rio-negro')).toBe('/rio-negro')
  })

  it('normalizes canonical values and aliases safely', () => {
    expect(parseHabitatPreset('reef')).toBe('reef')
    expect(parseHabitatPreset('coral-reef')).toBe('reef')
    expect(parseHabitatPreset('rio-negro')).toBe('rio-negro')
    expect(parseHabitatPreset('BLACKWATER')).toBe('rio-negro')
    expect(parseHabitatPreset('freshwater')).toBe('rio-negro')
    expect(parseHabitatPreset('unknown-biome')).toBeUndefined()
    expect(parseHabitatPreset(null)).toBeUndefined()
    expect(normalizeHabitatPreset('unknown-biome')).toBe('reef')
    expect(normalizeHabitatPreset(null, 'rio-negro')).toBe('rio-negro')
  })

  it('persists and restores the selected habitat preset from storage', () => {
    const storage = createMemoryStorage()
    expect(readStoredHabitatPreset(storage)).toBeUndefined()
    expect(readHabitatPreset(storage)).toBe('reef')
    expect(readHabitatPreset(storage, 'rio-negro')).toBe('rio-negro')
    writeHabitatPreset('rio-negro', storage)
    expect(storage.getItem(HABITAT_PRESET_STORAGE_KEY)).toBe('rio-negro')
    expect(readStoredHabitatPreset(storage)).toBe('rio-negro')
    expect(readHabitatPreset(storage)).toBe('rio-negro')
  })

  it('prefers route habitat, then URL query overrides, then stored preference, then server fallback', () => {
    const emptyStorage = createMemoryStorage()
    expect(resolveInitialHabitatPreset('', emptyStorage, 'rio-negro')).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('', emptyStorage, 'reef')).toBe('reef')

    const storage = createMemoryStorage({ [HABITAT_PRESET_STORAGE_KEY]: 'reef' })
    expect(resolveInitialHabitatPreset('', storage, 'rio-negro')).toBe('reef')
    expect(resolveInitialHabitatPreset('?habitat=rio-negro', storage, 'reef')).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('?biome=blackwater', storage, 'reef')).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('?habitat=invalid', storage, 'rio-negro')).toBe('reef')
    expect(resolveInitialHabitatPreset('?habitat=reef', storage, 'reef', 'rio-negro')).toBe('rio-negro')
    writeHabitatPreset('rio-negro', storage)
    expect(resolveInitialHabitatPreset('', storage, 'reef')).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('?habitat=reef', storage, 'reef')).toBe('reef')
    expect(resolveInitialHabitatPreset('', storage, 'rio-negro', 'reef')).toBe('reef')
  })
})
