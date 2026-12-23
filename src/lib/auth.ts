export type AuthStatus = {
  authEnabled: boolean
  readOnly: boolean
  authenticated: boolean
  canEdit: boolean
  user?: string
  loginUrl?: string
  logoutUrl?: string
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

export function canAccessPrivateAquarium(status: AuthStatus): boolean {
  return status.canEdit
}

export function isDemoModeStatus(status: AuthStatus): boolean {
  return !status.canEdit
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const response = await fetch('/api/auth/session', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  let body: unknown
  try {
    body = await response.json()
  } catch {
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
    !('authEnabled' in body) ||
    !('readOnly' in body) ||
    !('authenticated' in body) ||
    !('canEdit' in body)
  ) {
    throw new Error('The sign-in service returned an invalid status response.')
  }
  const value = body as Partial<AuthStatus>
  return {
    authEnabled: Boolean(value.authEnabled),
    readOnly: Boolean(value.readOnly),
    authenticated: Boolean(value.authenticated),
    canEdit: Boolean(value.canEdit),
    ...(typeof value.user === 'string' && value.user.trim() ? { user: value.user.trim() } : {}),
    ...(typeof value.loginUrl === 'string' && value.loginUrl.trim() ? { loginUrl: value.loginUrl.trim() } : {}),
    ...(typeof value.logoutUrl === 'string' && value.logoutUrl.trim() ? { logoutUrl: value.logoutUrl.trim() } : {}),
  }
}
