import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOGIN_URL,
  filterVisibleConfig,
  getAuthStatus,
  isProxyAuthEnabled,
  isReadOnlyMode,
} from './auth'
import type { VersionedConfig } from './shared-config'

describe('server Authelia proxy auth helpers', () => {
  it('defaults to open mode when REEF_AUTH_MODE is unset and read-only is disabled', () => {
    const request = new Request('http://localhost:3000/api/config')
    expect(isProxyAuthEnabled({})).toBe(false)
    expect(getAuthStatus(request, {})).toEqual({
      authEnabled: false,
      readOnly: false,
      authenticated: false,
      canEdit: true,
    })
  })

  it('enforces read-only mode even when Authelia headers are present', () => {
    const env = { REEF_READ_ONLY: 'true', REEF_AUTH_MODE: 'proxy' }
    const request = new Request('http://localhost:3000/api/config', {
      headers: { 'Remote-User': 'ryan' },
    })

    expect(isReadOnlyMode(env)).toBe(true)
    expect(getAuthStatus(request, env)).toEqual({
      authEnabled: false,
      readOnly: true,
      authenticated: false,
      canEdit: false,
    })
  })

  it('rejects unauthenticated requests in proxy mode and accepts valid Remote-User headers', () => {
    const env = {
      REEF_AUTH_MODE: 'proxy',
      REEF_AUTH_LOGOUT_URL: 'https://auth.example.com/logout',
    }
    const anonRequest = new Request('https://aquarium.example.com/api/config')
    expect(getAuthStatus(anonRequest, env)).toEqual({
      authEnabled: true,
      readOnly: false,
      authenticated: false,
      canEdit: false,
      loginUrl: DEFAULT_LOGIN_URL,
      logoutUrl: 'https://auth.example.com/logout',
    })

    const authedRequest = new Request('https://aquarium.example.com/api/config', {
      headers: { 'Remote-User': 'ryan' },
    })
    expect(getAuthStatus(authedRequest, env)).toEqual({
      authEnabled: true,
      readOnly: false,
      authenticated: true,
      canEdit: true,
      user: 'ryan',
      loginUrl: DEFAULT_LOGIN_URL,
      logoutUrl: 'https://auth.example.com/logout',
    })
  })

  it('enforces REEF_AUTH_ALLOWED_USERS and REEF_AUTH_ALLOWED_GROUPS when configured', () => {
    const env = {
      REEF_AUTH_MODE: 'authelia',
      REEF_AUTH_ALLOWED_USERS: 'Ryan, Alex',
      REEF_AUTH_ALLOWED_GROUPS: 'admins, homelab',
      REEF_AUTH_LOGIN_URL: 'https://auth.example.com/?rd=https://aquarium.example.com',
    }

    const wrongUser = new Request('https://aquarium.example.com/api/config', {
      headers: { 'Remote-User': 'guest', 'Remote-Groups': 'admins' },
    })
    expect(getAuthStatus(wrongUser, env).canEdit).toBe(false)

    const wrongGroup = new Request('https://aquarium.example.com/api/config', {
      headers: { 'Remote-User': 'ryan', 'Remote-Groups': 'viewers' },
    })
    expect(getAuthStatus(wrongGroup, env).canEdit).toBe(false)

    const allowed = new Request('https://aquarium.example.com/api/config', {
      headers: { 'Remote-User': 'ryan', 'Remote-Groups': 'users, homelab' },
    })
    expect(getAuthStatus(allowed, env)).toEqual({
      authEnabled: true,
      readOnly: false,
      authenticated: true,
      canEdit: true,
      user: 'ryan',
      loginUrl: 'https://auth.example.com/?rd=https://aquarium.example.com',
    })
  })

  it('supports custom user and group header names', () => {
    const env = {
      REEF_AUTH_MODE: 'proxy',
      REEF_AUTH_USER_HEADER: 'X-Auth-User',
      REEF_AUTH_GROUPS_HEADER: 'X-Auth-Groups',
      REEF_AUTH_ALLOWED_GROUPS: 'reef-owners',
    }
    const request = new Request('https://aquarium.example.com/api/config', {
      headers: { 'X-Auth-User': 'ryan', 'X-Auth-Groups': 'reef-owners' },
    })
    expect(getAuthStatus(request, env)).toMatchObject({
      authenticated: true,
      canEdit: true,
      user: 'ryan',
    })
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
