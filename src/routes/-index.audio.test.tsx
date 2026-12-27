// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_REEF_AUDIO_VOLUME,
  REEF_AUDIO_PREFS_STORAGE_KEY,
  readReefAudioPrefs,
  volumeToMasterGain,
  writeReefAudioPrefs,
} from '../lib/reef-audio'
import { ReefHome } from './index'

const sceneHooks = vi.hoisted(() => ({
  onFeedDropped: undefined as (() => void) | undefined,
  onFishActivated: undefined as ((serviceId: string) => void) | undefined,
  lastFeedSignal: 0,
}))

vi.mock('../components/AquariumScene', () => ({
  AquariumScene: (props: {
    feedSignal?: number
    onFeedDropped?: () => void
    onFishActivated?: (serviceId: string) => void
  }) => {
    sceneHooks.onFeedDropped = props.onFeedDropped
    sceneHooks.onFishActivated = props.onFishActivated
    if ((props.feedSignal ?? 0) !== sceneHooks.lastFeedSignal) {
      sceneHooks.lastFeedSignal = props.feedSignal ?? 0
      queueMicrotask(() => props.onFeedDropped?.())
    }
    return <section className="aquarium-scene mock-scene" />
  },
}))

vi.mock('../components/DiskReservoir', () => ({
  useDiskReservoir: () => ({}),
  DiskReservoir: () => null,
  DiskReservoirSettings: () => null,
}))

vi.mock('../components/NetworkPump', () => ({
  useNetworkPump: () => ({}),
  NetworkPump: () => null,
  NetworkPumpSettings: () => null,
}))

vi.mock('../lib/thermometer-settings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/thermometer-settings')>()
  return {
    ...actual,
    startCpuTemperaturePolling: () => () => undefined,
  }
})

vi.mock('../lib/useAuth', () => ({
  useAuth: () => ({
    authStatus: { authEnabled: false, readOnly: false, authenticated: true, canEdit: true },
    authLoaded: true,
  }),
}))

vi.mock('../lib/useServices', () => ({
  useServices: () => ({
    services: [
      { id: 'home', name: 'Home', url: 'https://home.example.test', fishId: 'ocellaris-clownfish', isExample: false },
    ],
    isLoaded: true,
    loadError: undefined,
    retryLoad: vi.fn(async () => undefined),
    addService: vi.fn(async () => undefined),
    updateService: vi.fn(async () => undefined),
    deleteService: vi.fn(async () => undefined),
    importServices: vi.fn(async () => undefined),
    resetServices: vi.fn(async () => undefined),
  }),
}))

type MockParam = {
  value: number
  setValueAtTime: ReturnType<typeof vi.fn>
  linearRampToValueAtTime: ReturnType<typeof vi.fn>
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
  cancelScheduledValues: ReturnType<typeof vi.fn>
}

function makeParam(initial = 0): MockParam {
  const param: MockParam = {
    value: initial,
    setValueAtTime: vi.fn((v: number) => { param.value = v }),
    linearRampToValueAtTime: vi.fn((v: number) => { param.value = v }),
    exponentialRampToValueAtTime: vi.fn((v: number) => { param.value = v }),
    cancelScheduledValues: vi.fn(),
  }
  return param
}

type FakeAudioContext = {
  sampleRate: number
  currentTime: number
  state: AudioContextState
  destination: object
  gains: Array<{ gain: MockParam; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }>
  oscillators: Array<{ type: OscillatorType; frequency: MockParam; onended: (() => void) | null; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }>
  bufferSources: Array<{ buffer: AudioBuffer | null; loop: boolean; onended: (() => void) | null; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }>
  createGain: ReturnType<typeof vi.fn>
  createBiquadFilter: ReturnType<typeof vi.fn>
  createOscillator: ReturnType<typeof vi.fn>
  createBufferSource: ReturnType<typeof vi.fn>
  createBuffer: ReturnType<typeof vi.fn>
  resume: ReturnType<typeof vi.fn>
  suspend: ReturnType<typeof vi.fn>
  close: ReturnType<typeof vi.fn>
}

function installFakeAudioContext() {
  const instances: FakeAudioContext[] = []
  const AudioContextMock = vi.fn(function AudioContextCtor() {
    const ctx: FakeAudioContext = {
      sampleRate: 8000,
      currentTime: 5,
      state: 'running',
      destination: {},
      gains: [],
      oscillators: [],
      bufferSources: [],
      createGain: vi.fn(() => {
        const node = { gain: makeParam(1), connect: vi.fn(), disconnect: vi.fn() }
        ctx.gains.push(node)
        return node
      }),
      createBiquadFilter: vi.fn(() => ({
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(350),
        Q: makeParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      })),
      createOscillator: vi.fn(() => {
        const node = {
          type: 'sine' as OscillatorType,
          frequency: makeParam(440),
          onended: null,
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
        ctx.oscillators.push(node)
        return node
      }),
      createBufferSource: vi.fn(() => {
        const node = {
          buffer: null,
          loop: false,
          onended: null,
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
        ctx.bufferSources.push(node)
        return node
      }),
      createBuffer: vi.fn((_ch: number, length: number, sampleRate: number) => {
        const data = new Float32Array(length)
        return { length, sampleRate, duration: length / sampleRate, getChannelData: () => data }
      }),
      resume: vi.fn(async () => { ctx.state = 'running' }),
      suspend: vi.fn(async () => { ctx.state = 'suspended' }),
      close: vi.fn(async () => { ctx.state = 'closed' }),
    }
    instances.push(ctx)
    return ctx
  })
  vi.stubGlobal('AudioContext', AudioContextMock)
  vi.stubGlobal('webkitAudioContext', undefined)
  return { AudioContextMock, instances }
}

let container: HTMLDivElement | undefined
let root: Root | undefined

async function mountHome() {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root!.render(<ReefHome />)
  })
  return container
}

async function unmountHome() {
  if (root) {
    await act(async () => { root!.unmount() })
  }
  container?.remove()
  root = undefined
  container = undefined
}

function setRangeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  sceneHooks.lastFeedSignal = 0
  sceneHooks.onFeedDropped = undefined
  sceneHooks.onFishActivated = undefined
  window.localStorage.clear()
  if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = vi.fn()
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModalMock() { this.setAttribute('open', '') }
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function closeMock() { this.removeAttribute('open') }
  }
})

afterEach(async () => {
  await unmountHome()
  window.localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ReefHome opt-in ambient reef audio UI & lifecycle (AQ-181)', () => {
  it('stays strictly off on SSR and fresh mount with zero AudioContext instantiation until opt-in', async () => {
    const { AudioContextMock, instances } = installFakeAudioContext()

    // Even if localStorage was enabled, SSR HTML renders muted/unpressed (zero hydration #418).
    writeReefAudioPrefs({ enabled: true, volume: 0.7 })
    const ssrHtml = renderToString(<ReefHome />)
    expect(ssrHtml).toContain('data-audio-control="toolbar-toggle"')
    expect(ssrHtml).toContain('aria-pressed="false"')
    expect(AudioContextMock).not.toHaveBeenCalled()

    // Fresh visitor with empty localStorage: clicking Feed/Pause/Settings never creates AudioContext.
    window.localStorage.clear()
    const view = await mountHome()
    const soundBtn = view.querySelector<HTMLButtonElement>('[data-audio-control="toolbar-toggle"]')!
    expect(soundBtn.getAttribute('aria-pressed')).toBe('false')
    expect(AudioContextMock).not.toHaveBeenCalled()

    await act(async () => {
      view.querySelector<HTMLButtonElement>('.feed-control')!.click()
      sceneHooks.onFishActivated?.('home')
    })
    expect(AudioContextMock).not.toHaveBeenCalled()

    // Explicit opt-in via compact Sound button creates AudioContext, ramps gain, and persists.
    await act(async () => { soundBtn.click() })
    expect(AudioContextMock).toHaveBeenCalledTimes(1)
    expect(soundBtn.getAttribute('aria-pressed')).toBe('true')
    expect(soundBtn.classList.contains('is-active')).toBe(true)
    expect(readReefAudioPrefs()).toEqual({ enabled: true, volume: DEFAULT_REEF_AUDIO_VOLUME })

    const ctx = instances[0]
    const masterGain = ctx.gains[1]
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      volumeToMasterGain(DEFAULT_REEF_AUDIO_VOLUME),
      expect.any(Number),
    )

    // Interactive feed & startle cues emit transient sound nodes when enabled & unpaused.
    const oscBeforeFeed = ctx.oscillators.length
    await act(async () => { sceneHooks.onFeedDropped?.() })
    expect(ctx.oscillators.length).toBeGreaterThan(oscBeforeFeed)

    const bufBeforeStartle = ctx.bufferSources.length
    await act(async () => { sceneHooks.onFishActivated?.('home') })
    expect(ctx.bufferSources.length).toBe(bufBeforeStartle + 1)

    // Pause smoothly fades audio to 0 and marks the control suspended.
    const pauseBtn = view.querySelector<HTMLButtonElement>('button[aria-label="Pause fish movement"]')!
    await act(async () => { pauseBtn.click() })
    expect(soundBtn.classList.contains('is-suspended')).toBe(true)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, expect.any(Number))

    // Unmuting / muting persists enabled=false and fades to 0.
    await act(async () => { soundBtn.click() })
    expect(soundBtn.getAttribute('aria-pressed')).toBe('false')
    expect(readReefAudioPrefs()).toEqual({ enabled: false, volume: DEFAULT_REEF_AUDIO_VOLUME })

    // Unmount closes AudioContext cleanly.
    await unmountHome()
    expect(ctx.close).toHaveBeenCalledTimes(1)
  })

  it('allows opting in via the Settings volume slider without premature AudioContext creation', async () => {
    const { AudioContextMock, instances } = installFakeAudioContext()
    const view = await mountHome()

    // Open Settings modal — still no AudioContext created!
    const settingsBtn = view.querySelector<HTMLButtonElement>('button[aria-label="Service settings"]')!
    await act(async () => { settingsBtn.click() })
    expect(AudioContextMock).not.toHaveBeenCalled()

    const slider = view.querySelector<HTMLInputElement>('.audio-volume-slider')!
    expect(slider.value).toBe('50')

    // Dragging the volume slider > 0 opts in, starts audio, and persists preference.
    await act(async () => { setRangeValue(slider, '80') })
    expect(AudioContextMock).toHaveBeenCalledTimes(1)
    expect(readReefAudioPrefs()).toEqual({ enabled: true, volume: 0.8 })
    expect(instances[0].gains[1].gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      volumeToMasterGain(0.8),
      expect.any(Number),
    )
  })

  it('stays gracefully armed on reload when previously enabled and resumes cleanly on the next explicit click', async () => {
    const { AudioContextMock, instances } = installFakeAudioContext()
    window.localStorage.setItem(REEF_AUDIO_PREFS_STORAGE_KEY, JSON.stringify({ enabled: true, volume: 0.65 }))

    const view = await mountHome()
    const soundBtn = view.querySelector<HTMLButtonElement>('[data-audio-control="toolbar-toggle"]')!

    // Never auto-starts AudioContext on mount (zero autoplay warnings).
    expect(AudioContextMock).not.toHaveBeenCalled()
    expect(soundBtn.getAttribute('aria-pressed')).toBe('false')
    expect(soundBtn.classList.contains('is-armed')).toBe(true)

    // Clicking the Sound button directly activates sound cleanly (does not double-toggle off).
    await act(async () => { soundBtn.click() })
    expect(AudioContextMock).toHaveBeenCalledTimes(1)
    expect(soundBtn.getAttribute('aria-pressed')).toBe('true')
    expect(soundBtn.classList.contains('is-armed')).toBe(false)
    expect(instances[0].gains[1].gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      volumeToMasterGain(0.65),
      expect.any(Number),
    )
  })

  it('resumes previously enabled armed sound on any explicit page click and fades on reduced-motion', async () => {
    const { AudioContextMock, instances } = installFakeAudioContext()
    let reducedMatches = false
    const reducedListeners = new Set<() => void>()
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      get matches() {
        return query.includes('prefers-reduced-motion') ? reducedMatches : false
      },
      media: query,
      onchange: null,
      addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') reducedListeners.add(listener as () => void)
      },
      removeEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') reducedListeners.delete(listener as () => void)
      },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    }) as unknown as MediaQueryList)

    window.localStorage.setItem(REEF_AUDIO_PREFS_STORAGE_KEY, JSON.stringify({ enabled: true, volume: 0.6 }))

    const view = await mountHome()
    const soundBtn = view.querySelector<HTMLButtonElement>('[data-audio-control="toolbar-toggle"]')!
    expect(AudioContextMock).not.toHaveBeenCalled()
    expect(soundBtn.classList.contains('is-armed')).toBe(true)

    // Clicking the aquarium canvas resumes the armed soundscape inside a real user gesture.
    const scene = view.querySelector<HTMLElement>('.mock-scene')!
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(AudioContextMock).toHaveBeenCalledTimes(1)
    expect(soundBtn.getAttribute('aria-pressed')).toBe('true')
    expect(soundBtn.classList.contains('is-active')).toBe(true)

    // System prefers-reduced-motion fades audio smoothly to 0.
    reducedMatches = true
    await act(async () => {
      reducedListeners.forEach((listener) => listener())
    })
    expect(soundBtn.classList.contains('is-suspended')).toBe(true)
    expect(instances[0].gains[1].gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, expect.any(Number))
  })

  it('gracefully disables audio controls when Web Audio API is absent', async () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)

    const view = await mountHome()
    const soundBtn = view.querySelector<HTMLButtonElement>('[data-audio-control="toolbar-toggle"]')!
    expect(soundBtn.disabled).toBe(true)
    expect(soundBtn.getAttribute('aria-label')).toBe('Ambient reef sound unavailable')
  })
})
