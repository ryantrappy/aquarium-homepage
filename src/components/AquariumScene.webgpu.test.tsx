// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AquariumScene } from './AquariumScene'
import type { DiskReservoirState } from './DiskReservoir'
import type { SceneStatus } from '../rendering/scene/aquarium'

const { init, start, stop, release, setDiskReservoir } = vi.hoisted(() => ({
  init: vi.fn(), start: vi.fn(), stop: vi.fn(), release: vi.fn(), setDiskReservoir: vi.fn(),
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
    return { update: vi.fn(), dispose: stop, setDiskReservoir }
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
  expect(start.mock.calls[0].at(-1)).toBe(device)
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
  expect(start.mock.calls[0].at(-1)).toBeUndefined()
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
  expect(host.querySelector('section.sr-only')?.textContent).toContain('75% free')

  // Switching to Hidden or ending private access clears the 3D reservoir cleanly.
  await act(async () => root.render(<AquariumScene services={services} paused diskReservoir={{ ...reservoir, scope: ':hidden' }} />))
  expect(setDiskReservoir).toHaveBeenLastCalledWith(undefined)
  expect(host.querySelector('section.sr-only')).toBeNull()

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
