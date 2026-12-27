import { useEffect, useRef } from 'react'

export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
}

export function isQuickLauncherShortcut(
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'defaultPrevented' | 'isComposing'>,
): boolean {
  if (event.defaultPrevented || event.isComposing) return false
  if (event.altKey) return false
  if (event.key === '/' && !event.metaKey && !event.ctrlKey) return true
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') return true
  return false
}

export function canTriggerQuickLauncher({
  blocked = false,
  activeElement = typeof document !== 'undefined' ? document.activeElement : null,
  rootDocument = typeof document !== 'undefined' ? document : undefined,
}: {
  blocked?: boolean
  activeElement?: Element | null
  rootDocument?: Document
} = {}): boolean {
  if (blocked) return false
  if (rootDocument?.querySelector('dialog[open]')) return false
  if (isEditableElement(activeElement)) return false
  if (activeElement instanceof HTMLElement && activeElement.closest('dialog, [role="dialog"]')) return false
  return true
}

export function resolveFocusRestoreTarget(
  preferred: HTMLElement | null,
  fallback: HTMLElement | null,
): HTMLElement | null {
  if (
    preferred
    && preferred.isConnected
    && preferred !== preferred.ownerDocument?.body
    && preferred !== preferred.ownerDocument?.documentElement
    && preferred.tabIndex >= 0
    && !preferred.matches(':disabled')
    && !preferred.closest('[hidden], [inert], [aria-hidden="true"]')
  ) {
    return preferred
  }
  if (
    fallback
    && fallback.isConnected
    && !fallback.matches(':disabled')
    && !fallback.closest('[hidden], [inert], [aria-hidden="true"]')
  ) {
    return fallback
  }
  return null
}

export function useQuickLauncherShortcut({
  enabled,
  onOpen,
}: {
  enabled: boolean
  onOpen: (returnFocusTarget: HTMLElement | null) => void
}) {
  const onOpenRef = useRef(onOpen)
  onOpenRef.current = onOpen

  useEffect(() => {
    if (!enabled) return
    function onKeyDown(event: KeyboardEvent) {
      if (!isQuickLauncherShortcut(event)) return
      if (!canTriggerQuickLauncher({ blocked: !enabled, activeElement: document.activeElement, rootDocument: document })) return
      if (isEditableElement(event.target)) return
      event.preventDefault()
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
      onOpenRef.current(active)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
