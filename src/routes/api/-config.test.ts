import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSessionToken, SESSION_COOKIE_NAME } from '../../server/auth'
import { authorizeConfigWrite, createConfigAnyHandler, Route, validateWriteOrigin } from './config'

afterEach(() => vi.unstubAllEnvs())

describe('config write origin guard', () => {
  it('allows matching-origin and non-browser requests in development', () => {
    expect(validateWriteOrigin(new Request('https://reef.example/api/config', {
      method: 'PUT', headers: { Origin: 'https://reef.example', 'Sec-Fetch-Site': 'same-origin' },
    }))).toBeUndefined()
    expect(validateWriteOrigin(new Request('https://reef.example/api/config', { method: 'PUT' }))).toBeUndefined()
  })

  it('matches the configured external HTTPS origin behind Caddy without trusting proxy headers', () => {
    expect(validateWriteOrigin(new Request('http://reef-control:3000/api/config', {
      method: 'PUT',
      headers: {
        Origin: 'https://aquarium.ryantr.app',
        Host: 'reef-control:3000',
        'Sec-Fetch-Site': 'same-origin',
      },
    }), 'https://aquarium.ryantr.app')).toBeUndefined()
  })

  it('allows the exact local Compose default origin and rejects other hosts', () => {
    expect(validateWriteOrigin(new Request('http://reef-control:3000/api/config', {
      method: 'PUT',
      headers: { Origin: 'http://localhost:3004', 'Sec-Fetch-Site': 'same-origin' },
    }), 'http://localhost:3004')).toBeUndefined()
    expect(validateWriteOrigin(new Request('http://reef-control:3000/api/config', {
      method: 'PUT',
      headers: { Origin: 'https://aquarium.example.com', 'Sec-Fetch-Site': 'same-origin' },
    }), 'http://localhost:3004')).toMatch(/Cross-origin/)
  })

  it('still rejects an origin that differs from the configured public origin', () => {
    expect(validateWriteOrigin(new Request('http://reef-control:3000/api/config', {
      method: 'PUT',
      headers: { Origin: 'https://attacker.example' },
    }), 'https://aquarium.ryantr.app')).toMatch(/Cross-origin/)
  })

  it('uses the request URL in local development when no public origin is configured', () => {
    expect(validateWriteOrigin(new Request('http://localhost:3000/api/config', {
      method: 'PUT', headers: { Origin: 'http://localhost:3000' },
    }), '')).toBeUndefined()
  })

  it('rejects cross-origin and cross-site writes', () => {
    expect(validateWriteOrigin(new Request('https://reef.example/api/config', {
      method: 'PUT', headers: { Origin: 'https://attacker.example' },
    }))).toMatch(/Cross-origin/)
    expect(validateWriteOrigin(new Request('https://reef.example/api/config', {
      method: 'POST', headers: { 'Sec-Fetch-Site': 'cross-site' },
    }))).toMatch(/Cross-origin/)
  })

  it('requires same-origin evidence for production writes when browser headers are omitted', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('REEF_PUBLIC_ORIGIN', 'https://reef.example')

    expect(validateWriteOrigin(new Request('https://reef.example/api/config', { method: 'PUT' }))).toMatch(/same-origin/)
    expect(validateWriteOrigin(new Request('https://reef.example/api/config', {
      method: 'POST', headers: { 'Sec-Fetch-Site': 'same-origin' },
    }))).toBeUndefined()
    expect(validateWriteOrigin(new Request('http://reef-control:3000/api/config', {
      method: 'PUT', headers: { Origin: 'https://reef.example' },
    }))).toBeUndefined()
  })
})

describe('config unsupported method handler', () => {
  it('registers ANY and returns a standard 405 response without invoking config handlers', async () => {
    const handlers = Route.options.server?.handlers ?? {}
    expect(Object.keys(handlers).sort()).toEqual(['ANY', 'GET', 'POST', 'PUT'])

    const response = await createConfigAnyHandler()({
      request: new Request('https://reef.example/api/config', { method: 'PATCH' }),
    })
    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe('GET, HEAD, PUT, POST')
    await expect(response.json()).resolves.toEqual({ error: 'Method not allowed.' })
  })
})

describe('config write authorization guard', () => {
  it('allows writes when auth is not configured and read-only is disabled', () => {
    expect(authorizeConfigWrite(new Request('https://reef.example/api/config', { method: 'PUT' }))).toBeUndefined()
  })

  it('rejects unauthenticated writes with 401 and accepts valid session cookies when auth is enabled', async () => {
    vi.stubEnv('REEF_ADMIN_PASSWORD', 'my-secret')
    const unauth = authorizeConfigWrite(new Request('https://reef.example/api/config', { method: 'PUT' }))
    expect(unauth?.status).toBe(401)
    await expect(unauth?.json()).resolves.toEqual({ error: 'Sign in required to change aquarium settings.' })

    const { token } = createSessionToken()
    const authed = authorizeConfigWrite(new Request('https://reef.example/api/config', {
      method: 'PUT',
      headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    }))
    expect(authed).toBeUndefined()
  })

  it('rejects all writes with 403 in read-only mode even with a valid session cookie', async () => {
    vi.stubEnv('REEF_ADMIN_PASSWORD', 'my-secret')
    vi.stubEnv('REEF_READ_ONLY', 'true')
    const { token } = createSessionToken()
    const blocked = authorizeConfigWrite(new Request('https://reef.example/api/config', {
      method: 'PUT',
      headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    }))
    expect(blocked?.status).toBe(403)
    await expect(blocked?.json()).resolves.toMatchObject({ error: expect.stringMatching(/read-only/i) })
  })
})
