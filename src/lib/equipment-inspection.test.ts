import { expect, it } from 'vitest'
import { DISK_RESERVOIR_ALL, DISK_RESERVOIR_HIDDEN, type DiskReservoirReading } from './disk-reservoir'
import { heaterInspection, pumpInspection, reservoirInspection } from './equipment-inspection'
import { NETWORK_PUMP_AUTO, NETWORK_PUMP_HIDDEN, type NetworkPumpReading } from './network-pump'
import type { CpuTemperatureReading } from './thermometer-settings'

const observedAt = '2026-12-27T16:00:00.000Z'
const sensorId = 'coretemp.0:package-id-0'
const temperature: CpuTemperatureReading = {
  status: 'fresh', sensorId, chip: 'coretemp', label: 'CPU package', value: 73.625, unit: '°C', observedAt, ageMs: 0,
}
const disk: DiskReservoirReading = {
  status: 'fresh', scopeId: DISK_RESERVOIR_ALL, totalBytes: '10000000000000000001',
  availableBytes: '1234567891011121314', availablePercent: 12.34567891, observedAt,
}
const network: NetworkPumpReading = {
  status: 'fresh', sourceId: 'replex', label: 'Main NIC', ingressBytesPerSecond: 720.625, egressBytesPerSecond: 0,
  unit: 'B/s', observedAt, ageMs: 0,
}

it('shows the exact configured CPU sensor and measured value and keeps stale readings labeled', () => {
  const input = { placement: 'front', sensorId, sensors: [], reading: temperature } as const
  const live = heaterInspection(input)
  expect(live?.status).toBe('Live')
  expect(live?.rows).toContainEqual({ label: 'Sensor ID', value: sensorId })
  expect(live?.rows).toContainEqual({ label: 'CPU temperature', value: '73.625 °C' })
  expect(live?.observedAt).toBe(observedAt)
  expect(heaterInspection({ ...input, reading: { ...temperature, status: 'stale' } })?.status).toBe('Stale')

  const other = heaterInspection({ ...input, sensorId: 'coretemp.0:core-1' })!
  expect(other.status).toBe('Unavailable')
  expect(other.rows.map(row => row.label)).not.toContain('CPU temperature')
  expect(heaterInspection({ ...input, placement: 'hidden' })).toBeUndefined()
})

it('lists the configured aggregate disks and retains exact byte values rather than converting through Number', () => {
  const input = { scope: DISK_RESERVOIR_ALL, sources: [{ id: 'media', label: 'Media pool' }], reading: disk }
  const details = reservoirInspection(input)!
  expect(details.rows).toContainEqual({ label: 'Media pool', value: 'media' })
  expect(details.rows).toContainEqual({ label: 'Free / total', value: '1234567891011121314 / 10000000000000000001 B' })
  expect(details.rows).toContainEqual({ label: 'Available', value: '12.34567891%' })
  const changed = reservoirInspection({ ...input, scope: 'media' })!
  expect(changed.status).toBe('Unavailable')
  expect(changed.rows).not.toContainEqual(expect.objectContaining({ label: 'Free / total' }))
  expect(reservoirInspection({ ...input, scope: DISK_RESERVOIR_HIDDEN })).toBeUndefined()
  expect(reservoirInspection({ ...input, enabled: false })).toBeUndefined()
})

it('distinguishes a measured zero traffic rate from pending or unavailable data and clears old interface values', () => {
  const input = { selection: NETWORK_PUMP_AUTO, sources: [{ id: 'replex', label: 'Main NIC' }], reading: network }
  const details = pumpInspection(input, true)!
  expect(details.status).toBe('Live')
  expect(details.rows).toContainEqual({ label: 'Interface ID', value: 'replex' })
  expect(details.rows).toContainEqual({ label: 'Ingress', value: '720.625 B/s' })
  expect(details.rows).toContainEqual({ label: 'Egress', value: '0 B/s' })

  const missing = pumpInspection({ ...input, selection: 'backup' }, false)!
  expect(missing.status).toBe('Unavailable')
  expect(missing.rows).toContainEqual({ label: 'Interface ID', value: 'backup' })
  expect(missing.rows).not.toContainEqual(expect.objectContaining({ label: 'Egress' }))
  const sampling = pumpInspection({
    ...input, reading: {
      status: 'unavailable', sourceId: 'replex', unit: 'B/s',
      message: 'Waiting for a second counter sample to calculate traffic rates.',
    },
  }, false)!
  expect(sampling.status).toBe('Sampling')
  expect(sampling.rows).not.toContainEqual(expect.objectContaining({ label: 'Egress' }))
  expect(pumpInspection({ ...input, selection: NETWORK_PUMP_HIDDEN }, false)).toBeUndefined()
  expect(pumpInspection({ ...input, enabled: false }, false)).toBeUndefined()
})
