// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useDiskReservoir } from '../components/DiskReservoir'
import { useNetworkPump } from '../components/NetworkPump'
import { fetchCpuTemperatureTelemetry } from './thermometer-settings'
import { useAuth } from './useAuth'
import { useServices } from './useServices'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const privateSession = { authEnabled: true, readOnly: false, authenticated: true, canEdit: true, user: 'tester', loginUrl: '/sign-in' }
const service = { id: 'private', name: 'Private service', url: 'https://private.example.test', fishId: 'yellow-tang', isExample: false }
const config = { config: { version: 1, mode: 'reef', services: [service] }, revision: 'one' }
const network = {
  sources: [{ id: 'test', label: 'Private interface' }],
  reading: {
    status: 'fresh', sourceId: 'test', label: 'Private interface', unit: 'B/s',
    ingressBytesPerSecond: 42, egressBytesPerSecond: 21, ageMs: 0, observedAt: '2026-12-26T12:00:00Z',
  },
}
let root: Root
let auth: ReturnType<typeof useAuth>
let saved: ReturnType<typeof useServices>
let pump: ReturnType<typeof useNetworkPump>
let request: ReturnType<typeof vi.fn<typeof fetch>>

function Aquarium() {
  auth = useAuth()
  const enabled = auth.authLoaded && auth.authStatus.canEdit
  saved = useServices(enabled)
  pump = useNetworkPump({ enabled })
  useDiskReservoir({ enabled })
  return null
}

beforeEach(() => {
  vi.useFakeTimers()
  root = createRoot(document.createElement('div'))
  request = vi.fn<typeof fetch>(async url => {
    if (url === '/api/auth/session') return Response.json(privateSession)
    if (url === '/api/config') return Response.json(config)
    if (String(url).startsWith('/api/telemetry/network-traffic')) return Response.json(network)
    return new Response(null, { status: 503 })
  })
  vi.stubGlobal('fetch', request)
})

afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

async function mount() {
  await act(async () => { root.render(<Aquarium />) })
}

it.each([
  { canEdit: 'false' }, { authenticated: 'true' }, { authEnabled: 0 }, { readOnly: null },
  { authenticated: false }, { readOnly: true },
])('never requests private data for invalid or inconsistent permissions %j', async patch => {
  request.mockResolvedValueOnce(Response.json({ ...privateSession, ...patch }))
  await mount()
  expect(auth.authLoaded).toBe(true)
  expect(auth.authStatus.canEdit).toBe(false)
  expect(auth.authStatus.user).toBeUndefined()
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/auth/session'])
})

it('waits for verified access and supports the local aquarium without proxy auth', async () => {
  let grant!: (response: Response) => void
  request.mockImplementationOnce(() => new Promise(resolve => { grant = resolve }))
  await mount()
  expect(auth.authLoaded).toBe(false)
  expect(request).toHaveBeenCalledTimes(1)
  await act(async () => grant(Response.json({ authEnabled: false, authenticated: false, canEdit: true, readOnly: false })))
  expect(saved.services).toEqual([service])
  expect(pump.reading).toEqual(network.reading)
})

it.each([
  ['network', 401], ['disk', 403], ['thermometer', 401], ['save', 403],
] as const)('discards the private view when %s returns %i', async (source, code) => {
  await mount()
  expect(saved.services).toEqual([service])
  expect(pump.reading).toEqual(network.reading)
  const deny = () => new Response(null, { status: code })
  await act(async () => {
    if (source === 'save') {
      request.mockResolvedValueOnce(deny())
      await expect(saved.updateService(service.id, { name: 'Update' })).rejects.toThrow()
    } else if (source === 'thermometer') {
      await fetchCpuTemperatureTelemetry('cpu', async () => deny())
    } else {
      request.mockImplementation(async url => String(url).includes('/' + source + '-') ? deny() : Response.json(network))
      await vi.advanceTimersByTimeAsync(source === 'disk' ? 30000 : 5000)
    }
  })
  expect(auth.authStatus.canEdit).toBe(false)
  expect(auth.authStatus.user).toBeUndefined()
  if (code === 401) expect(auth.authStatus.loginUrl).toBe('/sign-in')
  else expect(auth.authStatus.readOnly).toBe(true)
  expect(saved.services).not.toContainEqual(service)
  expect(pump.sources).toEqual([])
  expect(pump.reading).toBeUndefined()
  request.mockClear()
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(60000)
  })
  expect(request).not.toHaveBeenCalled()
})

it('ignores earlier successful session and configuration responses after a denial', async () => {
  await mount()
  let acceptSession!: (response: Response) => void
  let acceptConfig!: (response: Response) => void
  request.mockImplementationOnce(() => new Promise(resolve => { acceptSession = resolve }))
    .mockImplementationOnce(() => new Promise(resolve => { acceptConfig = resolve }))
  const pending = Promise.all([auth.refreshAuth(), saved.retryLoad()])
  await act(async () => {
    await fetchCpuTemperatureTelemetry('cpu', async () => new Response(null, { status: 401 }))
  })
  await act(async () => {
    acceptSession(Response.json(privateSession))
    acceptConfig(Response.json(config))
    await pending
  })
  expect(auth.authStatus.canEdit).toBe(false)
  expect(saved.services).not.toContainEqual(service)
  expect(pump.reading).toBeUndefined()
})

it('rechecks access on return to the tab and keeps temporary failures distinct from denial', async () => {
  await mount()
  request.mockImplementation(async () => new Response(null, { status: 503 }))
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(auth.authStatus.canEdit).toBe(true)
  expect(pump.reading?.status).toBe('stale')
  expect(saved.services).toEqual([service])
  request.mockImplementation(async () => Response.json({ ...privateSession, authenticated: false, canEdit: false }))
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(auth.authStatus.canEdit).toBe(false)
  expect(saved.services).not.toContainEqual(service)
  expect(pump.reading).toBeUndefined()
})

it('loads a fresh configuration and restores device preferences on a new authorized session', async () => {
  localStorage.setItem('aquarium.network-pump-source', 'test')
  await mount()
  expect(saved.services).toEqual([service])
  request.mockResolvedValueOnce(new Response(null, { status: 401 }))
  await act(async () => { await expect(saved.retryLoad()).rejects.toThrow() })
  expect(saved.services).not.toContainEqual(service)
  expect(auth.authStatus.canEdit).toBe(false)
  const updated = { ...service, name: 'New session' }
  request.mockResolvedValueOnce(Response.json(privateSession))
    .mockResolvedValueOnce(Response.json({ ...config, config: { ...config.config, services: [updated] } }))
  await act(async () => { await auth.refreshAuth() })
  expect(saved.services).toEqual([updated])
  expect(pump.selection).toBe('test')
  expect(pump.reading).toEqual(network.reading)
})
