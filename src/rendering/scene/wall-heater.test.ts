// @vitest-environment happy-dom
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CpuTemperatureReading } from '../../lib/thermometer-settings'
import { DEFAULT_CAMERA_DISTANCE_M, DEFAULT_CAMERA_TARGET, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import { HUD_OBSTACLE_ID_PREFIX, resolveLabelDeconflicts } from './fish-label-layout'
import { createGlassEnclosure, glassEnclosureLayout } from './glass-enclosure'
import { WATER_SURFACE_Y } from './underwater-optics'
import { createWallHeater, WALL_HEATER_OBSTACLE_ID, wallHeaterDisplay } from './wall-heater'

const SENSOR_ID = 'coretemp.0:package-id-0'

function freshReading(value: number, label = 'Package id 0', sensorId = SENSOR_ID): CpuTemperatureReading {
  return {
    status: 'fresh',
    sensorId,
    chip: 'coretemp',
    label,
    value,
    unit: '°C',
    observedAt: '2026-12-26T18:00:00.000Z',
    ageMs: 250,
  }
}

const fillText = vi.fn()
const fillRect = vi.fn()

beforeEach(() => {
  fillText.mockClear()
  fillRect.mockClear()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    canvas: { width: 512, height: 268 },
    fillRect,
    fillText,
    fillStyle: '',
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    shadowColor: '',
    shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('wallHeaterDisplay state & auth gating (AQ-176)', () => {
  it('returns undefined when hidden or disabled by private-only auth gating', () => {
    expect(wallHeaterDisplay({ placement: 'hidden', sensorId: SENSOR_ID, reading: freshReading(47.5) })).toBeUndefined()
    expect(
      wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(47.5), enabled: false }),
    ).toBeUndefined()
    expect(
      wallHeaterDisplay({ placement: 'side', sensorId: SENSOR_ID, reading: freshReading(62.0), enabled: false }),
    ).toBeUndefined()
  })

  it('classifies cool, warm, hot, stale, and unavailable telemetry states honestly without fabricating values', () => {
    const cool = wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(47.5) })!
    expect(cool.thermalState).toBe('cool')
    expect(cool.digits).toBe('47.5°C')
    expect(cool.sensorLabel).toBe('PACKAGE ID 0')
    expect(cool.statusBadge).toBeUndefined()
    expect(cool.elementEmissiveIntensity).toBe(0)
    expect(cool.pilotGlowOpacity).toBeGreaterThan(0)

    const warm = wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(64.2) })!
    expect(warm.thermalState).toBe('warm')
    expect(warm.digits).toBe('64.2°C')
    expect(warm.elementEmissiveIntensity).toBeGreaterThan(0)
    expect(warm.pilotGlowOpacity).toBeGreaterThan(cool.pilotGlowOpacity)

    const hot = wallHeaterDisplay({ placement: 'side', sensorId: 'k10temp.0:tctl', reading: freshReading(79.8, 'Tctl', 'k10temp.0:tctl') })!
    expect(hot.placement).toBe('side')
    expect(hot.thermalState).toBe('hot')
    expect(hot.digits).toBe('79.8°C')
    expect(hot.sensorLabel).toBe('TCTL')
    expect(hot.elementEmissiveIntensity).toBeGreaterThan(warm.elementEmissiveIntensity)
    expect(hot.pilotGlowOpacity).toBeGreaterThan(warm.pilotGlowOpacity)

    const stale = wallHeaterDisplay({
      placement: 'front',
      sensorId: SENSOR_ID,
      reading: {
        status: 'stale',
        sensorId: SENSOR_ID,
        chip: 'coretemp',
        label: 'Package id 0',
        value: 78.0,
        unit: '°C',
        observedAt: '2026-12-26T17:57:00.000Z',
        ageMs: 180_000,
      },
    })!
    expect(stale.thermalState).toBe('stale')
    expect(stale.digits).toBe('78.0°C')
    expect(stale.statusBadge).toBe('STALE · 3m')
    expect(stale.elementEmissiveIntensity).toBe(0)

    const unavailable = wallHeaterDisplay({
      placement: 'front',
      sensorId: SENSOR_ID,
      reading: {
        status: 'unavailable',
        sensorId: SENSOR_ID,
        unit: '°C',
        message: 'Sensor offline',
      },
    })!
    expect(unavailable.thermalState).toBe('unavailable')
    expect(unavailable.digits).toBe('--.-°C')
    expect(unavailable.statusBadge).toBe('UNAVAILABLE')
    expect(unavailable.pilotGlowOpacity).toBe(0)
    expect(unavailable.elementEmissiveIntensity).toBe(0)

    const missing = wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: undefined })!
    expect(missing.thermalState).toBe('unavailable')
    expect(missing.digits).toBe('--.-°C')
  })
})

describe('WebGPU 3D wall heater hardware (AQ-176)', () => {
  it.each([
    [1440, 900, 7.8],
    [874, 402, 10.75],
  ])('mounts vertically on the upper-left glass in front placement clear of left Acropora at %i × %i', (width, height, halfWidth) => {
    const aspect = width / height
    const layout = glassEnclosureLayout(false, WATER_SURFACE_Y, halfWidth)
    const glass = createGlassEnclosure({ surfaceY: WATER_SURFACE_Y })
    glass.setLayout(false, halfWidth)

    const heater = createWallHeater()
    heater.setLayout(layout, aspect, height)
    heater.setDisplay(wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(47.5) }))

    const rear = glass.group.getObjectByName('BackClearGlass')!
    const bounds = new THREE.Box3().setFromObject(heater.body)
    expect(bounds.min.z).toBeCloseTo(rear.getWorldPosition(new THREE.Vector3()).z, 3)
    expect(bounds.min.x).toBeGreaterThan(-layout.halfWidth)
    expect(bounds.max.y).toBeLessThan(layout.surfaceY)
    expect(bounds.min.y).toBeGreaterThan(layout.bottomY)
    // Stays strictly clear of the left Acropora colonies (x >= -5.40, z >= -3.35).
    expect(bounds.max.z).toBeLessThan(-3.35)
    expect(bounds.max.x).toBeLessThan(-5.4)

    // Recessed OLED readout sits strictly inside the housing bezel and faces the viewer.
    const screenBox = new THREE.Box3().setFromObject(heater.screen)
    expect(heater.screen.parent).toBe(heater.unit)
    expect(heater.screen.getWorldDirection(new THREE.Vector3()).z).toBeCloseTo(1, 4)
    expect(bounds.containsBox(screenBox)).toBe(true)
    expect(heater.screen.visible).toBe(true)
    expect(heater.screen.material.depthTest).toBe(true)
    glass.dispose()

    const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, aspect)
    camera.position.set(0, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_DISTANCE_M)
    camera.updateMatrixWorld()

    const center = bounds.getCenter(new THREE.Vector3())
    const overview = center.clone().project(camera)
    expect(overview.x).toBeLessThan(-0.7)

    const obstacle = heater.labelObstacle(camera, width, height)!
    expect(obstacle).toBeDefined()
    const centerX = ((1 + overview.x) * width) / 2
    expect(obstacle.x).toBeGreaterThanOrEqual(0)
    expect(obstacle.y).toBeGreaterThanOrEqual(0)
    expect(obstacle.x).toBeLessThan(centerX)
    expect(obstacle.x + obstacle.width).toBeGreaterThan(centerX)
    expect(obstacle.x + obstacle.width).toBeLessThan(width)
    expect(obstacle.y + obstacle.height).toBeLessThan(height)

    // Hover/tap hit-test and recessed OLED backlight brightening.
    const hitRay = new THREE.Ray(camera.position, center.clone().sub(camera.position).normalize())
    const missRay = new THREE.Ray(camera.position, new THREE.Vector3(0, 0, -1))
    expect(heater.hit(hitRay)).toBe(true)
    expect(heater.hit(missRay)).toBe(false)

    const baselineBrightness = heater.screen.material.color.r
    const mount = heater.group.position.clone()
    expect(heater.inspect(true)).toBe(true)
    expect(heater.inspect(true)).toBe(false)
    expect(heater.screen.material.color.r).toBeGreaterThan(baselineBrightness)
    expect(heater.labelObstacle(camera, width, height)).toEqual(obstacle)

    // Zooming the camera shifts projection without moving the 3D glass mount.
    camera.position.z -= 2
    camera.updateMatrixWorld()
    expect(center.clone().project(camera).x).toBeLessThan(overview.x)
    expect(heater.group.position).toEqual(mount)

    // Hiding removes the mesh, resets inspection brightness, and clears hit/obstacles.
    heater.setDisplay(undefined)
    expect(heater.group.visible).toBe(false)
    expect(heater.hit(hitRay)).toBe(false)
    expect(heater.labelObstacle(camera, width, height)).toBeUndefined()
    expect(heater.obstacle()).toBeUndefined()
    expect(heater.screen.material.color.r).toBe(baselineBrightness)
  })

  it.each([
    [1440, 900, 7.8],
    [874, 402, 10.75],
  ])('angles cleanly along the left glass pane in side placement at %i × %i', (width, height, halfWidth) => {
    const aspect = width / height
    const layout = glassEnclosureLayout(false, WATER_SURFACE_Y, halfWidth)
    const heater = createWallHeater()
    heater.setLayout(layout, aspect, height)

    heater.setDisplay(wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(47.5) }))
    const frontPos = heater.group.position.clone()

    const changed = heater.setDisplay(
      wallHeaterDisplay({ placement: 'side', sensorId: SENSOR_ID, reading: freshReading(63.4) }),
    )
    expect(changed).toBe(true)

    const bounds = new THREE.Box3().setFromObject(heater.body)
    expect(bounds.min.z).toBeGreaterThan(layout.backZ)
    expect(bounds.min.x).toBeGreaterThan(-layout.halfWidth)
    expect(bounds.max.y).toBeLessThan(layout.surfaceY)
    expect(bounds.min.y).toBeGreaterThan(layout.bottomY)
    expect(heater.group.position.z).toBeGreaterThan(frontPos.z)

    const dir = heater.screen.getWorldDirection(new THREE.Vector3())
    expect(dir.x).toBeGreaterThan(0.5)
    expect(dir.z).toBeGreaterThan(0.5)
    expect(bounds.containsBox(new THREE.Box3().setFromObject(heater.screen))).toBe(true)

    const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, aspect)
    camera.position.set(0, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_DISTANCE_M)
    camera.updateMatrixWorld()
    const obstacle = heater.labelObstacle(camera, width, height)!
    expect(obstacle.x).toBeGreaterThanOrEqual(0)
    expect(obstacle.y).toBeGreaterThanOrEqual(0)
    expect(obstacle.x + obstacle.width).toBeLessThan(width)
    expect(obstacle.y + obstacle.height).toBeLessThan(height)
  })

  it('exposes solid navigation collision clearance around the heater and clears it when hidden', () => {
    const layout = glassEnclosureLayout(false, WATER_SURFACE_Y, 7.8)
    const heater = createWallHeater()
    heater.setLayout(layout, 1.6, 900)
    heater.setDisplay(wallHeaterDisplay({ placement: 'side', sensorId: SENSOR_ID, reading: freshReading(48.0) }))

    const obstacle = heater.obstacle()!
    expect(obstacle.id).toBe(WALL_HEATER_OBSTACLE_ID)
    const cx = (obstacle.bounds.min.x + obstacle.bounds.max.x) / 2
    const cy = (obstacle.bounds.min.y + obstacle.bounds.max.y) / 2
    const cz = (obstacle.bounds.min.z + obstacle.bounds.max.z) / 2

    // Capsule crossing through the heater body is blocked.
    expect(
      heater.intersectsCapsule({ x: cx - 1, y: cy, z: cz }, { x: cx + 1, y: cy, z: cz }, 0.04),
    ).toBe(true)
    // Open-water capsule across the tank center is clear.
    expect(
      heater.intersectsCapsule({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, 0.04),
    ).toBe(false)

    // Hiding removes collision blocking immediately.
    heater.setDisplay(wallHeaterDisplay({ placement: 'hidden', sensorId: SENSOR_ID, reading: freshReading(48.0) }))
    expect(heater.obstacle()).toBeUndefined()
    expect(
      heater.intersectsCapsule({ x: cx - 1, y: cy, z: cz }, { x: cx + 1, y: cy, z: cz }, 0.04),
    ).toBe(false)
  })

  it('draws OLED digits and drives pilot LED + titanium heating element glow across all states', () => {
    const heater = createWallHeater()
    heater.setLayout(glassEnclosureLayout(false, WATER_SURFACE_Y, 7.8), 1.6, 900)

    heater.setDisplay(wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(47.5) }))
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['47.5°C', 'PACKAGE ID 0'])
    expect(heater.pilotGlow.visible).toBe(true)
    expect(heater.element.material.emissiveIntensity).toBe(0)

    fillText.mockClear()
    heater.setDisplay(wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(66.8) }))
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['66.8°C', 'PACKAGE ID 0'])
    const warmEmissive = heater.element.material.emissiveIntensity
    expect(warmEmissive).toBeGreaterThan(0)
    heater.advance(0.35)
    expect(heater.element.material.emissiveIntensity).not.toBe(warmEmissive)

    fillText.mockClear()
    heater.setDisplay(wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(82.1) }))
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['82.1°C', 'PACKAGE ID 0'])
    expect(heater.element.material.emissiveIntensity).toBeGreaterThan(warmEmissive)

    fillText.mockClear()
    heater.setDisplay(
      wallHeaterDisplay({
        placement: 'front',
        sensorId: SENSOR_ID,
        reading: {
          status: 'stale',
          sensorId: SENSOR_ID,
          chip: 'coretemp',
          label: 'Package id 0',
          value: 78.4,
          unit: '°C',
          observedAt: '2026-12-26T17:55:00.000Z',
          ageMs: 120_000,
        },
      }),
    )
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['78.4°C', 'STALE · 2m', 'PACKAGE ID 0'])
    expect(heater.element.material.emissiveIntensity).toBe(0)
    const staleGlow = heater.pilotGlow.material.opacity
    heater.advance(0.5)
    expect(heater.pilotGlow.material.opacity).toBe(staleGlow)

    fillText.mockClear()
    heater.setDisplay(
      wallHeaterDisplay({
        placement: 'front',
        sensorId: SENSOR_ID,
        reading: {
          status: 'unavailable',
          sensorId: SENSOR_ID,
          unit: '°C',
          message: 'No sensor',
        },
      }),
    )
    expect(fillText.mock.calls.map(args => args[0])).toEqual(['--.-°C', 'UNAVAILABLE', 'PACKAGE ID 0'])
    expect(heater.pilotGlow.visible).toBe(false)
    expect(heater.element.material.emissiveIntensity).toBe(0)
  })

  it('prevents fish captions from overlapping the projected 3D heater readout rect', () => {
    const width = 1440, height = 900
    const aspect = width / height
    const heater = createWallHeater()
    heater.setLayout(glassEnclosureLayout(false, WATER_SURFACE_Y, 7.8), aspect, height)
    heater.setDisplay(wallHeaterDisplay({ placement: 'front', sensorId: SENSOR_ID, reading: freshReading(47.5) }))

    const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, aspect)
    camera.position.set(0, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_DISTANCE_M)
    camera.updateMatrixWorld()

    const heaterRect = heater.labelObstacle(camera, width, height)!
    expect(heaterRect).toBeDefined()

    // Place a fish body directly above the heater readout so its default bottom caption would cover the OLED screen.
    const body = { x: heaterRect.x + 8, y: heaterRect.y - 36, width: 64, height: 32 }
    const caption = { x: body.x - 10, y: body.y + body.height + 1, width: 84, height: 24 }
    const [resolved] = resolveLabelDeconflicts(
      [{ id: 'tang', body, caption, depth: 0 }],
      { width, height },
      [{ id: HUD_OBSTACLE_ID_PREFIX + 'heater', body: heaterRect }],
    )
    expect(resolved).toBeDefined()
    if (!resolved!.faded) {
      const placed = {
        x: caption.x + resolved!.dx,
        y: caption.y + resolved!.dy,
        width: caption.width,
        height: caption.height,
      }
      const overlapsHeater =
        placed.x < heaterRect.x + heaterRect.width &&
        heaterRect.x < placed.x + placed.width &&
        placed.y < heaterRect.y + heaterRect.height &&
        heaterRect.y < placed.y + placed.height
      expect(overlapsHeater).toBe(false)
    }
  })
})
