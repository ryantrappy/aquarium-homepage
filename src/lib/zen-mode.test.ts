// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import {
  formatZenAutoCruiseAnnouncement,
  formatZenModeAnnouncement,
  hasOpenDialog,
  isEditableTarget,
  parseZenAutoCruiseQuery,
  resolveZenShortcutAction,
} from './zen-mode'

function keyEvent(
  key: string,
  overrides: Partial<Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'defaultPrevented' | 'target'>> = {},
) {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    repeat: false,
    defaultPrevented: false,
    target: document.body,
    ...overrides,
  }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('Zen display mode shortcut guards & announcements (AQ-180)', () => {
  it('detects editable form inputs and contenteditable targets while ignoring regular buttons', () => {
    const input = document.createElement('input')
    const textarea = document.createElement('textarea')
    const select = document.createElement('select')
    const editable = document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    const editableChild = document.createElement('span')
    editable.append(editableChild)
    const button = document.createElement('button')

    expect(isEditableTarget(input)).toBe(true)
    expect(isEditableTarget(textarea)).toBe(true)
    expect(isEditableTarget(select)).toBe(true)
    expect(isEditableTarget(editable)).toBe(true)
    expect(isEditableTarget(editableChild)).toBe(true)
    expect(isEditableTarget(button)).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })

  it('detects open native <dialog open> elements only', () => {
    expect(hasOpenDialog(document)).toBe(false)
    const dialog = document.createElement('dialog')
    document.body.append(dialog)
    expect(hasOpenDialog(document)).toBe(false)
    dialog.setAttribute('open', '')
    expect(hasOpenDialog(document)).toBe(true)
  })

  it('toggles Zen mode on H/h and captures snapshots on P/p outside dialogs and inputs', () => {
    expect(resolveZenShortcutAction(keyEvent('h'), { zenMode: false })).toBe('enter-zen')
    expect(resolveZenShortcutAction(keyEvent('H'), { zenMode: false })).toBe('enter-zen')
    expect(resolveZenShortcutAction(keyEvent('h'), { zenMode: true })).toBe('exit-zen')
    expect(resolveZenShortcutAction(keyEvent('H'), { zenMode: true })).toBe('exit-zen')
    expect(resolveZenShortcutAction(keyEvent('p'), { zenMode: false })).toBe('capture-snapshot')
    expect(resolveZenShortcutAction(keyEvent('P'), { zenMode: true })).toBe('capture-snapshot')
    expect(resolveZenShortcutAction(keyEvent('x'), { zenMode: false })).toBeNull()
  })

  it('exits Zen mode on Escape unless a popover owns Escape first', () => {
    expect(resolveZenShortcutAction(keyEvent('Escape'), { zenMode: true })).toBe('exit-zen')
    expect(resolveZenShortcutAction(keyEvent('Escape'), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('Escape'), { zenMode: true, popoverOpen: true })).toBeNull()
  })

  it('blocks shortcuts when modifiers, key repeat, defaultPrevented, editable controls, or open dialogs are active', () => {
    expect(resolveZenShortcutAction(keyEvent('h', { ctrlKey: true }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('h', { metaKey: true }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('h', { altKey: true }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('h', { repeat: true }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('h', { defaultPrevented: true }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('p', { ctrlKey: true }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('p', { metaKey: true }), { zenMode: false })).toBeNull()

    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    expect(resolveZenShortcutAction(keyEvent('h', { target: input }), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('p', { target: document.body }), { zenMode: false })).toBeNull()
    // Escape still exits Zen mode even if an unexpected element was focused outside a modal dialog.
    expect(resolveZenShortcutAction(keyEvent('Escape', { target: input }), { zenMode: true })).toBe('exit-zen')

    const dialog = document.createElement('dialog')
    dialog.setAttribute('open', '')
    document.body.append(dialog)
    expect(resolveZenShortcutAction(keyEvent('h'), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('Escape'), { zenMode: true })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('p'), { zenMode: false })).toBeNull()
  })

  it('returns clear polite status announcements for entering and leaving Zen mode', () => {
    expect(formatZenModeAnnouncement(true)).toContain('Zen display mode enabled')
    expect(formatZenModeAnnouncement(true)).toContain('Show controls')
    expect(formatZenModeAnnouncement(false)).toContain('Zen display mode disabled')
  })

  it('toggles Zen Auto-Cruise on C only while Zen mode is active and parses ?cruise=on (AQ-207)', () => {
    expect(resolveZenShortcutAction(keyEvent('c'), { zenMode: false })).toBeNull()
    expect(resolveZenShortcutAction(keyEvent('c'), { zenMode: true })).toBe('toggle-auto-cruise')
    expect(resolveZenShortcutAction(keyEvent('C'), { zenMode: true })).toBe('toggle-auto-cruise')
    expect(resolveZenShortcutAction(keyEvent('c', { ctrlKey: true }), { zenMode: true })).toBeNull()
    expect(parseZenAutoCruiseQuery('?cruise=on')).toBe(true)
    expect(parseZenAutoCruiseQuery('?cruise=1')).toBe(true)
    expect(parseZenAutoCruiseQuery('?cruise=off')).toBe(false)
    expect(parseZenAutoCruiseQuery('')).toBe(false)
    expect(formatZenAutoCruiseAnnouncement(true)).toContain('Zen Auto-Cruise started')
    expect(formatZenAutoCruiseAnnouncement(false, 'user-input')).toContain('manual camera control')
    expect(formatZenAutoCruiseAnnouncement(false, 'reduced-motion')).toContain('reduced motion')
  })
})
