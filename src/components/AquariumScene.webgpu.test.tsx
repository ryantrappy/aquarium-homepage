// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AquariumScene } from './AquariumScene'
import type { DiskReservoirState } from './DiskReservoir'
import type { EquipmentKind } from '../lib/equipment-inspection'
import type { SceneStatus } from '../rendering/scene/aquarium'

const { init, start, stop, release, setDiskReservoir, setWallHeater, setInspectedEquipment, onEquipmentTap, getEquipmentBounds } = vi.hoisted(() => ({
  init: vi.fn(), start: vi.fn(), stop: vi.fn(), release: vi.fn(), setDiskReservoir: vi.fn(), setWallHeater: vi.fn(), setInspectedEquipment: vi.fn(),
  onEquipmentTap: vi.fn<(listener?: (kind: EquipmentKind) => void) => void>(), getEquipmentBounds: vi.fn(),
}))
vi.mock('../rendering/scene/webgpu', () => ({ createReefWebGPU: init }))
vi.mock('../rendering/scene/aquarium', () => ({ createAquarium: start }))

let root: Root
let host: HTMLDivElement
const canvas = () => host.querySelector('canvas')!
const device = { dispose: release }
const services = [{ id: 'a', fishId: 'yellow-tang', name: 'Photos', url: 'https://photos.example.test', isExample: false }]

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  Object.defineProperty(navigator, 'gpu', { value: {}, configurable: true })
  vi.clearAllMocks()
  init.mockResolvedValue(device)
  start.mockImplementation((_canvas, _overlay, _services, _paused, status: (s: SceneStatus) => void) => {
    status('ready')
    return { update: vi.fn(), dispose: stop, setDiskReservoir, setWallHeater, onEquipmentTap, getEquipmentBounds, setInspectedEquipment }
  })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  Reflect.deleteProperty(navigator, 'gpu')
  history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function mount() {
  await act(async () => root.render(<AquariumScene services={services} paused />))
}

it('mounts the native backend and replaces the canvas once after device loss', async () => {
  await mount()
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
  const first = canvas()
  expect(first.dataset.renderer).toBe('webgpu')
  expect(start.mock.calls[0][9]).toBe(device)
  expect(start.mock.calls[0][10]).toBe('standard')
  const lost = init.mock.calls[0][1]
  await act(async () => lost())
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
  expect(stop).toHaveBeenCalledOnce()
  expect(canvas()).not.toBe(first)
  expect(canvas().dataset.renderer).toBe('webgl')
  expect(start.mock.calls[1].slice(2,4)).toEqual([services, true])
  await act(async () => lost())
  expect(start).toHaveBeenCalledTimes(2)
  expect(init).toHaveBeenCalledOnce()
})

it('falls back to the existing WebGL aquarium if adapter initialization rejects', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  init.mockRejectedValueOnce(new Error('No adapter'))
  await mount()
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
  expect(canvas()).not.toBe(init.mock.calls[0][0])
  expect(canvas().dataset.renderer).toBe('webgl')
  expect(start.mock.calls[0][9]).toBeUndefined()
  expect(start.mock.calls[0][10]).toBe('standard')
})

it.each(['unavailable', 'forced'])('skips WebGPU initialization for %s WebGL', async mode => {
  if (mode === 'forced') history.replaceState(null, '', '/?renderer=webgl')
  else Reflect.deleteProperty(navigator, 'gpu')
  await mount()
  await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  expect(init).not.toHaveBeenCalled()
  expect(canvas().dataset.renderer).toBe('webgl')
})

it('releases a device that completes after unmount without starting the scene', async () => {
  let finish!: (gpu: typeof device) => void
  init.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  await mount()
  await vi.waitFor(() => expect(init).toHaveBeenCalledOnce())
  await act(async () => root.render(null))
  await act(async () => finish(device))
  expect(release).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
})

it('renders the 3D WebGPU reservoir with sr-only DOM text and restores the 2D fallback on WebGL', async () => {
  const reservoir: DiskReservoirState = {
    enabled: true,
    scope: 'media',
    sources: [{ id: 'media', label: 'Media pool' }],
    reading: {
      scopeId: 'media',
      status: 'fresh',
      totalBytes: String(4n * 1024n ** 4n),
      availableBytes: String(3n * 1024n ** 4n),
      availablePercent: 75,
      observedAt: '2026-12-26T16:00:00.000Z',
    },
    select: vi.fn(),
  }

  await act(async () => root.render(<AquariumScene services={services} paused diskReservoir={reservoir} />))
  await vi.waitFor(() => expect(setDiskReservoir).toHaveBeenCalledTimes(1))
  expect(setDiskReservoir).toHaveBeenLastCalledWith(expect.objectContaining({
    compactLabel: 'Media pool',
    fillRatio: 0.75,
    percentText: '75% free',
  }))
  expect(host.querySelector('.disk-reservoir')).toBeNull()
  expect(host.querySelector('.reservoir-chamber')).toBeNull()
  expect(host.querySelector('section.sr-only[aria-label="Disk capacity top-off reservoir"]')?.textContent).toContain('75% free')

  // Switching to Hidden or ending private access clears the 3D reservoir cleanly.
  await act(async () => root.render(<AquariumScene services={services} paused diskReservoir={{ ...reservoir, scope: ':hidden' }} />))
  expect(setDiskReservoir).toHaveBeenLastCalledWith(undefined)
  expect(host.querySelector('section.sr-only[aria-label="Disk capacity top-off reservoir"]')).toBeNull()

  await act(async () => root.render(<AquariumScene services={services} paused diskReservoir={reservoir} />))
  await act(async () => root.render(<AquariumScene services={services} paused diskReservoir={undefined} />))
  expect(setDiskReservoir).toHaveBeenLastCalledWith(undefined)

  // Device loss falls back to WebGL and restores the unchanged 2D DiskReservoir overlay.
  await act(async () => root.render(<AquariumScene services={services} paused diskReservoir={reservoir} />))
  const callsBeforeFallback = setDiskReservoir.mock.calls.length
  const lost = init.mock.calls[0][1]
  await act(async () => lost())
  await vi.waitFor(() => expect(canvas().dataset.renderer).toBe('webgl'))
  expect(setDiskReservoir).toHaveBeenCalledTimes(callsBeforeFallback)
  expect(host.querySelector('.disk-reservoir')).not.toBeNull()
  expect(host.querySelector('.reservoir-chamber')).not.toBeNull()
})

it('renders the 3D heater in WebGPU with sr-only status and restores the 2D thermometer on WebGL fallback (AQ-176)', async () => {
  const reading = {
    status: 'fresh' as const,
    sensorId: 'coretemp.0:package-id-0',
    chip: 'coretemp' as const,
    label: 'Package id 0',
    value: 47.5,
    unit: '°C' as const,
    observedAt: '2026-12-26T18:00:00.000Z',
    ageMs: 120,
  }
  await act(async () => {
    root.render(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="front"
        thermometerSensorId="coretemp.0:package-id-0"
        thermometerReading={reading}
      />,
    )
  })
  await vi.waitFor(() => expect(setWallHeater).toHaveBeenCalled())
  expect(setWallHeater).toHaveBeenLastCalledWith(
    expect.objectContaining({
      placement: 'front',
      thermalState: 'cool',
      digits: '47.5°C',
      sensorLabel: 'PACKAGE ID 0',
    }),
  )
  // Flat 2D DOM/SVG thermometer is hidden on WebGPU while accessible screen-reader live text stays present.
  expect(host.querySelector('.aquarium-thermometer')).toBeNull()
  expect(host.querySelector('.thermometer-lcd-svg')).toBeNull()
  const srThermometer = host.querySelector<HTMLElement>('section.sr-only[aria-label="Aquarium CPU thermometer"]')
  expect(srThermometer).not.toBeNull()
  expect(srThermometer?.dataset.inScene).toBe('true')
  expect(srThermometer?.textContent).toContain('47.5°C')

  // Switching to side glass updates the 3D heater placement.
  await act(async () => {
    root.render(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="side"
        thermometerSensorId="coretemp.0:package-id-0"
        thermometerReading={reading}
      />,
    )
  })
  expect(setWallHeater).toHaveBeenLastCalledWith(expect.objectContaining({ placement: 'side' }))

  // Entering Zen mode hides the 3D wall heater telemetry widget cleanly and exiting restores it (AQ-238).
  await act(async () => {
    root.render(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="side"
        thermometerSensorId="coretemp.0:package-id-0"
        thermometerReading={reading}
        zenMode
      />,
    )
  })
  expect(setWallHeater).toHaveBeenLastCalledWith(undefined)

  await act(async () => {
    root.render(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="side"
        thermometerSensorId="coretemp.0:package-id-0"
        thermometerReading={reading}
        zenMode={false}
      />,
    )
  })
  expect(setWallHeater).toHaveBeenLastCalledWith(expect.objectContaining({ placement: 'side' }))

  // Hiding (or unauthenticated private-only gating passing placement='hidden') clears 3D heater and sr-only status.
  await act(async () => {
    root.render(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="hidden"
        thermometerSensorId="coretemp.0:package-id-0"
        thermometerReading={undefined}
      />,
    )
  })
  expect(setWallHeater).toHaveBeenLastCalledWith(undefined)
  expect(host.querySelector('[aria-label="Aquarium CPU thermometer"]')).toBeNull()

  // Re-enable and lose WebGPU device -> falls back to unchanged 2D WebGL thermometer overlay.
  await act(async () => {
    root.render(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="front"
        thermometerSensorId="coretemp.0:package-id-0"
        thermometerReading={reading}
      />,
    )
  })
  const lost = init.mock.calls[0][1]
  await act(async () => lost())
  await vi.waitFor(() => expect(canvas().dataset.renderer).toBe('webgl'))
  const fallback2d = host.querySelector<HTMLElement>('.aquarium-thermometer')
  expect(fallback2d).not.toBeNull()
  expect(fallback2d?.dataset.placement).toBe('front')
  expect(fallback2d?.querySelector('.thermometer-lcd-svg')).not.toBeNull()
  expect(fallback2d?.querySelector('.thermometer-metal-block')).not.toBeNull()
})

it('inspects configured equipment during Pause and restores keyboard focus on Escape', async () => {
  getEquipmentBounds.mockImplementation(kind => kind === 'heater' && ({ x: 25, y: 40, width: 30, height: 96 }))
  const onOpenEquipmentSettings = vi.fn()
  await act(async () => root.render(
    <AquariumScene services={services} paused thermometerPlacement="front" onOpenEquipmentSettings={onOpenEquipmentSettings} />,
  ))
  const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Inspect heater thermometer"]')!
  expect(trigger).not.toBeNull()
  const tap = onEquipmentTap.mock.lastCall![0]!
  await act(async () => tap('heater'))
  const dialog = host.querySelector<HTMLElement>('.equipment-inspection')!
  expect(dialog.textContent).toContain('coretemp.0:package-id-0')
  expect(dialog.textContent).toContain('Unavailable')
  expect(dialog.querySelectorAll('dd')).toHaveLength(2)
  expect(dialog.querySelector('h3')).toBe(document.activeElement)
  expect(setInspectedEquipment).toHaveBeenLastCalledWith('heater')

  await act(async () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))
  expect(host.querySelector('.equipment-inspection')).toBeNull()
  expect(document.activeElement).toBe(trigger)
  await act(async () => trigger.click())
  const settings = host.querySelector<HTMLButtonElement>('.equipment-inspection button.quiet-button')!
  await act(async () => settings.click())
  expect(onOpenEquipmentSettings).toHaveBeenCalledExactlyOnceWith('heater', trigger)
  expect(host.querySelector('.equipment-inspection')).toBeNull()
})

it('anchors a lower reservoir popover above the projected gauge', async () => {
  getEquipmentBounds.mockImplementation(kind => kind === 'reservoir' && ({ x: 20, y: 248, width: 78, height: 94 }))
  const diskReservoir: DiskReservoirState = {
    enabled: true, scope: 'media', sources: [{ id: 'media', label: 'Media disk' }], reading: undefined, select: vi.fn(),
  }
  await act(async () => root.render(
    <AquariumScene services={services} paused diskReservoir={diskReservoir} onOpenEquipmentSettings={vi.fn()} />,
  ))
  await act(async () => onEquipmentTap.mock.lastCall![0]!('reservoir'))
  const panel = host.querySelector<HTMLElement>('.equipment-inspection')!
  expect(panel.getAttribute('data-above')).toBe('true')
  expect(panel.style.getPropertyValue('--equipment-top')).toBe('248px')
})

it('removes the inspector under Zen, private access loss or the WebGL renderer', async () => {
  getEquipmentBounds.mockReturnValue({ x: 30, y: 40, width: 30, height: 96 })
  const privateProps = { services, paused: true, thermometerPlacement: 'front', onOpenEquipmentSettings: vi.fn() } as const
  await act(async () => root.render(<AquariumScene {...privateProps} />))
  await act(async () => onEquipmentTap.mock.lastCall![0]!('heater'))
  expect(host.querySelector('.equipment-inspection')).not.toBeNull()
  await act(async () => root.render(<AquariumScene {...privateProps} zenMode />))
  expect(host.querySelector('.equipment-focus-controls')).toBeNull()

  await act(async () => root.render(<AquariumScene {...privateProps} />))
  await act(async () => onEquipmentTap.mock.lastCall![0]!('heater'))
  await act(async () => root.render(<AquariumScene services={services} paused thermometerPlacement="hidden" />))
  expect(host.querySelector('.equipment-inspection')).toBeNull()
  expect(host.querySelector('.equipment-focus-controls')).toBeNull()

  const lost = init.mock.calls[0][1]
  await act(async () => lost())
  await act(async () => root.render(<AquariumScene {...privateProps} />))
  expect(canvas().dataset.renderer).toBe('webgl')
  expect(host.querySelector('.equipment-focus-controls')).toBeNull()
})
