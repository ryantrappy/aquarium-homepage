// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { DiskReservoir, useDiskReservoir } from './DiskReservoir'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function Equipment({ enabled }: { enabled: boolean }) {
  const reservoir = useDiskReservoir({ enabled })
  return <DiskReservoir reservoir={reservoir} />
}

function diskResponse() {
  return Response.json({
    sources: [{ id: 'media', label: 'Media volume' }],
    reading: {
      scopeId: 'media', status: 'fresh', totalBytes: '1000', availableBytes: '250',
      availablePercent: 25, observedAt: '2026-12-26T12:00:00.000Z',
    },
  })
}

it('waits for access, clears prior disk data and cancels polling when access ends', async () => {
  vi.useFakeTimers()
  localStorage.setItem('aquarium.disk-reservoir-scope', 'media')
  const fetchDisk = vi.fn<typeof fetch>().mockResolvedValueOnce(diskResponse())
    .mockImplementation(() => new Promise(() => {}))
  vi.stubGlobal('fetch', fetchDisk)
  const host = document.createElement('div')
  const root = createRoot(host)
  const render = (enabled: boolean) => act(async () => { root.render(<Equipment enabled={enabled} />) })
  try {
    await render(false)
    expect(fetchDisk).not.toHaveBeenCalled()
    expect(host.textContent).toBe('')
    await render(true)
    expect(fetchDisk.mock.calls[0][0]).toBe('/api/telemetry/disk-capacity?scope=media')
    expect(host.textContent).toContain('Media volume')
    expect(host.textContent).toContain('25% free')
    await act(() => vi.advanceTimersByTimeAsync(30000))
    const signal = fetchDisk.mock.calls[1][1]?.signal
    expect(signal?.aborted).toBe(false)
    await render(false)
    expect(signal?.aborted).toBe(true)
    expect(host.textContent).toBe('')
    document.dispatchEvent(new Event('visibilitychange'))
    await act(() => vi.advanceTimersByTimeAsync(60000))
    expect(fetchDisk).toHaveBeenCalledTimes(2)
    await render(true)
    expect(host.textContent).not.toContain('Media volume')
    expect(host.textContent).not.toContain('25% free')
    expect(fetchDisk).toHaveBeenCalledTimes(3)
  } finally {
    act(() => root.unmount())
  }
})

it.each([401, 403])('discards stale values and stops polling on HTTP %i', async status => {
  vi.useFakeTimers()
  localStorage.setItem('aquarium.disk-reservoir-scope', 'media')
  const fetchDisk = vi.fn<typeof fetch>().mockResolvedValueOnce(diskResponse())
    .mockResolvedValueOnce(new Response(null, { status }))
  vi.stubGlobal('fetch', fetchDisk)
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    await act(async () => { root.render(<Equipment enabled />) })
    expect(host.textContent).toContain('25% free')
    await act(() => vi.advanceTimersByTimeAsync(30000))
    expect(host.textContent).toBe('')
    await act(() => vi.advanceTimersByTimeAsync(60000))
    expect(fetchDisk).toHaveBeenCalledTimes(2)
    expect(localStorage.getItem('aquarium.disk-reservoir-scope')).toBe('media')
  } finally {
    act(() => root.unmount())
  }
})
