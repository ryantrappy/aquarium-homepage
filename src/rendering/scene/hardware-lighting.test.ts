// @vitest-environment happy-dom
import { Color } from 'three'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { resolvePhotoperiodWeights } from '../../lib/lighting-settings'
import type { CpuTemperatureReading } from '../../lib/thermometer-settings'
import { createWallHeater, wallHeaterDisplay } from './wall-heater'
import { createWallPump } from './wall-pump'
import { createWallReservoir } from './wall-reservoir'

const daylight = resolvePhotoperiodWeights('daylight')
const sunset = resolvePhotoperiodWeights('sunset')
const night = resolvePhotoperiodWeights('actinic')

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    canvas: { width: 512, height: 256 }, fillRect: vi.fn(), fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D)
})
afterEach(() => { vi.restoreAllMocks() })

it('dims all three OLEDs continuously across the reef photoperiod and keeps the reservoir glow subordinate', () => {
  const pump = createWallPump()
  const heater = createWallHeater()
  const reservoir = createWallReservoir()
  for (const equipment of [pump, heater, reservoir]) {
    equipment.setPhotoperiod(daylight)
    const bright = equipment.screen.material.color.r
    equipment.setPhotoperiod(sunset)
    const warm = equipment.screen.material.color.r
    equipment.setPhotoperiod(night)
    const dim = equipment.screen.material.color.r
    expect(warm).toBeLessThan(bright)
    expect(dim).toBeLessThan(warm)
    expect(dim).toBeGreaterThan(0.5)
    equipment.setPhotoperiod({ daylight: 0.5, sunset: 0, actinic: 0.5 })
    expect(equipment.screen.material.color.r).toBeCloseTo((bright + dim) / 2)
  }
  const blendedFluid = reservoir.water.material.emissiveIntensity
  reservoir.setPhotoperiod(night)
  expect(reservoir.water.material.emissiveIntensity).toBeLessThan(blendedFluid)
  pump.dispose()
})

it('shows a steady amber night coil on fresh heat and turns it off for stale, unmatched and unavailable samples', () => {
  const heater = createWallHeater()
  const sensorId = 'coretemp.0:package-id-0'
  const input = { placement: 'front', sensorId } as const
  const temperature: CpuTemperatureReading = {
    status: 'fresh', sensorId, chip: 'coretemp', label: 'CPU package', value: 62, unit: '°C',
    observedAt: '2026-12-27T16:00:00.000Z', ageMs: 0,
  }
  heater.setPhotoperiod(night)
  heater.setDisplay(wallHeaterDisplay({ ...input, reading: temperature }))
  const warm = heater.element.material.emissiveIntensity
  expect(warm).toBeGreaterThan(0)
  expect(heater.element.material.emissive.equals(new Color('#ff9a38'))).toBe(true)
  heater.setDisplay(wallHeaterDisplay({ ...input, reading: { ...temperature, value: 82 } }))
  expect(heater.element.material.emissiveIntensity).toBeGreaterThan(warm)

  heater.setDisplay(wallHeaterDisplay({ ...input, reading: { ...temperature, status: 'stale', value: 82 } }))
  expect(heater.element.material.emissiveIntensity).toBe(0)
  heater.setDisplay(wallHeaterDisplay({ ...input, reading: { ...temperature, value: 82, sensorId: 'coretemp.0:core-1' } }))
  expect(heater.element.material.emissiveIntensity).toBe(0)
  heater.setDisplay(wallHeaterDisplay(input))
  expect(heater.element.material.emissiveIntensity).toBe(0)
})
