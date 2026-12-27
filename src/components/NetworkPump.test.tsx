// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  NETWORK_PUMP_AUTO,
  NETWORK_PUMP_HIDDEN,
  NETWORK_PUMP_STORAGE_KEY,
} from '../lib/network-pump'
import {
  NetworkPump,
  NetworkPumpSettings,
  useNetworkPump,
  type NetworkPumpState,
} from './NetworkPump'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(() => {
  if (root) act(() => root!.unmount())
  container?.remove()
  root = undefined
  container = undefined
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function mount(element: React.ReactNode) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root!.render(element)
  })
  return container
}

describe('NetworkPump visual indicator (AQ-17)', () => {
  const sources = [
    { id: 'enp4s0', label: 'enp4s0 (LAN)' },
    { id: 'wg0', label: 'WireGuard' },
  ]

  it('hides cleanly when unconfigured on Auto or explicitly Hidden', () => {
    const unconfigured: NetworkPumpState = {
      selection: NETWORK_PUMP_AUTO,
      sources: [],
      reading: {
        status: 'unavailable',
        sourceId: 'unconfigured',
        unit: 'B/s',
        message: 'No network traffic source is configured.',
      },
      select: vi.fn(),
    }
    expect(mount(<NetworkPump pump={unconfigured} paused={false} />).innerHTML).toBe('')

    const hidden: NetworkPumpState = {
      selection: NETWORK_PUMP_HIDDEN,
      sources,
      reading: undefined,
      select: vi.fn(),
    }
    act(() => {
      root!.render(<NetworkPump pump={hidden} paused={false} />)
    })
    expect(container!.innerHTML).toBe('')
  })

  it('displays actual readable ingress and egress rates with units and honors global pause', () => {
    const freshPump: NetworkPumpState = {
      selection: 'enp4s0',
      sources,
      reading: {
        status: 'fresh',
        sourceId: 'enp4s0',
        label: 'enp4s0 (LAN)',
        ingressBytesPerSecond: 1_450_000,
        egressBytesPerSecond: 320_000,
        unit: 'B/s',
        observedAt: '2026-12-22T15:00:00.000Z',
        ageMs: 0,
      },
      select: vi.fn(),
    }

    const host = mount(<NetworkPump pump={freshPump} paused={false} />)
    const pumpEl = host.querySelector('.network-pump') as HTMLElement
    expect(pumpEl).not.toBeNull()
    expect(pumpEl.dataset.status).toBe('fresh')
    expect(pumpEl.dataset.paused).toBe('false')
    expect(pumpEl.dataset.active).toBe('true')
    expect(pumpEl.dataset.ingressActive).toBe('true')
    expect(pumpEl.dataset.egressActive).toBe('true')
    expect(pumpEl.textContent).toContain('enp4s0 (LAN)')
    expect(pumpEl.textContent).toContain('IN')
    expect(pumpEl.textContent).toContain('1.5 MB/s')
    expect(pumpEl.textContent).toContain('OUT')
    expect(pumpEl.textContent).toContain('320 KB/s')

    act(() => root!.render(<NetworkPump pump={freshPump} paused={false} inScene />))
    expect(host.querySelector('.network-pump, svg')).toBeNull()
    expect(host.querySelector('aside.sr-only')).toBe(pumpEl)
    expect(pumpEl.textContent).toContain('1.5 MB/s')
    expect(pumpEl.textContent).toContain('320 KB/s')

    // Pausing freezes both impeller and directional flow immediately while keeping readings readable.
    act(() => {
      root!.render(<NetworkPump pump={freshPump} paused={true} />)
    })
    expect(pumpEl.dataset.paused).toBe('true')
    expect(pumpEl.dataset.active).toBe('false')
    expect(pumpEl.dataset.ingressActive).toBe('false')
    expect(pumpEl.dataset.egressActive).toBe('false')
    expect(pumpEl.textContent).toContain('Paused')
    expect(pumpEl.textContent).toContain('1.5 MB/s')
  })

  it('identifies stale and unavailable telemetry clearly without fabricating traffic or animation', () => {
    const stalePump: NetworkPumpState = {
      selection: 'enp4s0',
      sources,
      reading: {
        status: 'stale',
        sourceId: 'enp4s0',
        label: 'enp4s0 (LAN)',
        ingressBytesPerSecond: 400_000,
        egressBytesPerSecond: 50_000,
        unit: 'B/s',
        observedAt: '2026-12-22T14:55:00.000Z',
        ageMs: 120_000,
        message: 'The selected network traffic source could not be read.',
      },
      select: vi.fn(),
    }

    const host = mount(<NetworkPump pump={stalePump} paused={false} />)
    const pumpEl = host.querySelector('.network-pump') as HTMLElement
    expect(pumpEl.dataset.status).toBe('stale')
    expect(pumpEl.dataset.active).toBe('false')
    expect(pumpEl.textContent).toContain('Stale')
    expect(pumpEl.textContent).toContain('400 KB/s')

    const unavailablePump: NetworkPumpState = {
      selection: 'missing0',
      sources,
      reading: {
        status: 'unavailable',
        sourceId: 'unsupported',
        unit: 'B/s',
        message: 'The selected network traffic source is unavailable.',
      },
      select: vi.fn(),
    }
    act(() => {
      root!.render(<NetworkPump pump={unavailablePump} paused={false} />)
    })
    expect(pumpEl.dataset.status).toBe('unavailable')
    expect(pumpEl.dataset.active).toBe('false')
    expect(pumpEl.textContent).toContain('Unavailable')
    expect(pumpEl.textContent).toContain('No live traffic sample')
    expect(pumpEl.textContent).not.toContain('B/s')
  })

  it('stops showing live traffic if a refresh stalls beyond the request timeout, then recovers', async () => {
    vi.useFakeTimers()
    const fresh = () => Response.json({
      sources,
      reading: {
        status: 'fresh', sourceId: 'enp4s0', label: 'LAN',
        ingressBytesPerSecond: 2800, egressBytesPerSecond: 0,
        unit: 'B/s', observedAt: new Date().toISOString(), ageMs: 0,
      },
    })
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(fresh())
      .mockImplementation((_url: string, { signal }: RequestInit) =>
        new Promise<Response>((_, reject) => {
          signal!.addEventListener('abort', () => reject(signal!.reason), { once: true })
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    function Harness() {
      return <NetworkPump pump={useNetworkPump()} paused={false} />
    }
    const host = mount(<Harness />)
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    const indicator = host.querySelector<HTMLElement>('.network-pump')!
    expect(indicator.dataset.active).toBe('true')
    await act(async () => { await vi.advanceTimersByTimeAsync(15_001) })
    expect(indicator.dataset.status).toBe('stale')
    expect(indicator.dataset.active).toBe('false')
    expect(indicator.textContent).toContain('2.8 KB/s')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    fetchMock.mockResolvedValueOnce(fresh())
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(indicator.dataset.active).toBe('true')
  })

  it('renders an accessible Settings interface selector and persists user choices', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      const isWg = url.includes('sourceId=wg0')
      const isAutoId = url.includes('sourceId=auto')
      return new Response(
        JSON.stringify({
          sources: [...sources, { id: 'auto', label: 'Auto NIC' }],
          reading: {
            status: 'fresh',
            sourceId: isWg ? 'wg0' : isAutoId ? 'auto' : 'enp4s0',
            label: isWg ? 'WireGuard' : isAutoId ? 'Auto NIC' : 'enp4s0 (LAN)',
            ingressBytesPerSecond: isWg ? 12_000 : 2_500_000,
            egressBytesPerSecond: isWg ? 8_000 : 600_000,
            unit: 'B/s',
            observedAt: '2026-12-22T15:00:00.000Z',
            ageMs: 0,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    function Harness() {
      const pump = useNetworkPump({ pollIntervalMs: 60_000 })
      return (
        <>
          <NetworkPump pump={pump} paused={false} />
          <NetworkPumpSettings pump={pump} />
        </>
      )
    }

    const host = mount(<Harness />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    const select = host.querySelector('#network-pump-source') as HTMLSelectElement
    expect(select).not.toBeNull()
    expect(host.querySelector('label[for="network-pump-source"]')?.textContent).toContain('Network traffic source')
    expect(host.textContent).toContain('2.5 MB/s')

    // Switch interface to WireGuard and verify read-only GET query + localStorage persistence.
    await act(async () => {
      select.value = 'wg0'
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(localStorage.getItem(NETWORK_PUMP_STORAGE_KEY)).toBe('wg0')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/telemetry/network-traffic?sourceId=wg0',
      expect.objectContaining({ cache: 'no-store' }),
    )
    expect(host.textContent).toContain('WireGuard')
    expect(host.textContent).toContain('12 KB/s')
    expect(host.textContent).toContain('8 KB/s')

    // Source IDs may be named "auto" without selecting the first interface.
    await act(async () => {
      select.value = 'auto'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/telemetry/network-traffic?sourceId=auto',
      expect.objectContaining({ cache: 'no-store' }),
    )
    expect(host.querySelector('.network-pump-label')?.textContent).toBe('Auto NIC')
  })

  it('skips polling and renders nothing when disabled for unauthenticated visitors', async () => {
    localStorage.setItem(NETWORK_PUMP_STORAGE_KEY, 'enp4s0')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    function Harness() {
      const pump = useNetworkPump({ enabled: false })
      return <NetworkPump pump={pump} paused={false} />
    }

    const host = mount(<Harness />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(host.querySelector('.network-pump')).toBeNull()
  })
})
