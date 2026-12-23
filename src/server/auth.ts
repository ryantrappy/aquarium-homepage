import { createHash } from 'node:crypto'
import { DEFAULT_DEMO_STOCKING_PREFS, selectDemoServices } from '../lib/demo-services'
import type { VersionedConfig } from './shared-config'

export const DEFAULT_USER_HEADER = 'Remote-User'
export const DEFAULT_GROUPS_HEADER = 'Remote-Groups'
export const DEFAULT_LOGIN_URL = '/login'

export type AuthEnv = {
  REEF_AUTH_MODE?: string
  REEF_AUTH_USER_HEADER?: string
  REEF_AUTH_ALLOWED_USERS?: string
  REEF_AUTH_GROUPS_HEADER?: string
  REEF_AUTH_ALLOWED_GROUPS?: string
  REEF_AUTH_LOGIN_URL?: string
  REEF_AUTH_LOGOUT_URL?: string
  REEF_READ_ONLY?: string
}

export type AuthStatus = {
  authEnabled: boolean
  readOnly: boolean
  authenticated: boolean
  canEdit: boolean
  user?: string
  loginUrl?: string
  logoutUrl?: string
}

function getEnv(env?: AuthEnv): AuthEnv {
  return env ?? (process.env as AuthEnv)
}

export function isReadOnlyMode(env?: AuthEnv): boolean {
  const value = getEnv(env).REEF_READ_ONLY?.trim().toLowerCase()
  return value === 'true' || value === '1' || value === 'yes'
}

export function isProxyAuthEnabled(env?: AuthEnv): boolean {
  const value = getEnv(env).REEF_AUTH_MODE?.trim().toLowerCase()
  return value === 'proxy' || value === 'authelia'
}

function parseList(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0)
}

function readAuthenticatedUser(request: Request, env?: AuthEnv): string | undefined {
  const resolved = getEnv(env)
  const userHeader = resolved.REEF_AUTH_USER_HEADER?.trim() || DEFAULT_USER_HEADER
  const rawUser = request.headers.get(userHeader)?.trim()
  if (!rawUser) return undefined

  const allowedUsers = parseList(resolved.REEF_AUTH_ALLOWED_USERS)
  if (allowedUsers.length > 0 && !allowedUsers.includes(rawUser.toLowerCase())) {
    return undefined
  }

  const allowedGroups = parseList(resolved.REEF_AUTH_ALLOWED_GROUPS)
  if (allowedGroups.length > 0) {
    const groupsHeader = resolved.REEF_AUTH_GROUPS_HEADER?.trim() || DEFAULT_GROUPS_HEADER
    const userGroups = parseList(request.headers.get(groupsHeader) ?? undefined)
    if (!userGroups.some((group) => allowedGroups.includes(group))) {
      return undefined
    }
  }

  return rawUser
}

export function getAuthStatus(request: Request, env?: AuthEnv): AuthStatus {
  const resolved = getEnv(env)
  const readOnly = isReadOnlyMode(resolved)
  if (readOnly) {
    return { authEnabled: false, readOnly: true, authenticated: false, canEdit: false }
  }

  const authEnabled = isProxyAuthEnabled(resolved)
  if (!authEnabled) {
    return { authEnabled: false, readOnly: false, authenticated: false, canEdit: true }
  }

  const user = readAuthenticatedUser(request, resolved)
  const authenticated = Boolean(user)
  const loginUrl = resolved.REEF_AUTH_LOGIN_URL?.trim() || DEFAULT_LOGIN_URL
  const logoutUrl = resolved.REEF_AUTH_LOGOUT_URL?.trim() || undefined

  return {
    authEnabled: true,
    readOnly: false,
    authenticated,
    canEdit: authenticated,
    ...(user ? { user } : {}),
    loginUrl,
    ...(logoutUrl ? { logoutUrl } : {}),
  }
}

export function canAccessPrivateAquarium(status: AuthStatus): boolean {
  return status.canEdit
}

export function authorizePrivateAccess(
  request: Request,
  resourceLabel: string,
  env?: AuthEnv,
): Response | undefined {
  const status = getAuthStatus(request, env)
  if (status.readOnly) {
    return Response.json(
      { error: `${resourceLabel} is unavailable in public demo mode.` },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (status.authEnabled && !status.authenticated) {
    return Response.json(
      { error: `Sign in required to access ${resourceLabel.toLowerCase()}.` },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  return undefined
}

let cachedDemoVersionedConfig: VersionedConfig | undefined

export function getDemoVersionedConfig(): VersionedConfig {
  if (!cachedDemoVersionedConfig) {
    const config: VersionedConfig['config'] = {
      version: 1,
      mode: 'reef',
      services: selectDemoServices(DEFAULT_DEMO_STOCKING_PREFS),
    }
    const revision = createHash('sha256').update(JSON.stringify(config)).digest('hex')
    cachedDemoVersionedConfig = { config, revision }
  }
  return cachedDemoVersionedConfig
}

export function filterVisibleConfig(versioned: VersionedConfig, includePrivate: boolean): VersionedConfig {
  if (includePrivate) return versioned
  return getDemoVersionedConfig()
}
