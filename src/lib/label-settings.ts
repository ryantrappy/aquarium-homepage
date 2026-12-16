/** Local persistence for fish label visibility preferences (AQ-89.1).
 * Unlinked (display-only) fish labels default to hover/focus-only so the
 * reef tank stays uncluttered; users can opt in to persistent unlinked labels. */

export const SHOW_UNLINKED_LABELS_STORAGE_KEY = 'reef-control:show-unlinked-labels'

/** Defaults to false (hide display-only `no link` pills until hover, focus, or click). */
export function readShowUnlinkedLabels(): boolean {
  try {
    return window.localStorage.getItem(SHOW_UNLINKED_LABELS_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeShowUnlinkedLabels(enabled: boolean): void {
  try {
    window.localStorage.setItem(SHOW_UNLINKED_LABELS_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // Private-mode / disabled storage must not break the settings modal.
  }
}
