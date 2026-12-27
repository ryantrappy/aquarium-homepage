/** Local persistence for pointer curiosity and glass-tap reactivity (AQ-175).
 * Enabled by default so the reef feels responsive out of the box; read after
 * mount in React to avoid SSR hydration mismatches. */

export const POINTER_REACTIONS_STORAGE_KEY = 'reef-control:pointer-reactions-enabled'
export const DEFAULT_POINTER_REACTIONS_ENABLED = true

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): StorageLike | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

/** Defaults to true (enabled) when unset or when storage is unavailable. */
export function readPointerReactionsEnabled(
  storage: StorageLike | undefined = defaultStorage(),
): boolean {
  try {
    const raw = storage?.getItem(POINTER_REACTIONS_STORAGE_KEY)
    if (raw === '0') return false
    if (raw === '1') return true
    return DEFAULT_POINTER_REACTIONS_ENABLED
  } catch {
    return DEFAULT_POINTER_REACTIONS_ENABLED
  }
}

export function writePointerReactionsEnabled(
  enabled: boolean,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(POINTER_REACTIONS_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // Private-mode / disabled storage must not break the settings modal.
  }
}
