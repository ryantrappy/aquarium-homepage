import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import type { VersionedConfig } from './shared-config'

export const SESSION_COOKIE_NAME = 'reef_session'
export const DEFAULT_AUTH_TTL_DAYS = 365

const SESSION_VERSION = 1
const MAX_TTL_DAYS = 3650

export type AuthEnv = {
  REEF_ADMIN_PASSWORD?: string
  REEF_AUTH_SECRET?: string
  REEF_AUTH_TTL_DAYS?: string
  REEF_READ_ONLY?: string
  REEF_PUBLIC_ORIGIN?: string
}

export type AuthStatus = {
  authEnabled: boolean
  readOnly: boolean
  authenticated: boolean
  canEdit: boolean
  ttlDays: number
}

type SessionPayload = {
  v: number
  iat: number
  exp: number
}

function getEnv(env?: AuthEnv): AuthEnv {
  return env ?? (process.env as AuthEnv)
}

export function isReadOnlyMode(env?: AuthEnv): boolean {
  const value = getEnv(env).REEF_READ_ONLY?.trim().toLowerCase()
  return value === 'true' || value === '1' || value === 'yes'
}

export function getAdminPassword(env?: AuthEnv): string | undefined {
  const value = getEnv(env).REEF_ADMIN_PASSWORD
  return value && value.length > 0 ? value : undefined
}

export function getAuthTtlDays(env?: AuthEnv): number {
  const raw = getEnv(env).REEF_AUTH_TTL_DAYS?.trim()
  if (!raw) return DEFAULT_AUTH_TTL_DAYS
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_AUTH_TTL_DAYS
  return Math.min(Math.floor(parsed), MAX_TTL_DAYS)
}

function getSigningKey(env?: AuthEnv): Buffer | undefined {
  const resolved = getEnv(env)
  const explicitSecret = resolved.REEF_AUTH_SECRET?.trim()
  if (explicitSecret) {
    return createHash('sha256').update(`aquarium-session-secret:${explicitSecret}`).digest()
  }
  const password = getAdminPassword(resolved)
  if (!password) return undefined
  return createHash('sha256').update(`aquarium-session-from-password:${password}`).digest()
}

export function verifyPassword(submitted: string, env?: AuthEnv): boolean {
  const configured = getAdminPassword(env)
  if (!configured || typeof submitted !== 'string' || submitted.length === 0) return false
  const submittedHash = createHash('sha256').update(submitted).digest()
  const configuredHash = createHash('sha256').update(configured).digest()
  return timingSafeEqual(submittedHash, configuredHash)
}

export function createSessionToken(nowSeconds = Math.floor(Date.now() / 1000), env?: AuthEnv): { token: string; maxAge: number; expiresAt: number } {
  const key = getSigningKey(env)
  if (!key) {
    throw new Error('Authentication is not configured. Set REEF_ADMIN_PASSWORD before creating sessions.')
  }
  const maxAge = getAuthTtlDays(env) * 86400
  const expiresAt = nowSeconds + maxAge
  const payload: SessionPayload = {
    v: SESSION_VERSION,
    iat: nowSeconds,
    exp: expiresAt,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = createHmac('sha256', key).update(encodedPayload).digest('base64url')
  return {
    token: `${encodedPayload}.${signature}`,
    maxAge,
    expiresAt,
  }
}

export function verifySessionToken(token: string | undefined, nowSeconds = Math.floor(Date.now() / 1000), env?: AuthEnv): boolean {
  if (!token) return false
  const key = getSigningKey(env)
  if (!key) return false

  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [encodedPayload, providedSignature] = parts
  if (!encodedPayload || !providedSignature) return false

  const expectedSignature = createHmac('sha256', key).update(encodedPayload).digest()
  let providedBuffer: Buffer
  try {
    providedBuffer = Buffer.from(providedSignature, 'base64url')
  } catch {
    return false
  }
  if (providedBuffer.length !== expectedSignature.length) return false
  if (!timingSafeEqual(providedBuffer, expectedSignature)) return false

  let payload: unknown
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'))
  } catch {
    return false
  }
  if (!payload || typeof payload !== 'object') return false
  const record = payload as Partial<SessionPayload>
  if (record.v !== SESSION_VERSION) return false
  if (typeof record.exp !== 'number' || !Number.isFinite(record.exp)) return false
  if (typeof record.iat !== 'number' || !Number.isFinite(record.iat)) return false
  if (record.exp <= nowSeconds) return false
  return true
}

export function readCookie(request: Request, name = SESSION_COOKIE_NAME): string | undefined {
  const header = request.headers.get('Cookie')
  if (!header) return undefined
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue
    const key = part.slice(0, index).trim()
    if (key === name) {
      return decodeURIComponent(part.slice(index + 1).trim())
    }
  }
  return undefined
}

export function isSecureRequest(request: Request, env?: AuthEnv): boolean {
  const publicOrigin = getEnv(env).REEF_PUBLIC_ORIGIN?.trim()
  if (publicOrigin) {
    try {
      return new URL(publicOrigin).protocol === 'https:'
    } catch {
      // Fall through to request URL inspection
    }
  }
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  if (forwardedProto === 'https') return true
  try {
    return new URL(request.url).protocol === 'https:'
  } catch {
    return false
  }
}

export function buildSessionCookie(request: Request, token: string, maxAge: number, env?: AuthEnv): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ]
  if (isSecureRequest(request, env)) parts.push('Secure')
  return parts.join('; ')
}

export function buildClearSessionCookie(request: Request, env?: AuthEnv): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isSecureRequest(request, env)) parts.push('Secure')
  return parts.join('; ')
}

export function getAuthStatus(request: Request, env?: AuthEnv, nowSeconds = Math.floor(Date.now() / 1000)): AuthStatus {
  const readOnly = isReadOnlyMode(env)
  const passwordConfigured = Boolean(getAdminPassword(env))
  const authEnabled = passwordConfigured && !readOnly
  const ttlDays = getAuthTtlDays(env)

  if (readOnly) {
    return { authEnabled: false, readOnly: true, authenticated: false, canEdit: false, ttlDays }
  }
  if (!authEnabled) {
    return { authEnabled: false, readOnly: false, authenticated: false, canEdit: true, ttlDays }
  }

  const token = readCookie(request)
  const authenticated = verifySessionToken(token, nowSeconds, env)
  return { authEnabled: true, readOnly: false, authenticated, canEdit: authenticated, ttlDays }
}

export function filterVisibleConfig(versioned: VersionedConfig, includePrivate: boolean): VersionedConfig {
  if (includePrivate) return versioned
  const visibleServices = versioned.config.services.filter((service) => !service.requiresAuth)
  if (visibleServices.length === versioned.config.services.length) return versioned
  const filteredConfig = { ...versioned.config, services: visibleServices }
  const revision = createHash('sha256').update(JSON.stringify(filteredConfig)).digest('hex')
  return { config: filteredConfig, revision }
}

// Login throttling: bound online password guessing against the single shared
// admin password. Buckets are per client address and held in memory only, so a
// container restart clears counters (sessions themselves survive restarts).
export const LOGIN_MAX_FAILURES = 5
export const LOGIN_FAILURE_WINDOW_SECONDS = 15 * 60
export const LOGIN_LOCKOUT_SECONDS = 15 * 60

export type LoginThrottleDecision = {
  allowed: boolean
  retryAfterSeconds: number
}

type LoginAttemptBucket = {
  failures: number[]
  lockedUntil: number
}

export function getLoginClientKey(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwardedFor) return forwardedFor
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'unknown'
}

export function createLoginThrottle() {
  const buckets = new Map<string, LoginAttemptBucket>()

  function prune(bucket: LoginAttemptBucket, nowSeconds: number): void {
    const cutoff = nowSeconds - LOGIN_FAILURE_WINDOW_SECONDS
    bucket.failures = bucket.failures.filter((at) => at > cutoff)
  }

  function check(key: string, nowSeconds = Math.floor(Date.now() / 1000)): LoginThrottleDecision {
    const bucket = buckets.get(key)
    if (!bucket) return { allowed: true, retryAfterSeconds: 0 }
    if (bucket.lockedUntil > nowSeconds) {
      return { allowed: false, retryAfterSeconds: bucket.lockedUntil - nowSeconds }
    }
    prune(bucket, nowSeconds)
    if (bucket.failures.length === 0) buckets.delete(key)
    return { allowed: true, retryAfterSeconds: 0 }
  }

  function recordFailure(key: string, nowSeconds = Math.floor(Date.now() / 1000)): LoginThrottleDecision {
    const bucket = buckets.get(key) ?? { failures: [], lockedUntil: 0 }
    prune(bucket, nowSeconds)
    bucket.failures.push(nowSeconds)
    if (bucket.failures.length >= LOGIN_MAX_FAILURES) {
      bucket.lockedUntil = nowSeconds + LOGIN_LOCKOUT_SECONDS
      bucket.failures = []
    }
    buckets.set(key, bucket)
    return check(key, nowSeconds)
  }

  function recordSuccess(key: string): void {
    buckets.delete(key)
  }

  return { check, recordFailure, recordSuccess }
}

const loginThrottle = createLoginThrottle()

export function checkLoginAllowed(request: Request, nowSeconds = Math.floor(Date.now() / 1000)): LoginThrottleDecision {
  return loginThrottle.check(getLoginClientKey(request), nowSeconds)
}

export function recordLoginFailure(request: Request, nowSeconds = Math.floor(Date.now() / 1000)): LoginThrottleDecision {
  return loginThrottle.recordFailure(getLoginClientKey(request), nowSeconds)
}

export function recordLoginSuccess(request: Request): void {
  loginThrottle.recordSuccess(getLoginClientKey(request))
}
