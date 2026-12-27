// @vitest-environment happy-dom
import { act, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  canTriggerQuickLauncher,
  isEditableElement,
  isQuickLauncherShortcut,
  resolveFocusRestoreTarget,
  useQuickLauncherShortcut,
} from './quick-launcher'
import { ServicesDialog } from '../components/ServicesDialog'
import type { ServiceConfig } from './services'

const sampleServices: ServiceConfig[] = [
  { id: 'github', name: 'GitHub', url: 'https://github.com', fishId: 'royal-gramma', category: 'Tools', isExample: false },
  { id: 'plex', name: 'Plex', url: 'https://plex.example.test', fishId: 'blue-tang', category: 'Media', isExample: false },
  { id: 'mascot', name: 'Tank Mascot', url: '', fishId: 'yellow-tang', isExample: false },
]

describe('quick-launcher helpers (AQ-179)', () => {
  it('detects / and Cmd+K / Ctrl+K shortcuts while ignoring modifiers, composing, and defaultPrevented', () => {
    expect(isQuickLauncherShortcut({ key: '/', metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false, isComposing: false })).toBe(true)
    expect(isQuickLauncherShortcut({ key: 'k', metaKey: true, ctrlKey: false, altKey: false, defaultPrevented: false, isComposing: false })).toBe(true)
    expect(isQuickLauncherShortcut({ key: 'K', metaKey: false, ctrlKey: true, altKey: false, defaultPrevented: false, isComposing: false })).toBe(true)

    expect(isQuickLauncherShortcut({ key: '/', metaKey: true, ctrlKey: false, altKey: false, defaultPrevented: false, isComposing: false })).toBe(false)
    expect(isQuickLauncherShortcut({ key: '/', metaKey: false, ctrlKey: true, altKey: false, defaultPrevented: false, isComposing: false })).toBe(false)
    expect(isQuickLauncherShortcut({ key: '/', metaKey: false, ctrlKey: false, altKey: true, defaultPrevented: false, isComposing: false })).toBe(false)
    expect(isQuickLauncherShortcut({ key: 'k', metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false, isComposing: false })).toBe(false)
    expect(isQuickLauncherShortcut({ key: 'k', metaKey: true, ctrlKey: false, altKey: true, defaultPrevented: false, isComposing: false })).toBe(false)
    expect(isQuickLauncherShortcut({ key: '/', metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: true, isComposing: false })).toBe(false)
    expect(isQuickLauncherShortcut({ key: '/', metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false, isComposing: true })).toBe(false)
  })

  it('blocks triggering inside text controls, contentEditable, or open dialogs', () => {
    const input = document.createElement('input')
    const textarea = document.createElement('textarea')
    const select = document.createElement('select')
    const editable = document.createElement('div')
    editable.contentEditable = 'true'
    const button = document.createElement('button')
    document.body.append(input, textarea, select, editable, button)
    try {
      expect(isEditableElement(input)).toBe(true)
      expect(isEditableElement(textarea)).toBe(true)
      expect(isEditableElement(select)).toBe(true)
      expect(isEditableElement(editable)).toBe(true)
      expect(isEditableElement(button)).toBe(false)

      expect(canTriggerQuickLauncher({ activeElement: input })).toBe(false)
      expect(canTriggerQuickLauncher({ activeElement: textarea })).toBe(false)
      expect(canTriggerQuickLauncher({ activeElement: select })).toBe(false)
      expect(canTriggerQuickLauncher({ activeElement: editable })).toBe(false)
      expect(canTriggerQuickLauncher({ activeElement: button })).toBe(true)

      const dialog = document.createElement('dialog')
      dialog.setAttribute('open', '')
      document.body.append(dialog)
      try {
        expect(canTriggerQuickLauncher({ activeElement: button })).toBe(false)
      } finally {
        dialog.remove()
      }
    } finally {
      input.remove()
      textarea.remove()
      select.remove()
      editable.remove()
      button.remove()
    }
  })

  it('restores focus to a valid prior element or falls back safely when hidden/occluded/body', () => {
    const fallback = document.createElement('button')
    const trigger = document.createElement('button')
    const occluded = document.createElement('a')
    occluded.href = 'https://example.test'
    occluded.tabIndex = -1
    occluded.setAttribute('aria-hidden', 'true')
    document.body.append(fallback, trigger, occluded)
    try {
      expect(resolveFocusRestoreTarget(trigger, fallback)).toBe(trigger)
      expect(resolveFocusRestoreTarget(document.body, fallback)).toBe(fallback)
      expect(resolveFocusRestoreTarget(occluded, fallback)).toBe(fallback)
      trigger.disabled = true
      expect(resolveFocusRestoreTarget(trigger, fallback)).toBe(fallback)
    } finally {
      fallback.remove()
      trigger.remove()
      occluded.remove()
    }
  })
})

describe('ServicesDialog quick-launcher integration (AQ-179)', () => {
  let root: Root | undefined
  let container: HTMLDivElement | undefined

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0)
      return 1
    })
  })

  afterEach(() => {
    if (root) act(() => root!.unmount())
    container?.remove()
    root = undefined
    container = undefined
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function QuickLauncherHarness({
    onHighlight,
    onFocusFish,
  }: {
    onHighlight: (id: string | undefined) => void
    onFocusFish: (id: string) => void
  }) {
    const [open, setOpen] = useState(false)
    const servicesButtonRef = useRef<HTMLButtonElement>(null)
    const returnFocusRef = useRef<HTMLElement | null>(null)

    useQuickLauncherShortcut({
      enabled: !open,
      onOpen: (active) => {
        returnFocusRef.current = active
        setOpen(true)
      },
    })

    function close(restore = true) {
      setOpen(false)
      onHighlight(undefined)
      if (restore) {
        const target = resolveFocusRestoreTarget(returnFocusRef.current, servicesButtonRef.current)
        window.requestAnimationFrame(() => target?.focus())
      }
    }

    return (
      <div>
        <button ref={servicesButtonRef} type="button" id="services-trigger" onClick={() => { returnFocusRef.current = servicesButtonRef.current; setOpen(true) }}>
          Services
        </button>
        <button type="button" id="feed-trigger">Feed</button>
        <input type="text" id="other-input" aria-label="Other input" />
        {open && (
          <ServicesDialog
            services={sampleServices}
            onHighlightService={onHighlight}
            onFocusService={(id) => { close(false); onFocusFish(id) }}
            onClose={() => close(true)}
            onManage={() => close(false)}
          />
        )}
      </div>
    )
  }

  it('opens ServicesDialog with / or Cmd+K/Ctrl+K, focuses search, closes on Esc, restores focus, and clears spotlight', () => {
    const onHighlight = vi.fn()
    const onFocusFish = vi.fn()
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    act(() => { root!.render(<QuickLauncherHarness onHighlight={onHighlight} onFocusFish={onFocusFish} />) })

    const feedBtn = container.querySelector<HTMLButtonElement>('#feed-trigger')!
    const otherInput = container.querySelector<HTMLInputElement>('#other-input')!

    // Typing / inside an input must not open the dialog.
    otherInput.focus()
    const blockedEvent = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    act(() => { window.dispatchEvent(blockedEvent) })
    expect(container.querySelector('dialog.services-dialog')).toBeNull()
    expect(blockedEvent.defaultPrevented).toBe(false)

    // Pressing / from a regular button opens ServicesDialog and focuses the search input.
    feedBtn.focus()
    const slashEvent = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    act(() => { window.dispatchEvent(slashEvent) })
    expect(slashEvent.defaultPrevented).toBe(true)
    const dialog = container.querySelector<HTMLDialogElement>('dialog.services-dialog')
    expect(dialog).not.toBeNull()
    const searchInput = dialog!.querySelector<HTMLInputElement>('input[type="search"]')!
    expect(document.activeElement).toBe(searchInput)
    expect(onHighlight).toHaveBeenLastCalledWith('github')

    // Pressing Esc closes dialog, restores focus to Feed button, and clears spotlight.
    const escEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    act(() => { searchInput.dispatchEvent(escEvent) })
    expect(container.querySelector('dialog.services-dialog')).toBeNull()
    expect(document.activeElement).toBe(feedBtn)
    expect(onHighlight).toHaveBeenLastCalledWith(undefined)

    // Pressing Cmd+K when focus is on body opens ServicesDialog, and Esc falls back to Services button.
    feedBtn.blur()
    const cmdKEvent = new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true })
    act(() => { window.dispatchEvent(cmdKEvent) })
    expect(cmdKEvent.defaultPrevented).toBe(true)
    const searchAgain = container.querySelector<HTMLInputElement>('dialog.services-dialog input[type="search"]')!
    expect(document.activeElement).toBe(searchAgain)

    act(() => { searchAgain.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    expect(container.querySelector('dialog.services-dialog')).toBeNull()
    expect(document.activeElement).toBe(container.querySelector('#services-trigger'))

    // Pressing Ctrl+K also opens ServicesDialog cleanly.
    const ctrlKEvent = new KeyboardEvent('keydown', { key: 'K', ctrlKey: true, bubbles: true, cancelable: true })
    act(() => { window.dispatchEvent(ctrlKEvent) })
    expect(ctrlKEvent.defaultPrevented).toBe(true)
    expect(container.querySelector('dialog.services-dialog')).not.toBeNull()
  })
})
