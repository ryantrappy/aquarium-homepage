// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  captureCanvasBlob,
  downloadSnapshotBlob,
  exportAquariumSnapshot,
  formatSnapshotFilename,
  formatSnapshotResultMessage,
  type SnapshotCanvas,
} from './aquarium-snapshot'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('aquarium snapshot capture & export helpers (AQ-180)', () => {
  it('formats zero-padded local timestamped PNG filenames safely', () => {
    const sampleDate = new Date(2026, 11, 26, 9, 5, 4)
    expect(formatSnapshotFilename(sampleDate)).toBe('aquarium-reef-2026-12-26-090504.png')
    expect(formatSnapshotFilename(new Date(2026, 0, 2, 12, 0, 0), 'jpg')).toBe('aquarium-reef-2026-01-02-120000.jpg')
    expect(formatSnapshotFilename(new Date(Number.NaN))).toMatch(/^aquarium-reef-\d{4}-\d{2}-\d{2}-\d{6}\.png$/)
  })

  it('runs beforeCapture synchronously immediately before canvas.toBlob and returns a valid PNG blob', async () => {
    const order: string[] = []
    const pngBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })
    const canvas: SnapshotCanvas = {
      width: 1440,
      height: 900,
      toBlob(callback, type) {
        order.push(`toBlob:${type}`)
        callback(pngBlob)
      },
    }

    const result = await captureCanvasBlob(canvas, {
      beforeCapture: () => {
        order.push('render')
        return true
      },
    })

    expect(order).toEqual(['render', 'toBlob:image/png'])
    expect(result).toBe(pngBlob)
  })

  it('returns null gracefully for missing, zero-sized, failed-render, blank, or throwing canvases', async () => {
    expect(await captureCanvasBlob(null)).toBeNull()
    expect(await captureCanvasBlob({ width: 0, height: 900, toBlob: vi.fn() })).toBeNull()
    expect(await captureCanvasBlob({ width: 1440, height: 0, toBlob: vi.fn() })).toBeNull()
    expect(await captureCanvasBlob({ width: 1440, height: 900, toBlob: undefined as unknown as HTMLCanvasElement['toBlob'] })).toBeNull()

    const uncalledToBlob = vi.fn()
    expect(
      await captureCanvasBlob(
        { width: 1440, height: 900, toBlob: uncalledToBlob },
        { beforeCapture: () => false },
      ),
    ).toBeNull()
    expect(uncalledToBlob).not.toHaveBeenCalled()

    expect(
      await captureCanvasBlob(
        { width: 1440, height: 900, toBlob: uncalledToBlob },
        { beforeCapture: () => { throw new Error('device lost') } },
      ),
    ).toBeNull()

    expect(
      await captureCanvasBlob({
        width: 1440,
        height: 900,
        toBlob(cb) { cb(null) },
      }),
    ).toBeNull()

    expect(
      await captureCanvasBlob({
        width: 1440,
        height: 900,
        toBlob(cb) { cb(new Blob([], { type: 'image/png' })) },
      }),
    ).toBeNull()

    expect(
      await captureCanvasBlob({
        width: 1440,
        height: 900,
        toBlob() { throw new DOMException('Tainted canvas', 'SecurityError') },
      }),
    ).toBeNull()
  })

  it('downloads a snapshot blob via an ephemeral anchor and revokes the object URL', () => {
    vi.useFakeTimers()
    const blob = new Blob(['png-bytes'], { type: 'image/png' })
    const createObjectURL = vi.fn(() => 'blob:https://reef.test/photo-1')
    const revokeObjectURL = vi.fn()
    const clicks: Array<{ href: string; download: string; connected: boolean }> = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push({ href: this.href, download: this.download, connected: this.isConnected })
    })

    const ok = downloadSnapshotBlob(blob, 'aquarium-reef-2026-12-26-120000.png', {
      urlApi: { createObjectURL, revokeObjectURL },
      revokeDelayMs: 500,
    })

    expect(ok).toBe(true)
    expect(createObjectURL).toHaveBeenCalledExactlyOnceWith(blob)
    expect(clicks).toEqual([{
      href: 'blob:https://reef.test/photo-1',
      download: 'aquarium-reef-2026-12-26-120000.png',
      connected: true,
    }])
    expect(document.body.querySelector('a')).toBeNull()
    expect(revokeObjectURL).not.toHaveBeenCalled()

    vi.advanceTimersByTime(500)
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:https://reef.test/photo-1')
  })

  it('handles unavailable, empty, rejected, and download-failure cases cleanly in exportAquariumSnapshot', async () => {
    expect(await exportAquariumSnapshot(null)).toEqual({ ok: false, reason: 'unavailable' })
    expect(await exportAquariumSnapshot(async () => null)).toEqual({ ok: false, reason: 'empty' })
    expect(await exportAquariumSnapshot(async () => new Blob([]))).toEqual({ ok: false, reason: 'empty' })
    expect(await exportAquariumSnapshot(async () => { throw new Error('boom') })).toEqual({ ok: false, reason: 'error' })

    const blob = new Blob(['png-data'], { type: 'image/png' })
    const createObjectURL = vi.fn(() => 'blob:https://reef.test/photo-2')
    const revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const success = await exportAquariumSnapshot(async () => blob, {
      now: new Date(2026, 11, 26, 12, 0, 0),
      urlApi: { createObjectURL, revokeObjectURL },
    })
    expect(success).toEqual({
      ok: true,
      filename: 'aquarium-reef-2026-12-26-120000.png',
      bytes: blob.size,
    })
    expect(formatSnapshotResultMessage(success)).toBe(
      'Aquarium photo saved as aquarium-reef-2026-12-26-120000.png.',
    )

    const failedDownload = await exportAquariumSnapshot(async () => blob, {
      urlApi: {
        createObjectURL: () => { throw new Error('quota') },
        revokeObjectURL,
      },
    })
    expect(failedDownload).toEqual({ ok: false, reason: 'error' })
    expect(formatSnapshotResultMessage(failedDownload)).toContain('Could not capture')
    expect(formatSnapshotResultMessage({ ok: false, reason: 'unavailable' })).toContain('unavailable')
  })
})
