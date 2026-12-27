// @vitest-environment happy-dom
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { networkPumpDisplay, NETWORK_PUMP_AUTO, NETWORK_PUMP_HIDDEN, type NetworkPumpReading } from '../../lib/network-pump'
import { DEFAULT_CAMERA_DISTANCE_M, DEFAULT_CAMERA_TARGET, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import { createGlassEnclosure, glassEnclosureLayout } from './glass-enclosure'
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
    canvas: { width: 510, height: 230 }, fillRect: vi.fn(), fillText,
    measureText: (text: string) => ({ width: text.length * 25 }),
  } as unknown as CanvasRenderingContext2D)
})
afterEach(() => { vi.restoreAllMocks() })

describe('WebGPU wall pump', () => {
  it.each([[1440, 900, 7.8], [874, 402, 10.75]])('mounts on the rear pane and faces left at %i × %i', (width, height, halfWidth) => {
    const aspect = width / height
    const layout = glassEnclosureLayout(false, WATER_SURFACE_Y, halfWidth)
    const glass = createGlassEnclosure({ surfaceY: WATER_SURFACE_Y })
    glass.setLayout(false, halfWidth)
    const pump = createWallPump()
    pump.setLayout(layout, aspect, height)
    pump.setDisplay(display())
    const rear = glass.group.getObjectByName('BackClearGlass')!
    const bounds = new THREE.Box3().setFromObject(pump.body)
    expect(bounds.min.z).toBeCloseTo(rear.getWorldPosition(new THREE.Vector3()).z)
    expect(bounds.max.x).toBeLessThan(layout.halfWidth)
    expect(bounds.max.y).toBeLessThan(layout.surfaceY)
    expect(pump.head.getWorldDirection(new THREE.Vector3()).x).toBeCloseTo(-1)
    // The screen stays inside the casing silhouette and faces the viewer.
    const screen = new THREE.Box3().setFromObject(pump.screen)
    expect(pump.screen.parent).toBe(pump.head)
    expect(pump.screen.getWorldDirection(new THREE.Vector3()).z).toBeCloseTo(1)
    expect(bounds.containsBox(screen)).toBe(true)
    expect(pump.screen.visible).toBe(true)
    expect(pump.screen.material.depthTest).toBe(true)
    glass.dispose()

    const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, aspect)
    camera.position.set(0, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_DISTANCE_M)
    camera.updateMatrixWorld()
    const center = bounds.getCenter(new THREE.Vector3())
    const overview = center.clone().project(camera)
    expect(overview.x).toBeGreaterThan(.7)
    const mount = pump.group.position.clone()
    expect(mount.clone().project(camera).x).toBeLessThan(1)
    const obstacle = pump.labelObstacle(camera, width, height)!
    const centerX = (1 + overview.x) * width / 2
    expect(obstacle.x).toBeLessThan(centerX)
    expect(obstacle.x + obstacle.width).toBeGreaterThan(centerX)
    // The previous side-mounted cage was 90 / 65 CSS px tall.
    expect(obstacle.height).toBeLessThan(height === 900 ? 72 : 54)
    expect(obstacle.x + obstacle.width).toBeLessThan(width)
    const ray = new THREE.Ray(camera.position, center.clone().sub(camera.position).normalize())
    expect(pump.hit(ray)).toBe(true)
    expect(pump.hit(new THREE.Ray(camera.position, new THREE.Vector3(0, 0, -1)))).toBe(false)
    const brightness = pump.screen.material.color.r
    expect(pump.inspect(true)).toBe(true)
    expect(pump.screen.material.color.r).toBeGreaterThan(brightness)
    expect(pump.labelObstacle(camera, width, height)).toEqual(obstacle)
    pump.setDisplay(display(fresh, true))
    expect(pump.screen.visible).toBe(true)
    camera.position.z -= 2
    camera.updateMatrixWorld()
    expect(center.clone().project(camera).x).toBeGreaterThan(overview.x)
    expect(pump.group.position).toEqual(mount)
    pump.setDisplay(undefined)
    expect(pump.hit(ray)).toBe(false)
    expect(pump.group.visible).toBe(false)
    expect(pump.screen.material.color.r).toBe(brightness)
  })

  it('moves discharge to the left along the propeller axis', () => {
    const pump = createWallPump()
    pump.setLayout(glassEnclosureLayout(false, WATER_SURFACE_Y), 1.6, 900)
    pump.setDisplay(display({ ...fresh, egressBytesPerSecond: 1000 }))
    const jet = pump.head.getObjectByName('PumpDischarge') as THREE.InstancedMesh
    function particlePosition() {
      const matrix = new THREE.Matrix4()
      jet.getMatrixAt(0, matrix)
      return jet.localToWorld(new THREE.Vector3().setFromMatrixPosition(matrix))
    }
    const start = particlePosition()
    pump.advance(.25)
    const end = particlePosition()
    expect(end.x).toBeLessThan(start.x)
    expect(end.z).toBeCloseTo(start.z)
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
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['↓', '1.6 MB/s', '↑', '0 B/s'])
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
    expect(fillText.mock.calls.map(args => args[0])).toEqual(expect.arrayContaining(['Stale', 'Unavailable']))
  })

  it('removes the fixture for hidden, unconfigured and private access changes', () => {
    const pump = createWallPump()
    for (const state of [{ ...input, selection: NETWORK_PUMP_HIDDEN }, { ...input, sources: [] }, { ...input, enabled: false }]) {
      pump.setDisplay(display())
      expect(pump.group.visible).toBe(true)
      pump.setDisplay(networkPumpDisplay(state, false))
      expect(pump.group.visible).toBe(false)
      expect(pump.plumeGroup.visible).toBe(false)
    }
    pump.dispose()
  })

  it('emits a leftward conical discharge plume when active, freezes it on Pause, and hides it on degraded, hidden, or reduced-motion states (AQ-172)', () => {
    const createPlumeMesh = vi.fn((source: THREE.BufferGeometry, style: THREE.PointsMaterial) => new THREE.Points(source, style))
    const pump = createWallPump({ createPlumeMesh })
    expect(createPlumeMesh).toHaveBeenCalledTimes(2)
    pump.setLayout(glassEnclosureLayout(false, WATER_SURFACE_Y), 1.6, 900)

    const outletWorld = pump.getOutletWorldPosition()
    expect(Number.isFinite(outletWorld.x)).toBe(true)
    expect(outletWorld.y).toBeLessThan(WATER_SURFACE_Y)

    // Active live traffic emits leftward micro-bubbles and sparkling flow motes.
    pump.setDisplay(display({ ...fresh, ingressBytesPerSecond: 12_000_000, egressBytesPerSecond: 8_000_000 }))
    expect(pump.plumeGroup.visible).toBe(true)
    expect(pump.plumeGeometries.bubbles.drawRange.count).toBeGreaterThan(0)
    expect(pump.plumeGeometries.motes.drawRange.count).toBeGreaterThan(0)

    const bubblePos = pump.plumeGeometries.bubbles.getAttribute('position') as THREE.BufferAttribute
    const motePos = pump.plumeGeometries.motes.getAttribute('position') as THREE.BufferAttribute
    const firstBubbleWorld = () => pump.head.localToWorld(new THREE.Vector3(bubblePos.getX(0), bubblePos.getY(0), bubblePos.getZ(0)))
    const startBubble = firstBubbleWorld()
    pump.advance(0.25)
    const movedBubble = firstBubbleWorld()
    expect(movedBubble.x).toBeLessThan(startBubble.x)

    // Pausing freezes every plume particle position bit-for-bit across ticks.
    const frozenBubbles = Array.from(bubblePos.array)
    const frozenMotes = Array.from(motePos.array)
    pump.setDisplay(display({ ...fresh, ingressBytesPerSecond: 12_000_000, egressBytesPerSecond: 8_000_000 }, true))
    expect(pump.plumeGroup.visible).toBe(true)
    pump.advance(1.0)
    expect(Array.from(bubblePos.array)).toEqual(frozenBubbles)
    expect(Array.from(motePos.array)).toEqual(frozenMotes)

    // Degraded (stale, unavailable, 0 B/s), Hidden/demo (undefined), and reduced-motion hide plume immediately.
    for (const next of [
      display({ ...fresh, status: 'stale', message: 'Stale sample' }),
      display({ status: 'unavailable', unit: 'B/s', sourceId: 'lan', message: 'Offline' }),
      display({ ...fresh, ingressBytesPerSecond: 0, egressBytesPerSecond: 0 }),
      undefined,
    ]) {
      pump.setDisplay(display({ ...fresh, ingressBytesPerSecond: 12_000_000, egressBytesPerSecond: 8_000_000 }))
      expect(pump.plumeGroup.visible).toBe(true)
      pump.setDisplay(next)
      expect(pump.plumeGroup.visible).toBe(false)
      expect(pump.plumeGeometries.bubbles.drawRange.count).toBe(0)
      expect(pump.plumeGeometries.motes.drawRange.count).toBe(0)
    }

    pump.setDisplay(display({ ...fresh, ingressBytesPerSecond: 12_000_000, egressBytesPerSecond: 8_000_000 }))
    expect(pump.plumeGroup.visible).toBe(true)
    pump.setReducedMotion(true)
    expect(pump.plumeGroup.visible).toBe(false)
    pump.advance(0.5)
    expect(pump.plumeGroup.visible).toBe(false)
    pump.dispose()
  })
})
