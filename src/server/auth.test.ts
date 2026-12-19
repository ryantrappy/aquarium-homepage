import { describe, expect, it } from 'vitest'
import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSessionToken,
  DEFAULT_AUTH_TTL_DAYS,
  filterVisibleConfig,
  getAuthStatus,
  getAuthTtlDays,
  isReadOnlyMode,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  verifyPassword,
  verifySessionToken,
} from './auth'
import type { VersionedConfig } from './shared-config'

describe('server auth helpers', () => {
  it('defaults to open mode when neither password nor read-only is set', () => {
    const request = new Request('http://localhost:3000/api/config')
    expect(getAuthStatus(request, {})).toEqual({
      authEnabled: false,
      readOnly: false,
      authenticated: false,
      canEdit: true,
      ttlDays: DEFAULT_AUTH_TTL_DAYS,
    })
  })

  it('enforces read-only mode even when a password is configured', () => {
    const env = { REEF_READ_ONLY: 'true', REEF_ADMIN_PASSWORD: 'secret' }
    const { token } = createSessionToken(1000, env)
    const request = new Request('http://localhost:3000/api/config', {
      headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    })

    expect(isReadOnlyMode(env)).toBe(true)
    expect(getAuthStatus(request, env, 1000)).toEqual({
      authEnabled: false,
      readOnly: true,
      authenticated: false,
      canEdit: false,
      ttlDays: DEFAULT_AUTH_TTL_DAYS,
    })
  })

  it('verifies passwords in constant time without matching wrong or empty values', () => {
    const env = { REEF_ADMIN_PASSWORD: 'correct-horse-battery-staple' }
    expect(verifyPassword('correct-horse-battery-staple', env)).toBe(true)
    expect(verifyPassword('wrong-password', env)).toBe(false)
    expect(verifyPassword('', env)).toBe(false)
    expect(verifyPassword('correct-horse-battery-staple', {})).toBe(false)
  })

  it('creates and verifies long-lived stateless HMAC session tokens', () => {
    const env = { REEF_ADMIN_PASSWORD: 'reef-pass', REEF_AUTH_TTL_DAYS: '180' }
    const now = 1_700_000_000
    const { token, maxAge, expiresAt } = createSessionToken(now, env)

    expect(getAuthTtlDays(env)).toBe(180)
    expect(maxAge).toBe(180 * 86400)
    expect(expiresAt).toBe(now + maxAge)
    expect(verifySessionToken(token, now, env)).toBe(true)
    expect(verifySessionToken(token, expiresAt - 1, env)).toBe(true)
    expect(verifySessionToken(token, expiresAt, env)).toBe(false)
    expect(verifySessionToken(`${token}x`, now, env)).toBe(false)
    // Changing password invalidates old tokens when no separate REEF_AUTH_SECRET is set.
    expect(verifySessionToken(token, now, { REEF_ADMIN_PASSWORD: 'new-pass' })).toBe(false)
  })

  it('keeps tokens valid across password changes when REEF_AUTH_SECRET is set separately', () => {
    const now = 1_700_000_000
    const { token } = createSessionToken(now, { REEF_ADMIN_PASSWORD: 'old', REEF_AUTH_SECRET: 'stable-secret' })
    expect(verifySessionToken(token, now, { REEF_ADMIN_PASSWORD: 'new', REEF_AUTH_SECRET: 'stable-secret' })).toBe(true)
    expect(verifySessionToken(token, now, { REEF_ADMIN_PASSWORD: 'new', REEF_AUTH_SECRET: 'other-secret' })).toBe(false)
  })

  it('builds HttpOnly SameSite=Lax cookies and adds Secure on HTTPS origins', () => {
    const httpReq = new Request('http://localhost:3000/api/auth/login')
    const httpsReq = new Request('https://aquarium.example.com/api/auth/login')
    const proxiedReq = new Request('http://reef-control:3000/api/auth/login', {
      headers: { 'x-forwarded-proto': 'https' },
    })

    expect(isSecureRequest(httpReq, {})).toBe(false)
    expect(isSecureRequest(httpsReq, {})).toBe(true)
    expect(isSecureRequest(proxiedReq, {})).toBe(true)
    expect(isSecureRequest(httpReq, { REEF_PUBLIC_ORIGIN: 'https://aquarium.example.com' })).toBe(true)

    const setCookie = buildSessionCookie(httpsReq, 'abc.def', 86400, {})
    expect(setCookie).toContain('reef_session=abc.def')
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('SameSite=Lax')
    expect(setCookie).toContain('Max-Age=86400')
    expect(setCookie).toContain('Secure')

    const clearCookie = buildClearSessionCookie(httpsReq, {})
    expect(clearCookie).toContain('reef_session=')
    expect(clearCookie).toContain('Max-Age=0')
    expect(clearCookie).toContain('Secure')
  })

  it('filters private services and recomputes revision when viewer is not authorized', () => {
    const versioned: VersionedConfig = {
      revision: 'original-hash',
      config: {
        version: 1,
        mode: 'reef',
        services: [
          { id: 'pub', name: 'Public', url: 'https://example.com', fishId: 'yellow-tang', isExample: false },
          { id: 'priv', name: 'Secret NAS', url: 'http://192.168.1.50:5000', fishId: 'blue-tang', isExample: false, requiresAuth: true },
        ],
      },
    }

    const hidden = filterVisibleConfig(versioned, false)
    expect(hidden.config.services.map((service) => service.id)).toEqual(['pub'])
    expect(hidden.revision).not.toBe(versioned.revision)
    expect(JSON.stringify(hidden)).not.toContain('192.168.1.50')

    const visible = filterVisibleConfig(versioned, true)
    expect(visible).toBe(versioned)
    expect(visible.config.services.map((service) => service.id)).toEqual(['pub', 'priv'])
  })
})
