import { describe, expect, it } from 'vitest'
import {
  DEFAULT_POINTER_REACTIONS_ENABLED,
  POINTER_REACTIONS_STORAGE_KEY,
  readPointerReactionsEnabled,
  writePointerReactionsEnabled,
} from './pointer-reaction-settings'

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

describe('pointer-reaction-settings (AQ-175)', () => {
  it('defaults to enabled when unset or when storage is unavailable', () => {
    expect(DEFAULT_POINTER_REACTIONS_ENABLED).toBe(true)
    expect(readPointerReactionsEnabled(memoryStorage())).toBe(true)
    expect(readPointerReactionsEnabled(undefined)).toBe(true)
  })

  it('persists enabled and disabled states under the dedicated storage key', () => {
    const storage = memoryStorage()
    writePointerReactionsEnabled(false, storage)
    expect(storage.getItem(POINTER_REACTIONS_STORAGE_KEY)).toBe('0')
    expect(readPointerReactionsEnabled(storage)).toBe(false)

    writePointerReactionsEnabled(true, storage)
    expect(storage.getItem(POINTER_REACTIONS_STORAGE_KEY)).toBe('1')
    expect(readPointerReactionsEnabled(storage)).toBe(true)
  })

  it('falls back to enabled for unrecognized values or throwing storage', () => {
    expect(readPointerReactionsEnabled(memoryStorage({ [POINTER_REACTIONS_STORAGE_KEY]: 'unexpected' }))).toBe(true)
    const broken = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    expect(readPointerReactionsEnabled(broken)).toBe(true)
    expect(() => writePointerReactionsEnabled(false, broken)).not.toThrow()
  })
})
