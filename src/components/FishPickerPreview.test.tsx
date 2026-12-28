// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getFishById } from '../lib/fish'
import type { mountFishPreview } from '../rendering/scene/fish-preview'
import { FishPickerPreview } from './FishPickerPreview'

const fake = vi.hoisted(() => ({
  createCache: vi.fn(),
  mount: vi.fn<typeof mountFishPreview>(),
}))

vi.mock('../rendering/scene/fish-preview', () => ({
  createFishPreviewCache: fake.createCache,
  mountFishPreview: fake.mount,
}))

let root: Root
let container: HTMLDivElement
let inView: () => void
let motion: MediaQueryList

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) {
      inView = () => { callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver) }
    }
    observe() {}
    disconnect() {}
  })
  motion = Object.assign(new EventTarget(), { matches: false }) as MediaQueryList
  vi.spyOn(window, 'matchMedia').mockReturnValue(motion)
  container = document.createElement('div')
  root = createRoot(container)
  fake.mount.mockReset()
  fake.createCache.mockReset()
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function show(id: string) {
  await act(async () => root.render(<FishPickerPreview fish={getFishById(id)!} count={0} />))
}

async function prepare() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(150)
    await vi.dynamicImportSettled()
  })
}

function thumbnail() {
  return container.querySelector('img')!
}

describe('fish picker preview', () => {
  it('loads only once in view, disposes on species change and unmount, and retains compressed cache', async () => {
    const clown = { dispose: vi.fn(), rotate: vi.fn(), setSpinning: vi.fn() }
    const tang = { dispose: vi.fn(), rotate: vi.fn(), setSpinning: vi.fn() }
    fake.mount.mockImplementation((_host, id, _cache, status) => {
      status('ready')
      return id === 'ocellaris-clownfish' ? clown : tang
    })
    fake.createCache.mockReturnValue(vi.fn())

    await show('ocellaris-clownfish')
    await prepare()
    expect(fake.mount).not.toHaveBeenCalled()
    expect(thumbnail().hidden).toBe(false)
    await act(async () => inView())
    await prepare()
    expect(thumbnail().hidden).toBe(true)
    expect(fake.mount.mock.calls[0][1]).toBe('ocellaris-clownfish')
    const turn = container.querySelector<HTMLButtonElement>('[aria-label="Turn fish left"]')!
    await act(async () => turn.click())
    expect(clown.rotate).toHaveBeenCalledWith(-Math.PI / 6)
    expect(clown.setSpinning).toHaveBeenCalledWith(false)

    await show('yellow-tang')
    expect(clown.dispose).toHaveBeenCalledTimes(1)
    expect(thumbnail().getAttribute('src')).toBe('/fish/yellow-tang.webp')
    expect(thumbnail().hidden).toBe(false)
    await prepare()
    expect(fake.mount.mock.calls[1][1]).toBe('yellow-tang')
    expect(fake.mount.mock.calls[0][2]).toBe(fake.mount.mock.calls[1][2])
    expect(fake.createCache).toHaveBeenCalledTimes(1)
    expect(thumbnail().hidden).toBe(true)
    await act(async () => root.render(null))
    expect(tang.dispose).toHaveBeenCalledTimes(1)
  })

  it('uses the thumbnail with reduced motion, permits manual viewing and returns to it on a preference change', async () => {
    Object.defineProperty(motion, 'matches', { value: true, configurable: true })
    const dispose = vi.fn()
    fake.mount.mockImplementation((_host, _id, _cache, status) => {
      status('ready')
      return { dispose, rotate: vi.fn(), setSpinning: vi.fn() }
    })
    await show('firefish')
    await act(async () => inView())
    await prepare()
    expect(fake.mount).not.toHaveBeenCalled()
    expect(thumbnail().hidden).toBe(false)

    await act(async () => container.querySelector('button')!.click())
    await prepare()
    expect(fake.mount.mock.calls[0][4]).toBe(false)
    expect(thumbnail().hidden).toBe(true)
    expect(container.textContent).not.toContain('Auto-rotate')

    await act(async () => container.querySelector('button')!.click())
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(thumbnail().hidden).toBe(false)

    function changeMotion(matches: boolean) {
      Object.defineProperty(motion, 'matches', { value: matches, configurable: true })
      motion.dispatchEvent(Object.assign(new Event('change'), { matches }))
    }
    await act(async () => changeMotion(false))
    await prepare()
    expect(fake.mount.mock.calls[1][4]).toBe(true)
    expect(thumbnail().hidden).toBe(true)
    await act(async () => changeMotion(true))
    expect(dispose).toHaveBeenCalledTimes(2)
    expect(thumbnail().hidden).toBe(false)
  })

  it('keeps the same thumbnail when the 3D context is unavailable', async () => {
    fake.mount.mockImplementation((_host, _id, _cache, status) => {
      status('unavailable')
      return { dispose: vi.fn(), rotate: vi.fn(), setSpinning: vi.fn() }
    })
    await show('firefish')
    await act(async () => inView())
    await prepare()
    expect(fake.mount).toHaveBeenCalledTimes(1)
    expect(thumbnail().hidden).toBe(false)
    expect(thumbnail().getAttribute('src')).toBe('/fish/firefish.webp')
    expect(container.querySelector('.fish-picker-controls')).toBeNull()
  })
})
