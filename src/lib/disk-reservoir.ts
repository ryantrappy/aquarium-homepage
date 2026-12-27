import { z } from 'zod'

export const DISK_RESERVOIR_STORAGE_KEY = 'aquarium.disk-reservoir-scope'
export const DISK_RESERVOIR_ALL = 'all'
export const DISK_RESERVOIR_HIDDEN = ':hidden'

const common = { scopeId: z.string(), label: z.string().optional() }
const measured = z.object({
  ...common,
  status: z.enum(['fresh', 'stale']),
  totalBytes: z.string().regex(/^[1-9]\d*$/),
  availableBytes: z.string().regex(/^\d+$/),
  availablePercent: z.number().min(0).max(100),
  observedAt: z.iso.datetime(),
  message: z.string().optional(),
})
export const diskTelemetry = z.object({
  sources: z.array(z.object({ id: z.string(), label: z.string() })),
  reading: z.union([measured, z.object({ ...common, status: z.literal('unavailable'), message: z.string() })]),
})
export type ReservoirTelemetry = z.infer<typeof diskTelemetry>
export type DiskReservoirSource = ReservoirTelemetry['sources'][number]
export type DiskReservoirReading = ReservoirTelemetry['reading']

export type DiskReservoirInput = {
  enabled?: boolean
  scope: string
  sources: DiskReservoirSource[]
  reading?: DiskReservoirReading
}

export function formatDiskBytes(bytes: string) {
  const value = BigInt(bytes)
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB']
  let unit = 0
  let scale = 1n
  while (unit < units.length - 1 && value >= scale * 1024n) {
    scale *= 1024n
    unit++
  }
  const tenths = (value * 10n + scale / 2n) / scale
  return `${tenths / 10n}${tenths % 10n ? '.' + String(tenths % 10n) : ''} ${units[unit]}`
}

export function formatAvailablePercent(percent: number): string {
  if (!Number.isFinite(percent)) return '0'
  const clamped = Math.min(100, Math.max(0, percent))
  return clamped > 0 && clamped < 0.1 ? '<0.1' : String(Number(clamped.toFixed(1)))
}

/**
 * Maps a measured disk-capacity reading into a normalized [0, 1] fluid level.
 * Returns `null` when unavailable so the 3D ATO sight chamber stays honestly
 * empty rather than rendering a fabricated water column.
 */
export function computeReservoirFillRatio(reading: DiskReservoirReading | undefined): number | null {
  if (!reading || reading.status === 'unavailable') return null
  if (!Number.isFinite(reading.availablePercent)) return 0
  return Math.min(1, Math.max(0, reading.availablePercent / 100))
}

export function diskReservoirDisplay(reservoir: DiskReservoirInput) {
  const { enabled = true, scope, sources, reading } = reservoir
  if (!enabled || scope === DISK_RESERVOIR_HIDDEN || (!sources.length && scope === DISK_RESERVOIR_ALL)) {
    return undefined
  }
  const measuredReading = reading && reading.status !== 'unavailable' ? reading : undefined
  const status = reading?.status ?? 'unavailable'
  const sourceLabel = sources.find(source => source.id === scope)?.label ?? reading?.label
  const label = scope === DISK_RESERVOIR_ALL ? 'All configured disks' : sourceLabel ?? scope
  const compactLabel = scope === DISK_RESERVOIR_ALL ? 'All disks' : sourceLabel ?? scope
  const fillRatio = computeReservoirFillRatio(reading)
  const percentText = measuredReading ? `${formatAvailablePercent(measuredReading.availablePercent)}% free` : undefined
  const bytesText = measuredReading
    ? `${formatDiskBytes(measuredReading.availableBytes)} / ${formatDiskBytes(measuredReading.totalBytes)}`
    : undefined
  const statusBadge = status === 'stale' ? 'Stale' : status === 'unavailable' ? 'Unavailable' : undefined

  return {
    scope,
    label,
    compactLabel,
    reading,
    measured: measuredReading,
    status,
    statusBadge,
    fillRatio,
    percentText,
    bytesText,
  }
}

export type DiskReservoirDisplay = NonNullable<ReturnType<typeof diskReservoirDisplay>>
