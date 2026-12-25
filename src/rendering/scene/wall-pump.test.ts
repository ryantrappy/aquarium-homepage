// @vitest-environment happy-dom
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { networkPumpDisplay, NETWORK_PUMP_AUTO, NETWORK_PUMP_HIDDEN, type NetworkPumpReading } from '../../lib/network-pump'
import { DEFAULT_CAMERA_DISTANCE_M, DEFAULT_CAMERA_TARGET, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import { glassEnclosureLayout } from './glass-enclosure'
import { WATER_SURFACE_Y } from './underwater-optics'
import { createWallPump } from './wall-pump'

const source = { id: 'lan', label: 'Home LAN' }
const fresh = {
  status: 'fresh', sourceId: source.id, label: source.label, unit: 'B/s',
  ingressBytesPerSecond: 1_600_000, egressBytesPerSecond: 0,
  observedAt: '2026-12-25T14:00:00Z', ageMs: 0,
} as const
const input = { selection: NETWORK_PUMP_AUTO, sources: [source], reading: fresh }
function display(reading: NetworkPumpReading = fresh, paused = false) {
  return networkPumpDisplay({ ...input, reading }, paused)
}

const fillText = vi.fn()
beforeEach(() => {
  fillText.mockClear()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    canvas: { width: 648, height: 270 }, fillRect: vi.fn(), fillText,
    measureText: (text: string) => ({ width: text.length * 25 }),
  } as unknown as CanvasRenderingContext2D)
})
afterEach(() => { vi.restoreAllMocks() })

describe('WebGPU wall pump', () => {
  it.each([[1440, 900], [874, 402]])('sits against the rear glass at %i × %i and stays put on zoom', (width, height) => {
    const aspect = width / height
    const layout = glassEnclosureLayout(false, WATER_SURFACE_Y, 11)
    const pump = createWallPump()
    pump.setLayout(layout, aspect, height)
    pump.setDisplay(display())
    const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, aspect)
    camera.position.set(0, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_DISTANCE_M)
    camera.updateMatrixWorld()
    const bounds = new THREE.Box3().setFromObject(pump.group.children[0])
    expect(bounds.min.z).toBeCloseTo(layout.backZ)
    expect(bounds.max.z).toBeLessThan(-4.6)
    expect(bounds.max.y).toBeCloseTo(layout.surfaceY)
    expect(pump.screen.material.depthTest).toBe(true)
    const center = pump.screen.getWorldPosition(new THREE.Vector3())
    const overview = center.clone().project(camera)
    const obstacle = pump.labelObstacle(camera, width, height)!
    const screenX = (1 + overview.x) * width / 2
    expect(obstacle.x).toBeLessThan(screenX)
    expect(obstacle.x + obstacle.width).toBeGreaterThan(screenX)
    expect(overview.x).toBeGreaterThan(.6)
    expect(bounds.max.clone().project(camera).x).toBeLessThan(1)
    camera.position.z -= 2
    camera.updateMatrixWorld()
    expect(center.clone().project(camera).x).toBeGreaterThan(overview.x)
    expect(pump.screen.getWorldPosition(new THREE.Vector3())).toEqual(center)
  })

  it('uses independent measured flows and holds the rotor phase when paused or degraded', () => {
    const pump = createWallPump()
    const rotor = pump.group.getObjectByName('PumpImpeller')!
    const inlet = pump.group.getObjectByName('PumpIntake')!
    const outlet = pump.group.getObjectByName('PumpDischarge')!
    pump.setDisplay(display())
    pump.advance(.25)
    expect(inlet.visible).toBe(true)
    expect(outlet.visible).toBe(false)
    expect(rotor.rotation.z).not.toBe(0)
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['Home LAN', 'IN', '1.6 MB/s', 'OUT', '0 B/s'])
    pump.setDisplay(display({ ...fresh, ingressBytesPerSecond: 0, egressBytesPerSecond: 5000 }))
    expect(inlet.visible).toBe(false)
    expect(outlet.visible).toBe(true)
    const phase = rotor.rotation.z
    for (const state of [
      display(fresh, true),
      display({ ...fresh, status: 'stale', message: 'Stale reading' }),
      display({ ...fresh, ingressBytesPerSecond: 0 }),
      display({ status: 'unavailable', unit: 'B/s', sourceId: 'lan', message: 'Offline' }),
    ]) {
      pump.setDisplay(state)
      pump.advance(1)
      expect(rotor.rotation.z).toBe(phase)
      expect(inlet.visible || outlet.visible).toBe(false)
    }
    expect(fillText.mock.calls.map(args => args[0])).toContain('No live traffic')
  })

  it('removes the fixture for hidden, unconfigured and private access changes', () => {
    const pump = createWallPump()
    for (const state of [{ ...input, selection: NETWORK_PUMP_HIDDEN }, { ...input, sources: [] }, { ...input, enabled: false }]) {
      pump.setDisplay(display())
      expect(pump.group.visible).toBe(true)
      pump.setDisplay(networkPumpDisplay(state, false))
      expect(pump.group.visible).toBe(false)
    }
  })
})
