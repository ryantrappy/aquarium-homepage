/** Clean live-canvas snapshot capture and timestamped PNG download helpers (AQ-180). */

export type SnapshotCanvas = Pick<HTMLCanvasElement, 'width' | 'height' | 'toBlob'>

export type SnapshotExportResult =
  | { ok: true; filename: string; bytes: number }
  | { ok: false; reason: 'unavailable' | 'empty' | 'error' }

/**
 * Formats a filesystem-safe timestamped image filename using local wall-clock time,
 * e.g. `aquarium-reef-2026-12-26-120000.png`.
 */
export function formatSnapshotFilename(date: Date = new Date(), extension: 'png' | 'jpg' = 'png'): string {
  const safeDate = Number.isFinite(date.getTime()) ? date : new Date(0)
  const pad = (value: number) => String(value).padStart(2, '0')
  const yyyy = safeDate.getFullYear()
  const mm = pad(safeDate.getMonth() + 1)
  const dd = pad(safeDate.getDate())
  const hh = pad(safeDate.getHours())
  const min = pad(safeDate.getMinutes())
  const sec = pad(safeDate.getSeconds())
  return `aquarium-reef-${yyyy}-${mm}-${dd}-${hh}${min}${sec}.${extension}`
}

/**
 * Captures a PNG (or configured MIME type) blob directly from a live WebGPU/WebGL canvas
 * using standard cross-browser `canvas.toBlob`. Runs `beforeCapture` synchronously right
 * before `toBlob` so non-preserved WebGL buffers and WebGPU swapchain textures are populated.
 */
export function captureCanvasBlob(
  canvas: SnapshotCanvas | null | undefined,
  options?: {
    mimeType?: string
    quality?: number
    beforeCapture?: () => boolean | void
  },
): Promise<Blob | null> {
  if (
    !canvas
    || !Number.isFinite(canvas.width)
    || !Number.isFinite(canvas.height)
    || canvas.width <= 0
    || canvas.height <= 0
  ) {
    return Promise.resolve(null)
  }
  if (typeof canvas.toBlob !== 'function') {
    return Promise.resolve(null)
  }
  try {
    const ready = options?.beforeCapture?.()
    if (ready === false) return Promise.resolve(null)
  } catch {
    return Promise.resolve(null)
  }
  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          resolve(blob && blob.size > 0 ? blob : null)
        },
        options?.mimeType ?? 'image/png',
        options?.quality,
      )
    } catch {
      resolve(null)
    }
  })
}

/** Triggers a browser file download for a snapshot Blob and revokes the object URL cleanly. */
export function downloadSnapshotBlob(
  blob: Blob,
  filename: string,
  options?: {
    doc?: Document
    urlApi?: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>
    revokeDelayMs?: number
  },
): boolean {
  if (!blob || blob.size <= 0) return false
  const doc = options?.doc ?? (typeof document !== 'undefined' ? document : undefined)
  const urlApi = options?.urlApi ?? (typeof URL !== 'undefined' ? URL : undefined)
  if (!doc || !urlApi || typeof urlApi.createObjectURL !== 'function') return false

  let objectUrl: string | undefined
  try {
    objectUrl = urlApi.createObjectURL(blob)
    const anchor = doc.createElement('a')
    anchor.href = objectUrl
    anchor.download = filename
    anchor.rel = 'noopener'
    anchor.style.display = 'none'
    doc.body?.append(anchor)
    anchor.click()
    anchor.remove()
    const revoke = () => {
      try {
        if (objectUrl) urlApi.revokeObjectURL?.(objectUrl)
      } catch {
        // Ignore cleanup errors on already-revoked URLs.
      }
    }
    const delay = options?.revokeDelayMs ?? 1000
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(revoke, delay)
    } else {
      setTimeout(revoke, delay)
    }
    return true
  } catch {
    if (objectUrl) {
      try {
        urlApi.revokeObjectURL?.(objectUrl)
      } catch {
        // Ignore cleanup errors.
      }
    }
    return false
  }
}

/** Captures a live aquarium frame via the scene controller and downloads a timestamped PNG. */
export async function exportAquariumSnapshot(
  capture: (() => Promise<Blob | null>) | null | undefined,
  options?: {
    now?: Date
    doc?: Document
    urlApi?: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>
    revokeDelayMs?: number
  },
): Promise<SnapshotExportResult> {
  if (!capture) {
    return { ok: false, reason: 'unavailable' }
  }
  let blob: Blob | null
  try {
    blob = await capture()
  } catch {
    return { ok: false, reason: 'error' }
  }
  if (!blob || blob.size <= 0) {
    return { ok: false, reason: 'empty' }
  }
  const filename = formatSnapshotFilename(options?.now ?? new Date())
  const downloaded = downloadSnapshotBlob(blob, filename, {
    doc: options?.doc,
    urlApi: options?.urlApi,
    revokeDelayMs: options?.revokeDelayMs,
  })
  if (!downloaded) {
    return { ok: false, reason: 'error' }
  }
  return { ok: true, filename, bytes: blob.size }
}

/** Polite screen-reader and inline status copy for snapshot capture results. */
export function formatSnapshotResultMessage(result: SnapshotExportResult): string {
  if (result.ok) {
    return `Aquarium photo saved as ${result.filename}.`
  }
  if (result.reason === 'unavailable') {
    return 'Aquarium photo is unavailable until the live reef scene is ready.'
  }
  return 'Could not capture an aquarium photo right now.'
}
