// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SHOW_UNLINKED_LABELS_STORAGE_KEY,
  readShowUnlinkedLabels,
  writeShowUnlinkedLabels,
} from './label-settings'

describe('label-settings (AQ-89.1)', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('defaults to false when unset or unrecognized', () => {
    expect(readShowUnlinkedLabels()).toBe(false)
    window.localStorage.setItem(SHOW_UNLINKED_LABELS_STORAGE_KEY, 'yes')
    expect(readShowUnlinkedLabels()).toBe(false)
  })

  it('persists and restores explicit opt-in state', () => {
    writeShowUnlinkedLabels(true)
    expect(window.localStorage.getItem(SHOW_UNLINKED_LABELS_STORAGE_KEY)).toBe('1')
    expect(readShowUnlinkedLabels()).toBe(true)

    writeShowUnlinkedLabels(false)
    expect(window.localStorage.getItem(SHOW_UNLINKED_LABELS_STORAGE_KEY)).toBe('0')
    expect(readShowUnlinkedLabels()).toBe(false)
  })

  it('fails closed when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readShowUnlinkedLabels()).toBe(false)
    expect(() => writeShowUnlinkedLabels(true)).not.toThrow()
  })
})
