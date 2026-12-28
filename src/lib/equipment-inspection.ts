import { DISK_RESERVOIR_ALL, diskReservoirDisplay, type DiskReservoirInput } from './disk-reservoir'
import { NETWORK_PUMP_AUTO, networkPumpDisplay, type NetworkPumpInput } from './network-pump'
import { formatSensorFallbackLabel, type CpuTemperatureReading, type CpuTemperatureSensor, type ThermometerPlacement } from './thermometer-settings'

export const EQUIPMENT_SETTINGS = {
  heater: { name: 'Heater thermometer', controlId: 'thermometer-sensor-select' },
  reservoir: { name: 'Top-off reservoir', controlId: 'reservoir-scope' },
  pump: { name: 'Circulation pump', controlId: 'network-pump-source' },
} as const

export type EquipmentKind = keyof typeof EQUIPMENT_SETTINGS
export const EQUIPMENT_KINDS = ['heater', 'reservoir', 'pump'] as const satisfies readonly EquipmentKind[]

export type EquipmentDetails = {
  status: string
  rows: ReadonlyArray<{ label: string; value: string }>
  observedAt?: string
  message?: string
}

export type EquipmentReadouts = Partial<Record<EquipmentKind, EquipmentDetails>>

function statusText(status: 'fresh' | 'stale' | 'unavailable' | undefined) {
  return status === 'fresh' ? 'Live' : status === 'stale' ? 'Stale' : 'Unavailable'
}

export function heaterInspection({
  placement, sensorId, sensors, reading,
}: {
  placement: ThermometerPlacement
  sensorId: string
  sensors: readonly CpuTemperatureSensor[]
  reading?: CpuTemperatureReading
}): EquipmentDetails | undefined {
  if (placement === 'hidden') return
  const sample = reading?.sensorId === sensorId ? reading : undefined
  const measured = sample && sample.status !== 'unavailable' && Number.isFinite(sample.value) ? sample : undefined
  const source = sensors.find(sensor => sensor.id === sensorId)
  const label = source?.label ?? measured?.label ?? formatSensorFallbackLabel(sensorId)
  return {
    status: statusText(measured?.status),
    rows: [
      { label: 'Sensor', value: label },
      { label: 'Sensor ID', value: sensorId },
      ...(measured ? [{ label: 'CPU temperature', value: `${measured.value} °C` }] : []),
    ],
    observedAt: measured?.observedAt,
    message: sample?.message,
  }
}

export function reservoirInspection(input: DiskReservoirInput): EquipmentDetails | undefined {
  const reading = input.reading?.scopeId === input.scope ? input.reading : undefined
  const display = diskReservoirDisplay({ ...input, reading })
  if (!display) return
  const measured = display.measured
  return {
    status: statusText(display.status),
    rows: [
      { label: 'Disk scope', value: display.label },
      ...(input.scope === DISK_RESERVOIR_ALL
        ? input.sources.map(source => ({ label: source.label, value: source.id }))
        : [{ label: 'Disk ID', value: input.scope }]),
      ...(measured ? [
        { label: 'Available', value: `${measured.availablePercent}%` },
        { label: 'Free / total', value: `${measured.availableBytes} / ${measured.totalBytes} B` },
      ] : []),
    ],
    observedAt: measured?.observedAt,
    message: reading?.message,
  }
}

export function pumpInspection(input: NetworkPumpInput, paused: boolean): EquipmentDetails | undefined {
  // Auto resolves to the first configured source, as it does on the server.
  const sourceId = input.selection === NETWORK_PUMP_AUTO ? input.sources[0]?.id : input.selection
  const reading = input.reading?.sourceId === sourceId ? input.reading : undefined
  const display = networkPumpDisplay({ ...input, reading }, paused)
  if (!display) return
  const measured = reading && reading.status !== 'unavailable' ? reading : undefined
  return {
    status: display.warmingUp ? 'Sampling' : statusText(display.status),
    rows: [
      { label: 'Interface source', value: display.label },
      ...(sourceId ? [{ label: 'Interface ID', value: sourceId }] : []),
      ...(measured ? [
        { label: 'Ingress', value: `${measured.ingressBytesPerSecond} B/s` },
        { label: 'Egress', value: `${measured.egressBytesPerSecond} B/s` },
      ] : []),
    ],
    observedAt: measured?.observedAt,
    message: reading && reading.status !== 'fresh' ? reading.message : undefined,
  }
}
