// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import {
  DiskReservoir,
  DiskReservoirSettings,
  useDiskReservoir,
  type DiskReservoirState,
} from './DiskReservoir'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function Equipment({ enabled, inScene = false }: { enabled: boolean; inScene?: boolean }) {
  const reservoir = useDiskReservoir({ enabled })
  return <DiskReservoir reservoir={reservoir} inScene={inScene} />
}

function diskResponse(scopeId = 'media', availablePercent = 25) {
  return Response.json({
    sources: [
      { id: 'media', label: 'Media volume' },
      { id: 'backup', label: 'Backup NAS' },
    ],
    reading: {
      scopeId,
      status: 'fresh',
      totalBytes: '1000',
      availableBytes: String(availablePercent * 10),
      availablePercent,
      observedAt: '2026-12-26T12:00:00.000Z',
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

it('hides the 2D visual chamber when inScene is true while keeping accessible screen-reader text', () => {
  const fresh: DiskReservoirState = {
    enabled: true,
    scope: 'media',
    sources: [{ id: 'media', label: 'Media volume' }],
    reading: {
      scopeId: 'media',
      status: 'fresh',
      totalBytes: String(2n * 1024n ** 4n),
      availableBytes: String(1n * 1024n ** 4n),
      availablePercent: 50,
      observedAt: '2026-12-26T12:00:00.000Z',
    },
    select: vi.fn(),
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    act(() => { root.render(<DiskReservoir reservoir={fresh} inScene={false} />) })
    expect(host.querySelector('section.disk-reservoir')).not.toBeNull()
    expect(host.querySelector('.reservoir-chamber')).not.toBeNull()
    expect(host.textContent).toContain('Media volume')
    expect(host.textContent).toContain('50% free · 1 TiB / 2 TiB')

    act(() => { root.render(<DiskReservoir reservoir={fresh} inScene />) })
    expect(host.querySelector('.disk-reservoir, .reservoir-chamber')).toBeNull()
    const srSection = host.querySelector<HTMLElement>('section.sr-only')
    expect(srSection).not.toBeNull()
    expect(srSection!.getAttribute('aria-label')).toBe('Disk capacity top-off reservoir')
    expect(srSection!.dataset.status).toBe('fresh')
    expect(srSection!.textContent).toContain('Media volume')
    expect(srSection!.textContent).toContain('50% free · 1 TiB / 2 TiB')

    act(() => {
      root.render(<DiskReservoir reservoir={{
        ...fresh,
        reading: { scopeId: 'media', status: 'unavailable', message: 'Offline' },
      }} inScene />)
    })
    expect(srSection!.dataset.status).toBe('unavailable')
    expect(srSection!.textContent).toContain('Unavailable')
    expect(srSection!.textContent).not.toContain('% free')
  } finally {
    act(() => root.unmount())
  }
})

it('supports switching between All configured disks, a single disk, and Hidden in Settings', async () => {
  const fetchDisk = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = String(input)
    if (url.includes('scope=backup')) return diskResponse('backup', 60)
    return diskResponse('all', 42)
  })
  vi.stubGlobal('fetch', fetchDisk)

  function Harness() {
    const reservoir = useDiskReservoir({ enabled: true })
    return (
      <>
        <DiskReservoir reservoir={reservoir} />
        <DiskReservoirSettings reservoir={reservoir} />
      </>
    )
  }

  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    await act(async () => { root.render(<Harness />) })
    await vi.waitFor(() => expect(host.textContent).toContain('42% free'))
    expect(host.textContent).toContain('All configured disks')

    const select = host.querySelector<HTMLSelectElement>('#reservoir-scope')!
    await act(async () => {
      select.value = 'backup'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await vi.waitFor(() => expect(host.textContent).toContain('60% free'))
    expect(localStorage.getItem('aquarium.disk-reservoir-scope')).toBe('backup')
    expect(host.textContent).toContain('Backup NAS')

    await act(async () => {
      select.value = ':hidden'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(localStorage.getItem('aquarium.disk-reservoir-scope')).toBe(':hidden')
    expect(host.querySelector('.disk-reservoir')).toBeNull()
  } finally {
    act(() => root.unmount())
  }
})
