import { describe, expect, it } from 'vitest'
import {
  computePumpFlowDynamics,
  formatTrafficRate,
  isWarmingUpReading,
  networkTelemetrySchema,
  normalizeRateIntensity,
  type NetworkPumpReading,
} from './network-pump'

describe('networkTelemetrySchema', () => {
  it('accepts fresh, stale, and unavailable payloads from the read-only telemetry API', () => {
    const fresh = networkTelemetrySchema.parse({
      sources: [{ id: 'enp4s0', label: 'enp4s0 (LAN)' }],
      reading: {
        status: 'fresh',
        sourceId: 'enp4s0',
        label: 'enp4s0 (LAN)',
        ingressBytesPerSecond: 125_400,
        egressBytesPerSecond: 48_200,
        unit: 'B/s',
        observedAt: '2026-12-22T15:00:00.000Z',
        ageMs: 0,
      },
    })
    expect(fresh.reading.status).toBe('fresh')

    const stale = networkTelemetrySchema.parse({
      sources: [{ id: 'enp4s0', label: 'enp4s0 (LAN)' }],
      reading: {
        status: 'stale',
        sourceId: 'enp4s0',
        label: 'enp4s0 (LAN)',
        ingressBytesPerSecond: 400,
        egressBytesPerSecond: 100,
        unit: 'B/s',
        observedAt: '2026-12-22T14:58:00.000Z',
        ageMs: null,
        message: 'The selected network traffic source could not be read.',
      },
    })
    expect(stale.reading.status).toBe('stale')

    const unavailable = networkTelemetrySchema.parse({
      sources: [],
      reading: {
        status: 'unavailable',
        sourceId: 'unconfigured',
        unit: 'B/s',
        message: 'No network traffic source is configured.',
      },
    })
    expect(unavailable.reading.status).toBe('unavailable')
  })

  it('rejects negative traffic rates', () => {
    expect(() =>
      networkTelemetrySchema.parse({
        sources: [{ id: 'enp4s0', label: 'enp4s0' }],
        reading: {
          status: 'fresh',
          sourceId: 'enp4s0',
          label: 'enp4s0',
          ingressBytesPerSecond: -10,
          egressBytesPerSecond: 100,
          unit: 'B/s',
          observedAt: '2026-12-22T15:00:00.000Z',
          ageMs: 0,
        },
      }),
    ).toThrow()
  })
})

describe('formatTrafficRate', () => {
  it('formats zero, invalid, and nonnegative byte rates across SI units cleanly', () => {
    expect(formatTrafficRate(0)).toBe('0 B/s')
    expect(formatTrafficRate(-42)).toBe('0 B/s')
    expect(formatTrafficRate(Number.NaN)).toBe('0 B/s')
    expect(formatTrafficRate(Number.POSITIVE_INFINITY)).toBe('0 B/s')
    expect(formatTrafficRate(0.2)).toBe('<1 B/s')
    expect(formatTrafficRate(512)).toBe('512 B/s')
    expect(formatTrafficRate(999.7)).toBe('1 KB/s')
    expect(formatTrafficRate(1_450)).toBe('1.5 KB/s')
    expect(formatTrafficRate(24_600)).toBe('24.6 KB/s')
    expect(formatTrafficRate(320_400)).toBe('320 KB/s')
    expect(formatTrafficRate(999_960)).toBe('1 MB/s')
    expect(formatTrafficRate(3_840_000)).toBe('3.8 MB/s')
    expect(formatTrafficRate(1_250_000_000)).toBe('1.3 GB/s')
  })
})

describe('computePumpFlowDynamics', () => {
  const freshBase = (ingress: number, egress: number): NetworkPumpReading => ({
    status: 'fresh',
    sourceId: 'enp4s0',
    label: 'enp4s0 (LAN)',
    ingressBytesPerSecond: ingress,
    egressBytesPerSecond: egress,
    unit: 'B/s',
    observedAt: '2026-12-22T15:00:00.000Z',
    ageMs: 0,
  })

  it('speeds up impeller and independent streams as measured traffic rises', () => {
    const trickle = computePumpFlowDynamics(freshBase(1_000, 1_000), false)
    const heavy = computePumpFlowDynamics(freshBase(40_000_000, 12_000_000), false)

    expect(trickle.active).toBe(true)
    expect(trickle.ingressActive).toBe(true)
    expect(trickle.egressActive).toBe(true)
    expect(heavy.active).toBe(true)

    expect(heavy.totalIntensity).toBeGreaterThan(trickle.totalIntensity)
    expect(heavy.impellerDurationSec).toBeLessThan(trickle.impellerDurationSec)
    expect(heavy.ingressDurationSec).toBeLessThan(trickle.ingressDurationSec)
    expect(heavy.egressDurationSec).toBeLessThan(trickle.egressDurationSec)
    expect(heavy.ingressIntensity).toBeGreaterThan(heavy.egressIntensity)
    expect(normalizeRateIntensity(0)).toBe(0)
  })

  it('activates ingress and egress flow streams independently', () => {
    const ingressOnly = computePumpFlowDynamics(freshBase(250_000, 0), false)
    expect(ingressOnly.active).toBe(true)
    expect(ingressOnly.ingressActive).toBe(true)
    expect(ingressOnly.egressActive).toBe(false)
    expect(ingressOnly.ingressDurationSec).toBeGreaterThan(0)
    expect(ingressOnly.egressDurationSec).toBe(0)

    const egressOnly = computePumpFlowDynamics(freshBase(0, 250_000), false)
    expect(egressOnly.active).toBe(true)
    expect(egressOnly.ingressActive).toBe(false)
    expect(egressOnly.egressActive).toBe(true)
    expect(egressOnly.ingressDurationSec).toBe(0)
    expect(egressOnly.egressDurationSec).toBeGreaterThan(0)
  })

  it('stops all motion when paused, idle (0 B/s), stale, or unavailable without fabricating flow', () => {
    const activeFresh = freshBase(8_500_000, 2_100_000)

    expect(computePumpFlowDynamics(activeFresh, true)).toMatchObject({
      active: false,
      ingressActive: false,
      egressActive: false,
      impellerDurationSec: 0,
      ingressDurationSec: 0,
      egressDurationSec: 0,
    })

    expect(computePumpFlowDynamics(freshBase(0, 0), false).active).toBe(false)

    const stale: NetworkPumpReading = {
      status: 'stale',
      sourceId: 'enp4s0',
      label: 'enp4s0 (LAN)',
      ingressBytesPerSecond: 8_500_000,
      egressBytesPerSecond: 2_100_000,
      unit: 'B/s',
      observedAt: '2026-12-22T14:58:00.000Z',
      ageMs: 120_000,
      message: 'The last successful network traffic sample is stale.',
    }
    expect(computePumpFlowDynamics(stale, false).active).toBe(false)

    const unavailable: NetworkPumpReading = {
      status: 'unavailable',
      sourceId: 'enp4s0',
      label: 'enp4s0 (LAN)',
      unit: 'B/s',
      message: 'Waiting for a second counter sample to calculate traffic rates.',
    }
    expect(computePumpFlowDynamics(unavailable, false).active).toBe(false)
    expect(isWarmingUpReading(unavailable)).toBe(true)
    expect(isWarmingUpReading(undefined)).toBe(false)
  })
})
