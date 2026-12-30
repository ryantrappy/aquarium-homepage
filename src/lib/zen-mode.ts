/** Keyboard shortcut guards and status messaging for Zen display mode & photo capture (AQ-180). */

export type ZenShortcutAction = 'enter-zen' | 'exit-zen' | 'capture-snapshot' | 'toggle-auto-cruise'

export const ZEN_AUTO_CRUISE_QUERY_PARAM = 'cruise'

export function parseZenAutoCruiseQuery(search?: string): boolean {
  const rawSearch = search !== undefined
    ? search
    : typeof window !== 'undefined'
      ? window.location.search
      : ''
  if (!rawSearch) return false
  try {
    const raw = new URLSearchParams(rawSearch).get(ZEN_AUTO_CRUISE_QUERY_PARAM)
    if (raw === null) return false
    const normalized = raw.trim().toLowerCase()
    return normalized === '1' || normalized === 'true' || normalized === 'on'
  } catch {
    return false
  }
}

const EDITABLE_TAG_RE = /^(INPUT|TEXTAREA|SELECT)$/

/** Returns true when a target or focused element is an editable control where single-key shortcuts must not fire. */
export function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false
  const node = target as Partial<HTMLElement>
  if (node.isContentEditable) return true
  if (typeof node.tagName === 'string' && EDITABLE_TAG_RE.test(node.tagName.toUpperCase())) {
    return true
  }
  if (typeof node.closest === 'function') {
    const editableAncestor = node.closest(
      '[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]',
    )
    if (editableAncestor) return true
  }
  return false
}

/** Returns true when a native modal `<dialog open>` is currently displayed. */
export function hasOpenDialog(
  doc: Pick<Document, 'querySelector'> | null | undefined = typeof document !== 'undefined' ? document : undefined,
): boolean {
  return Boolean(doc?.querySelector('dialog[open]'))
}

/**
 * Resolves single-key aquarium display shortcuts (`H`, `Escape`, `P`).
 * - Always respects `defaultPrevented` and open native `<dialog open>` modals.
 * - `Escape` restores UI from Zen mode unless a popover owns Escape first.
 * - `H` toggles Zen mode and `P` triggers photo capture only when no modifier key is held,
 *   the key is not repeating, and focus/target is outside editable inputs.
 */
export function resolveZenShortcutAction(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'defaultPrevented' | 'target'>,
  options: {
    zenMode: boolean
    popoverOpen?: boolean
    doc?: Pick<Document, 'querySelector' | 'activeElement'>
  },
): ZenShortcutAction | null {
  if (event.defaultPrevented) return null
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (hasOpenDialog(doc)) return null

  if (event.key === 'Escape') {
    if (options.popoverOpen) return null
    return options.zenMode ? 'exit-zen' : null
  }

  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return null
  if (isEditableTarget(event.target) || isEditableTarget(doc?.activeElement)) return null

  if (event.key === 'h' || event.key === 'H') {
    return options.zenMode ? 'exit-zen' : 'enter-zen'
  }
  if ((event.key === 'c' || event.key === 'C') && options.zenMode) {
    return 'toggle-auto-cruise'
  }
  if (event.key === 'p' || event.key === 'P') {
    return 'capture-snapshot'
  }
  return null
}

/** Polite screen-reader status copy for entering/leaving Zen display mode. */
export function formatZenModeAnnouncement(zenMode: boolean): string {
  return zenMode
    ? 'Zen display mode enabled. Controls and labels hidden. Press H, Escape, or activate Show controls to restore them.'
    : 'Zen display mode disabled. Aquarium controls and labels restored.'
}

/** Polite screen-reader status copy for Zen Mode Auto-Cruise ambient tour (AQ-207). */
export function formatZenAutoCruiseAnnouncement(enabled: boolean, reason?: 'user-input' | 'reduced-motion'): string {
  if (enabled) {
    return 'Zen Auto-Cruise started. The camera will glide calmly between inhabitants and scenic viewpoints.'
  }
  if (reason === 'user-input') {
    return 'Zen Auto-Cruise paused for manual camera control.'
  }
  if (reason === 'reduced-motion') {
    return 'Zen Auto-Cruise disabled while reduced motion is active.'
  }
  return 'Zen Auto-Cruise stopped.'
}
