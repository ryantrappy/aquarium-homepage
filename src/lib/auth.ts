import type { HabitatPreset } from './habitat-preset'

export type AuthStatus = {
  authEnabled: boolean
  readOnly: boolean
  authenticated: boolean
  canEdit: boolean
  user?: string
  loginUrl?: string
  logoutUrl?: string
}

export function resolveSignInUrl(loginUrl: string | undefined, routeHabitat?: HabitatPreset): string {
  const base = loginUrl?.trim() || '/login'
  if (!routeHabitat) return base
  if (base === '/login' || base === '/login/') {
    return `/login/${routeHabitat}`
  }
  if (base.startsWith('/') && !base.startsWith('//') && !base.includes('?') && !base.includes('#') && /\/login\/?$/.test(base)) {
    return `${base.replace(/\/$/, '')}/${routeHabitat}`
  }
  try {
    const parsed = new URL(base)
    const rd = parsed.searchParams.get('rd')
    if (rd) {
      const rdUrl = new URL(rd)
      if (rdUrl.pathname === '/' || rdUrl.pathname === '') {
        rdUrl.pathname = `/${routeHabitat}`
        parsed.searchParams.set('rd', rdUrl.toString())
        return parsed.toString()
      }
    }
  } catch {
    // Preserve non-URL custom login targets unchanged.
  }
  return base
}

export const DEFAULT_AUTH_STATUS: AuthStatus = {
  authEnabled: false,
  readOnly: false,
  authenticated: false,
  canEdit: true,
}

export const UNAUTHENTICATED_AUTH_STATUS: AuthStatus = {
  authEnabled: false,
  readOnly: true,
  authenticated: false,
  canEdit: false,
}

export function signedOutStatus(loginUrl = '/login'): AuthStatus {
  return { authEnabled: true, readOnly: false, authenticated: false, canEdit: false, loginUrl }
}

export function canAccessPrivateAquarium(status: AuthStatus): boolean {
  return status.canEdit && !status.readOnly && (!status.authEnabled || status.authenticated)
}

export function isDemoModeStatus(status: AuthStatus): boolean {
  return !canAccessPrivateAquarium(status)
}

// Config and the three equipment polls can each be the first request to
// discover that a session has ended. Only an explicit denial revokes access.
const deniedEvent = 'aquarium:access-denied'

export function reportAccessDenied(response: Response): boolean {
  if (response.status !== 401 && response.status !== 403) return false
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(deniedEvent, { detail: response.status }))
  }
  return true
}

export function onAccessDenied(handler: (status: 401 | 403) => void) {
  function receive(event: Event) {
    const status = (event as CustomEvent<unknown>).detail
    if (status === 401 || status === 403) handler(status)
  }
  window.addEventListener(deniedEvent, receive)
  return () => window.removeEventListener(deniedEvent, receive)
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const response = await fetch('/api/auth/session', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  if (response.status === 401) return signedOutStatus()
  if (response.status === 403) return UNAUTHENTICATED_AUTH_STATUS
  let body: unknown
  try {
    body = await response.json()
  } catch {
    if (response.ok) return UNAUTHENTICATED_AUTH_STATUS
    throw new Error('The sign-in service returned an unexpected response.')
  }
  if (!response.ok) {
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error
      : 'Authentication status request failed.'
    throw new Error(message)
  }
  if (
    !body ||
    typeof body !== 'object' ||
    !('authEnabled' in body) || typeof body.authEnabled !== 'boolean' ||
    !('readOnly' in body) || typeof body.readOnly !== 'boolean' ||
    !('authenticated' in body) || typeof body.authenticated !== 'boolean' ||
    !('canEdit' in body) || typeof body.canEdit !== 'boolean'
  ) {
    return UNAUTHENTICATED_AUTH_STATUS
  }
  const value = body as AuthStatus
  if (!canAccessPrivateAquarium(value)) {
    if (value.readOnly || !value.authEnabled) return UNAUTHENTICATED_AUTH_STATUS
    return signedOutStatus(typeof value.loginUrl === 'string' ? value.loginUrl.trim() || undefined : undefined)
  }
  return {
    authEnabled: body.authEnabled,
    readOnly: body.readOnly,
    authenticated: body.authenticated,
    canEdit: true,
    ...(typeof value.user === 'string' && value.user.trim() ? { user: value.user.trim() } : {}),
    ...(typeof value.loginUrl === 'string' && value.loginUrl.trim() ? { loginUrl: value.loginUrl.trim() } : {}),
    ...(typeof value.logoutUrl === 'string' && value.logoutUrl.trim() ? { logoutUrl: value.logoutUrl.trim() } : {}),
  }
}
