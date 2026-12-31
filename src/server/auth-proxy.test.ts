import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const proxy = readFileSync(new URL('../../deploy/Caddyfile.aquarium', import.meta.url), 'utf8')
const telemetryRoutes = readdirSync(new URL('../routes/api/telemetry/', import.meta.url))
  .filter(file => !file.startsWith('-') && file.endsWith('.ts'))
  .map(file => '/api/telemetry/' + file.slice(0, -3))

describe('the optional aquarium identity check', () => {
  // A single unverified equipment poll ends an otherwise valid private session.
  const paths = proxy.match(/@aquarium_auth_api path (.+)/)?.[1].trim().split(/\s+/) ?? []
  it.each(['/api/auth/session', '/api/config', ...telemetryRoutes])('covers %s', route => {
    expect(paths.some(path => path.endsWith('/*') ? route.startsWith(path.slice(0, -1)) : route === path)).toBe(true)
  })

  const dynamicPaths = proxy.match(/@aquarium_dynamic path (.+)/)?.[1].trim().split(/\s+/) ?? []
  it.each(['/', '/reef', '/rio-negro', '/login', '/login/reef', '/login/rio-negro', '/api/config'])(
    'marks %s as no-store',
    route => {
      expect(dynamicPaths.some(path => path.endsWith('/*') ? route.startsWith(path.slice(0, -1)) : route === path)).toBe(true)
    },
  )

  it('strips incoming identities before handling sign-in on all tank routes and copies only verified values', () => {
    const firstLoginIdx = proxy.indexOf('handle /login')
    expect(firstLoginIdx).toBeGreaterThan(-1)
    const beforeLogin = proxy.slice(0, firstLoginIdx)
    const [loginSection, api] = proxy.slice(firstLoginIdx).split('handle @aquarium_auth_api {')
    expect(loginSection).toMatch(/handle \/login\/reef \{[\s\S]*?@aquarium_login_reef_verified status 2xx\s+handle_response @aquarium_login_reef_verified \{\s+redir \* \/reef 302/)
    expect(loginSection).toMatch(/handle \/login\/rio-negro \{[\s\S]*?@aquarium_login_rio_negro_verified status 2xx\s+handle_response @aquarium_login_rio_negro_verified \{\s+redir \* \/rio-negro 302/)
    expect(loginSection).toMatch(/handle \/login \{[\s\S]*?@aquarium_login_verified status 2xx\s+handle_response @aquarium_login_verified \{\s+redir \* \/ 302/)
    const [verified, signedOut] = api.split('handle_response @aquarium_signed_out {')
    for (const header of ['Remote-User', 'Remote-Groups']) {
      expect(beforeLogin).toContain('request_header -' + header)
      expect(verified.split('handle_response @aquarium_verified {')[1])
        .toContain('request_header ' + header + ' {http.reverse_proxy.header.' + header + '}')
      expect(signedOut).not.toContain(header)
    }
  })
})
