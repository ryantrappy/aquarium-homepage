// @vitest-environment happy-dom
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DISK_RESERVOIR_ALL,
  DISK_RESERVOIR_HIDDEN,
  computeReservoirFillRatio,
  diskReservoirDisplay,
  formatAvailablePercent,
  type DiskReservoirReading,
} from '../../lib/disk-reservoir'
import { DEFAULT_CAMERA_DISTANCE_M, DEFAULT_CAMERA_TARGET, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import { createGlassEnclosure, glassEnclosureLayout } from './glass-enclosure'
import { WATER_SURFACE_Y } from './underwater-optics'
import {
  RESERVOIR_CHAMBER_BOTTOM_Y,
  RESERVOIR_CHAMBER_HEIGHT,
  createWallReservoir,
} from './wall-reservoir'

const sources = [
  { id: 'media', label: 'Media pool' },
  { id: 'system', label: 'System NVMe' },
]

const freshReading: DiskReservoirReading = {
  scopeId: DISK_RESERVOIR_ALL,
  status: 'fresh',
  totalBytes: String(4n * 1024n ** 4n),
  availableBytes: String(3n * 1024n ** 4n),
  availablePercent: 75,
  observedAt: '2026-12-26T16:00:00.000Z',
}

function makeDisplay(
  reading: DiskReservoirReading | undefined = freshReading,
  overrides: { scope?: string; enabled?: boolean; sources?: typeof sources } = {},
) {
  return diskReservoirDisplay({
    enabled: overrides.enabled ?? true,
    scope: overrides.scope ?? DISK_RESERVOIR_ALL,
    sources: overrides.sources ?? sources,
    reading,
  })
}

const fillText = vi.fn()
const fillRect = vi.fn()
const strokeRect = vi.fn()

beforeEach(() => {
  fillText.mockClear()
  fillRect.mockClear()
  strokeRect.mockClear()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    canvas: { width: 512, height: 232 },
    fillRect,
    strokeRect,
    fillText,
    measureText: (text: string) => ({ width: text.length * 24 }),
  } as unknown as CanvasRenderingContext2D)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('disk reservoir display helpers', () => {
  it('maps measured availablePercent cleanly into [0, 1] and returns null when unavailable', () => {
    expect(computeReservoirFillRatio(undefined)).toBeNull()
    expect(computeReservoirFillRatio({ scopeId: 'all', status: 'unavailable', message: 'Offline' })).toBeNull()
    expect(computeReservoirFillRatio({ ...freshReading, availablePercent: 0 })).toBe(0)
    expect(computeReservoirFillRatio({ ...freshReading, availablePercent: 0.05 })).toBeCloseTo(0.0005, 6)
    expect(computeReservoirFillRatio({ ...freshReading, availablePercent: 50 })).toBe(0.5)
    expect(computeReservoirFillRatio({ ...freshReading, availablePercent: 100 })).toBe(1)
    expect(computeReservoirFillRatio({ ...freshReading, availablePercent: -12 })).toBe(0)
    expect(computeReservoirFillRatio({ ...freshReading, availablePercent: 140 })).toBe(1)
    expect(computeReservoirFillRatio({ ...freshReading, status: 'stale', availablePercent: 32 })).toBeCloseTo(0.32, 6)
  })

  it('formats tiny non-zero free percentages as <0.1 and clamps out-of-range values', () => {
    expect(formatAvailablePercent(0)).toBe('0')
    expect(formatAvailablePercent(0.04)).toBe('<0.1')
    expect(formatAvailablePercent(25.0)).toBe('25')
    expect(formatAvailablePercent(72.46)).toBe('72.5')
    expect(formatAvailablePercent(100)).toBe('100')
    expect(formatAvailablePercent(Number.NaN)).toBe('0')
  })

  it('enforces private auth gating, hidden scope, and unconfigured all-disks suppression', () => {
    expect(makeDisplay(freshReading, { enabled: false })).toBeUndefined()
    expect(makeDisplay(freshReading, { scope: DISK_RESERVOIR_HIDDEN })).toBeUndefined()
    expect(makeDisplay(freshReading, { scope: DISK_RESERVOIR_ALL, sources: [] })).toBeUndefined()

    const single = makeDisplay({ ...freshReading, scopeId: 'media' }, { scope: 'media' })
    expect(single).toMatchObject({
      label: 'Media pool',
      compactLabel: 'Media pool',
      fillRatio: 0.75,
      percentText: '75% free',
      bytesText: '3 TiB / 4 TiB',
      status: 'fresh',
      statusBadge: undefined,
    })

    const all = makeDisplay(freshReading)
    expect(all).toMatchObject({
      label: 'All configured disks',
      compactLabel: 'All disks',
      percentText: '75% free',
      bytesText: '3 TiB / 4 TiB',
    })
  })
})

describe('WebGPU 3D wall reservoir (AQ-177)', () => {
  it.each([
    [1440, 900, false, 7.8],
    [874, 402, false, 10.75],
    [402, 874, true, undefined],
  ])('mounts flush inside the lower-left front glass clear of zoom controls and thermometer at %i × %i', (width, height, narrow, halfWidth) => {
    const aspect = width / height
    const layout = glassEnclosureLayout(narrow, WATER_SURFACE_Y, halfWidth)
    const glass = createGlassEnclosure({ surfaceY: WATER_SURFACE_Y })
    glass.setLayout(narrow, halfWidth)

    const reservoir = createWallReservoir()
    reservoir.setLayout(layout, aspect, height)
    reservoir.setDisplay(makeDisplay())

    const frontGlass = glass.group.getObjectByName('FrontClearGlass')!
    const bounds = new THREE.Box3().setFromObject(reservoir.body)
    expect(bounds.max.z).toBeCloseTo(frontGlass.getWorldPosition(new THREE.Vector3()).z, 2)
    expect(bounds.min.z).toBeGreaterThan(layout.backZ)
    expect(bounds.min.x).toBeGreaterThan(-layout.halfWidth)
    expect(bounds.max.x).toBeLessThan(layout.halfWidth)
    expect(bounds.min.y).toBeGreaterThan(layout.bottomY)
    expect(bounds.max.y).toBeLessThan(layout.surfaceY)

    // The recessed digital screen faces the viewer and sits inside the bezel housing.
    const screenBounds = new THREE.Box3().setFromObject(reservoir.screen)
    expect(reservoir.screen.getWorldDirection(new THREE.Vector3()).z).toBeCloseTo(1)
    expect(bounds.containsBox(screenBounds)).toBe(true)
    expect(reservoir.screen.visible).toBe(true)
    expect(reservoir.screen.material.depthTest).toBe(true)
    glass.dispose()

    const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, aspect)
    camera.position.set(0, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_DISTANCE_M)
    camera.updateMatrixWorld()

    const center = bounds.getCenter(new THREE.Vector3())
    const overview = center.clone().project(camera)
    expect(overview.x).toBeLessThan(-0.45)

    const obstacle = reservoir.labelObstacle(camera, width, height)!
    expect(obstacle.x).toBeGreaterThan(0)
    expect(obstacle.x + obstacle.width).toBeLessThan(width * 0.45)
    // Stays cleanly above the bottom-left zoom controls and well below the top-left thermometer.
    const zoomTopY = height - (height <= 540 ? 52 : 68)
    const thermometerClearY = height <= 540 ? 125 : 230
    expect(obstacle.y + obstacle.height).toBeLessThan(zoomTopY)
    expect(obstacle.y).toBeGreaterThan(thermometerClearY)

    // Raycast hit & hover/tap inspection brighten the readout without shifting layout bounds.
    const hitRay = new THREE.Ray(camera.position, center.clone().sub(camera.position).normalize())
    expect(reservoir.hit(hitRay)).toBe(true)
    expect(reservoir.hit(new THREE.Ray(camera.position, new THREE.Vector3(0, 0, -1)))).toBe(false)

    const restBrightness = reservoir.screen.material.color.r
    expect(reservoir.inspect(true)).toBe(true)
    expect(reservoir.inspect(true)).toBe(false)
    expect(reservoir.screen.material.color.r).toBeGreaterThan(restBrightness)
    expect(reservoir.labelObstacle(camera, width, height)).toEqual(obstacle)

    // Responds to camera zoom in true 3D world space without drifting its glass mount.
    const mountPosition = reservoir.group.position.clone()
    camera.position.z -= 2
    camera.updateMatrixWorld()
    expect(center.clone().project(camera).x).toBeLessThan(overview.x)
    expect(reservoir.group.position).toEqual(mountPosition)

    // Clearing display hides the fixture, rejects hits, and restores rest backlight.
    reservoir.setDisplay(undefined)
    expect(reservoir.group.visible).toBe(false)
    expect(reservoir.hit(hitRay)).toBe(false)
    expect(reservoir.screen.material.color.r).toBeCloseTo(restBrightness)
  })

  it('maps internal RODI fluid column and meniscus height accurately across percentages', () => {
    const reservoir = createWallReservoir()
    reservoir.setLayout(glassEnclosureLayout(false, WATER_SURFACE_Y), 1.6, 900)

    for (const percent of [25, 50, 75, 100]) {
      reservoir.setDisplay(makeDisplay({ ...freshReading, availablePercent: percent }))
      const expectedHeight = (percent / 100) * RESERVOIR_CHAMBER_HEIGHT
      expect(reservoir.water.visible).toBe(true)
      expect(reservoir.meniscus.visible).toBe(true)
      expect(reservoir.water.scale.y).toBeCloseTo(expectedHeight, 5)
      expect(reservoir.meniscus.position.y).toBeCloseTo(RESERVOIR_CHAMBER_BOTTOM_Y + expectedHeight, 5)
    }

    // Measured 0% free renders an honestly empty chamber with 0% free text.
    fillText.mockClear()
    reservoir.setDisplay(makeDisplay({ ...freshReading, availableBytes: '0', availablePercent: 0 }))
    expect(reservoir.water.visible).toBe(false)
    expect(reservoir.meniscus.visible).toBe(false)
    expect(fillText.mock.calls.map(args => args[0])).toEqual(expect.arrayContaining(['0% free', 'All disks']))
  })

  it('keeps the chamber honestly empty on unavailable and shows muted amber status on stale', () => {
    const reservoir = createWallReservoir()
    reservoir.setLayout(glassEnclosureLayout(false, WATER_SURFACE_Y), 1.6, 900)

    reservoir.setDisplay(makeDisplay(freshReading))
    const freshColorHex = reservoir.water.material.color.getHex()
    reservoir.advance(0.4, false)
    expect(reservoir.meniscus.rotation.z).not.toBe(0)

    // Pausing freezes the meniscus phase cleanly.
    const pausedAngle = reservoir.meniscus.rotation.z
    reservoir.advance(0.4, true)
    expect(reservoir.meniscus.rotation.z).toBe(pausedAngle)

    // Stale preserves the measured level with muted amber shading and explicit STALE badge.
    fillText.mockClear()
    reservoir.setDisplay(makeDisplay({
      ...freshReading,
      scopeId: 'media',
      status: 'stale',
      availablePercent: 40,
      message: 'Disk telemetry could not be refreshed.',
    }, { scope: 'media' }))
    expect(reservoir.water.visible).toBe(true)
    expect(reservoir.meniscus.visible).toBe(true)
    expect(reservoir.water.scale.y).toBeCloseTo(0.4 * RESERVOIR_CHAMBER_HEIGHT, 5)
    expect(reservoir.water.material.color.getHex()).not.toBe(freshColorHex)
    expect(reservoir.meniscus.rotation.z).toBe(0)
    reservoir.advance(0.4, false)
    expect(reservoir.meniscus.rotation.z).toBe(0)
    expect(fillText.mock.calls.map(args => args[0])).toEqual(
      expect.arrayContaining(['40% free', 'STALE', 'Media pool', '3 TiB / 4 TiB']),
    )

    // Unavailable empties the chamber completely (no fake fluid column!) and displays UNAVAILABLE.
    fillText.mockClear()
    reservoir.setDisplay(makeDisplay({
      scopeId: 'media',
      status: 'unavailable',
      message: 'The selected disk is unavailable.',
    }, { scope: 'media' }))
    expect(reservoir.group.visible).toBe(true)
    expect(reservoir.water.visible).toBe(false)
    expect(reservoir.meniscus.visible).toBe(false)
    expect(reservoir.water.scale.y).toBe(0)
    const renderedLabels = fillText.mock.calls.map(args => String(args[0]))
    expect(renderedLabels).toEqual(['UNAVAILABLE', 'Media pool'])
    expect(renderedLabels.some(text => text.includes('%'))).toBe(false)
  })

  it('hides the 3D fixture for Hidden scope, unconfigured all-disks, and signed-out sessions', () => {
    const reservoir = createWallReservoir()
    for (const hiddenDisplay of [
      makeDisplay(freshReading, { scope: DISK_RESERVOIR_HIDDEN }),
      makeDisplay(freshReading, { scope: DISK_RESERVOIR_ALL, sources: [] }),
      makeDisplay(freshReading, { enabled: false }),
    ]) {
      reservoir.setDisplay(makeDisplay(freshReading))
      expect(reservoir.group.visible).toBe(true)
      reservoir.setDisplay(hiddenDisplay)
      expect(reservoir.group.visible).toBe(false)
      expect(reservoir.water.visible).toBe(false)
    }
  })
})
