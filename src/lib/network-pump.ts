import { z } from 'zod'

export const NETWORK_PUMP_STORAGE_KEY = 'aquarium.network-pump-source'
export const NETWORK_PUMP_AUTO = ':auto'
export const NETWORK_PUMP_HIDDEN = ':hidden'

const networkSourceSchema = z.object({
  id: z.string(),
  label: z.string(),
})

const freshReadingSchema = z.object({
  status: z.literal('fresh'),
  sourceId: z.string(),
  label: z.string(),
  ingressBytesPerSecond: z.number().finite().nonnegative(),
  egressBytesPerSecond: z.number().finite().nonnegative(),
  unit: z.literal('B/s'),
  observedAt: z.iso.datetime(),
  ageMs: z.number().finite().nonnegative(),
})

const staleReadingSchema = z.object({
  status: z.literal('stale'),
  sourceId: z.string(),
  label: z.string(),
  ingressBytesPerSecond: z.number().finite().nonnegative(),
  egressBytesPerSecond: z.number().finite().nonnegative(),
  unit: z.literal('B/s'),
  observedAt: z.iso.datetime(),
  ageMs: z.number().finite().nonnegative().nullable(),
  message: z.string(),
})

const unavailableReadingSchema = z.object({
  status: z.literal('unavailable'),
  sourceId: z.string(),
  label: z.string().optional(),
  unit: z.literal('B/s'),
  message: z.string(),
})

export const networkTelemetrySchema = z.object({
  sources: z.array(networkSourceSchema),
  reading: z.union([freshReadingSchema, staleReadingSchema, unavailableReadingSchema]),
})

export type NetworkPumpTelemetry = z.infer<typeof networkTelemetrySchema>
export type NetworkPumpSource = NetworkPumpTelemetry['sources'][number]
export type NetworkPumpReading = NetworkPumpTelemetry['reading']

export type NetworkPumpFlowDynamics = Readonly<{
  /** True only when telemetry is fresh, motion is unpaused, and measured traffic is > 0 B/s. */
  active: boolean
  /** True when fresh, unpaused, and measured ingress rate > 0 B/s. */
  ingressActive: boolean
  /** True when fresh, unpaused, and measured egress rate > 0 B/s. */
  egressActive: boolean
  /** Normalized 0..1 intensity for combined impeller spin. */
  totalIntensity: number
  /** Normalized 0..1 intensity for ingress intake flow. */
  ingressIntensity: number
  /** Normalized 0..1 intensity for egress discharge flow. */
  egressIntensity: number
  /** Impeller full-rotation duration in seconds (0 when stopped). */
  impellerDurationSec: number
  /** Ingress stream animation cycle duration in seconds (0 when stopped). */
  ingressDurationSec: number
  /** Egress stream animation cycle duration in seconds (0 when stopped). */
  egressDurationSec: number
}>

const RATE_UNITS = ['B/s', 'KB/s', 'MB/s', 'GB/s', 'TB/s'] as const

/**
 * Format a nonnegative byte-per-second measurement into a compact, readable
 * network throughput string with SI decimal units (B/s, KB/s, MB/s, GB/s, TB/s).
 */
export function formatTrafficRate(bytesPerSecond: number): string {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return '0 B/s'

  if (bytesPerSecond < 1) return '<1 B/s'

  let unitIndex = 0
  let value = bytesPerSecond
  while (unitIndex < RATE_UNITS.length - 1 && value >= 1000) {
    value /= 1000
    unitIndex += 1
  }

  if (unitIndex === 0) {
    const rounded = Math.round(value)
    if (rounded >= 1000) return '1 KB/s'
    return `${rounded} ${RATE_UNITS[0]}`
  }

  if (value >= 100) {
    const rounded = Math.round(value)
    if (rounded >= 1000 && unitIndex < RATE_UNITS.length - 1) {
      return `1 ${RATE_UNITS[unitIndex + 1]}`
    }
    return `${rounded} ${RATE_UNITS[unitIndex]}`
  }

  const rounded = Math.round((value + Number.EPSILON) * 10) / 10
  if (rounded >= 1000 && unitIndex < RATE_UNITS.length - 1) {
    return `1 ${RATE_UNITS[unitIndex + 1]}`
  }
  return `${rounded} ${RATE_UNITS[unitIndex]}`
}

/**
 * Logarithmic mapping from real bytes/second (0 up to ~125 MB/s 1 Gbps line rate)
 * into a smooth visual flow intensity in [0, 1]. Returns 0 when traffic is 0 B/s.
 */
export function normalizeRateIntensity(bytesPerSecond: number): number {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return 0
  const scaled = Math.log10(1 + bytesPerSecond / 128) / 6
  return Number(Math.min(1, Math.max(0.12, scaled)).toFixed(3))
}

const STOPPED_DYNAMICS: NetworkPumpFlowDynamics = {
  active: false,
  ingressActive: false,
  egressActive: false,
  totalIntensity: 0,
  ingressIntensity: 0,
  egressIntensity: 0,
  impellerDurationSec: 0,
  ingressDurationSec: 0,
  egressDurationSec: 0,
}

/**
 * Derive deterministic impeller spin and independent ingress/egress water-flow
 * parameters from an actual telemetry reading and the global pause flag.
 *
 * Guarantees:
 * - Paused, stale, unavailable, and 0 B/s states produce zero motion so no
 *   simulated or fabricated traffic flow is ever animated.
 * - Ingress and egress flow channels activate and pace independently from
 *   their respective measured byte rates.
 */
export function computePumpFlowDynamics(
  reading: NetworkPumpReading | undefined,
  paused: boolean,
): NetworkPumpFlowDynamics {
  if (paused || !reading || reading.status !== 'fresh') return STOPPED_DYNAMICS

  const ingress = Number.isFinite(reading.ingressBytesPerSecond) ? Math.max(0, reading.ingressBytesPerSecond) : 0
  const egress = Number.isFinite(reading.egressBytesPerSecond) ? Math.max(0, reading.egressBytesPerSecond) : 0
  const total = ingress + egress
  if (total <= 0) return STOPPED_DYNAMICS

  const ingressIntensity = normalizeRateIntensity(ingress)
  const egressIntensity = normalizeRateIntensity(egress)
  const totalIntensity = normalizeRateIntensity(total)

  const ingressActive = ingress > 0
  const egressActive = egress > 0

  return {
    active: true,
    ingressActive,
    egressActive,
    totalIntensity,
    ingressIntensity,
    egressIntensity,
    impellerDurationSec: Number((4.6 - totalIntensity * 3.85).toFixed(2)),
    ingressDurationSec: ingressActive ? Number((3.4 - ingressIntensity * 2.55).toFixed(2)) : 0,
    egressDurationSec: egressActive ? Number((3.4 - egressIntensity * 2.55).toFixed(2)) : 0,
  }
}

export function isWarmingUpReading(reading: NetworkPumpReading | undefined): boolean {
  return Boolean(
    reading &&
    reading.status === 'unavailable' &&
    reading.sourceId !== 'unconfigured' &&
    reading.sourceId !== 'unsupported' &&
    /second counter sample/i.test(reading.message),
  )
}

export type NetworkPumpInput = {
  enabled?: boolean
  selection: string
  sources: NetworkPumpSource[]
  reading?: NetworkPumpReading
}

export function networkPumpDisplay(pump: NetworkPumpInput, paused: boolean) {
  const { enabled = true, selection, sources, reading } = pump
  if (!enabled || selection === NETWORK_PUMP_HIDDEN || (!sources.length && selection === NETWORK_PUMP_AUTO)) {
    return undefined
  }

  const warmingUp = isWarmingUpReading(reading)
  const status = reading?.status ?? 'unavailable'
  const dynamics = computePumpFlowDynamics(reading, paused)

  const label =
    reading?.label ??
    (selection === NETWORK_PUMP_AUTO
      ? sources[0]?.label ?? 'Network pump'
      : sources.find((source) => source.id === selection)?.label ?? selection)

  const statusBadge =
    status === 'stale'
      ? 'Stale'
      : status === 'unavailable'
        ? warmingUp
          ? 'Sampling'
          : 'Unavailable'
        : paused
          ? 'Paused'
          : undefined

  return { label, reading, status, statusBadge, warmingUp, dynamics }
}

export type NetworkPumpDisplay = NonNullable<ReturnType<typeof networkPumpDisplay>>
