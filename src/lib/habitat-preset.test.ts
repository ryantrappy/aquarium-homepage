import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HABITAT_PRESET,
  HABITAT_PRESET_OPTIONS,
  HABITAT_PRESET_STORAGE_KEY,
  describeHabitatPreset,
  normalizeHabitatPreset,
  readHabitatPreset,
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
  })

  it('normalizes canonical values and aliases safely', () => {
    expect(normalizeHabitatPreset('reef')).toBe('reef')
    expect(normalizeHabitatPreset('coral-reef')).toBe('reef')
    expect(normalizeHabitatPreset('rio-negro')).toBe('rio-negro')
    expect(normalizeHabitatPreset('BLACKWATER')).toBe('rio-negro')
    expect(normalizeHabitatPreset('freshwater')).toBe('rio-negro')
    expect(normalizeHabitatPreset('unknown-biome')).toBe('reef')
    expect(normalizeHabitatPreset(null, 'rio-negro')).toBe('rio-negro')
  })

  it('persists and restores the selected habitat preset from storage', () => {
    const storage = createMemoryStorage()
    expect(readHabitatPreset(storage)).toBe('reef')
    writeHabitatPreset('rio-negro', storage)
    expect(storage.getItem(HABITAT_PRESET_STORAGE_KEY)).toBe('rio-negro')
    expect(readHabitatPreset(storage)).toBe('rio-negro')
  })

  it('prefers explicit URL query overrides over stored preference', () => {
    const storage = createMemoryStorage({ [HABITAT_PRESET_STORAGE_KEY]: 'reef' })
    expect(resolveInitialHabitatPreset('?habitat=rio-negro', storage)).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('?biome=blackwater', storage)).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('?habitat=invalid', storage)).toBe('reef')
    writeHabitatPreset('rio-negro', storage)
    expect(resolveInitialHabitatPreset('', storage)).toBe('rio-negro')
    expect(resolveInitialHabitatPreset('?habitat=reef', storage)).toBe('reef')
  })
})
