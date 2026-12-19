export type AuthStatus = {
  authEnabled: boolean
  readOnly: boolean
  authenticated: boolean
  canEdit: boolean
  ttlDays: number
}

export const DEFAULT_AUTH_STATUS: AuthStatus = {
  authEnabled: false,
  readOnly: false,
  authenticated: false,
  canEdit: true,
  ttlDays: 365,
}

async function parseAuthResponse(response: Response): Promise<AuthStatus> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('The sign-in service returned an unexpected response.')
  }
  if (!response.ok) {
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error
      : 'Authentication request failed.'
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
    ttlDays: typeof value.ttlDays === 'number' && Number.isFinite(value.ttlDays) ? value.ttlDays : 365,
  }
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const response = await fetch('/api/auth/session', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  return parseAuthResponse(response)
}

export async function loginWithPassword(password: string): Promise<AuthStatus> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password }),
  })
  return parseAuthResponse(response)
}

export async function logoutSession(): Promise<AuthStatus> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  })
  return parseAuthResponse(response)
}
