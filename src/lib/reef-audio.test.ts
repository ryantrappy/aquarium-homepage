// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AUDIO_FADE_DURATION_SECONDS,
  AUDIO_HABITAT_TRANSITION_SECONDS,
  DEFAULT_REEF_AUDIO_PREFS,
  DEFAULT_REEF_AUDIO_VOLUME,
  HABITAT_AUDIO_PROFILES,
  REEF_AUDIO_PREFS_STORAGE_KEY,
  createReefAudioEngine,
  isWebAudioSupported,
  normalizeReefAudioVolume,
  readReefAudioPrefs,
  volumeToMasterGain,
  writeReefAudioPrefs,
} from './reef-audio'

type MockAudioParam = {
  value: number
  setValueAtTime: ReturnType<typeof vi.fn>
  linearRampToValueAtTime: ReturnType<typeof vi.fn>
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
  cancelScheduledValues: ReturnType<typeof vi.fn>
}

function createMockAudioParam(initialValue = 0): MockAudioParam {
  const param: MockAudioParam = {
    value: initialValue,
    setValueAtTime: vi.fn((value: number) => { param.value = value }),
    linearRampToValueAtTime: vi.fn((value: number) => { param.value = value }),
    exponentialRampToValueAtTime: vi.fn((value: number) => { param.value = value }),
    cancelScheduledValues: vi.fn(),
  }
  return param
}

type MockGainNode = {
  gain: MockAudioParam
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
}

type MockBiquadFilterNode = {
  type: BiquadFilterType
  frequency: MockAudioParam
  Q: MockAudioParam
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
}

type MockOscillatorNode = {
  type: OscillatorType
  frequency: MockAudioParam
  onended: (() => void) | null
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

type MockBufferSourceNode = {
  buffer: AudioBuffer | null
  loop: boolean
  onended: (() => void) | null
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

type MockAudioContextInstance = {
  sampleRate: number
  currentTime: number
  state: AudioContextState
  destination: { kind: 'destination' }
  gains: MockGainNode[]
  filters: MockBiquadFilterNode[]
  oscillators: MockOscillatorNode[]
  bufferSources: MockBufferSourceNode[]
  buffers: Array<{ length: number; sampleRate: number; duration: number; data: Float32Array }>
  createGain: ReturnType<typeof vi.fn>
  createBiquadFilter: ReturnType<typeof vi.fn>
  createOscillator: ReturnType<typeof vi.fn>
  createBufferSource: ReturnType<typeof vi.fn>
  createBuffer: ReturnType<typeof vi.fn>
  resume: ReturnType<typeof vi.fn>
  suspend: ReturnType<typeof vi.fn>
  close: ReturnType<typeof vi.fn>
}

function createMockAudioContext(initialState: AudioContextState = 'running'): MockAudioContextInstance {
  const instance: MockAudioContextInstance = {
    sampleRate: 8000,
    currentTime: 10,
    state: initialState,
    destination: { kind: 'destination' },
    gains: [],
    filters: [],
    oscillators: [],
    bufferSources: [],
    buffers: [],
    createGain: vi.fn(() => {
      const node: MockGainNode = {
        gain: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      }
      instance.gains.push(node)
      return node
    }),
    createBiquadFilter: vi.fn(() => {
      const node: MockBiquadFilterNode = {
        type: 'lowpass',
        frequency: createMockAudioParam(350),
        Q: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      }
      instance.filters.push(node)
      return node
    }),
    createOscillator: vi.fn(() => {
      const node: MockOscillatorNode = {
        type: 'sine',
        frequency: createMockAudioParam(440),
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }
      instance.oscillators.push(node)
      return node
    }),
    createBufferSource: vi.fn(() => {
      const node: MockBufferSourceNode = {
        buffer: null,
        loop: false,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }
      instance.bufferSources.push(node)
      return node
    }),
    createBuffer: vi.fn((_channels: number, length: number, sampleRate: number) => {
      const data = new Float32Array(length)
      const record = { length, sampleRate, duration: length / sampleRate, data }
      instance.buffers.push(record)
      return {
        length,
        sampleRate,
        duration: record.duration,
        getChannelData: () => data,
      }
    }),
    resume: vi.fn(async () => { instance.state = 'running' }),
    suspend: vi.fn(async () => { instance.state = 'suspended' }),
    close: vi.fn(async () => { instance.state = 'closed' }),
  }
  return instance
}

function createMockDocument(initialHidden = false) {
  const listeners = new Set<() => void>()
  const doc = {
    hidden: initialHidden,
    addEventListener: vi.fn((event: string, listener: EventListenerOrEventListenerObject) => {
      if (event === 'visibilitychange' && typeof listener === 'function') listeners.add(listener as () => void)
    }),
    removeEventListener: vi.fn((event: string, listener: EventListenerOrEventListenerObject) => {
      if (event === 'visibilitychange' && typeof listener === 'function') listeners.delete(listener as () => void)
    }),
    setHidden(next: boolean) {
      doc.hidden = next
      listeners.forEach((listener) => listener())
    },
    listenerCount: () => listeners.size,
  }
  return doc
}

describe('reef-audio preferences and helpers (AQ-181)', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('defaults strictly off with a comfortable ambient volume and sanitizes invalid stored values', () => {
    expect(readReefAudioPrefs()).toEqual(DEFAULT_REEF_AUDIO_PREFS)
    expect(DEFAULT_REEF_AUDIO_PREFS.enabled).toBe(false)

    window.localStorage.setItem(REEF_AUDIO_PREFS_STORAGE_KEY, '{not-json')
    expect(readReefAudioPrefs()).toEqual(DEFAULT_REEF_AUDIO_PREFS)

    window.localStorage.setItem(REEF_AUDIO_PREFS_STORAGE_KEY, JSON.stringify({ enabled: 'yes', volume: 2.5 }))
    expect(readReefAudioPrefs()).toEqual({ enabled: false, volume: 1 })

    expect(normalizeReefAudioVolume(-0.4)).toBe(0)
    expect(normalizeReefAudioVolume(1.8)).toBe(1)
    expect(normalizeReefAudioVolume(Number.NaN)).toBe(DEFAULT_REEF_AUDIO_VOLUME)
  })

  it('persists and restores opted-in audio preferences safely', () => {
    writeReefAudioPrefs({ enabled: true, volume: 0.72 })
    expect(readReefAudioPrefs()).toEqual({ enabled: true, volume: 0.72 })

    writeReefAudioPrefs({ enabled: false, volume: 0.35 })
    expect(readReefAudioPrefs()).toEqual({ enabled: false, volume: 0.35 })

    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readReefAudioPrefs()).toEqual(DEFAULT_REEF_AUDIO_PREFS)
    expect(() => writeReefAudioPrefs({ enabled: true, volume: 0.5 })).not.toThrow()
  })
})

describe('createReefAudioEngine (AQ-181)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('never instantiates AudioContext until explicit user opt-in', () => {
    const doc = createMockDocument(false)
    const createAudioContext = vi.fn(() => createMockAudioContext() as unknown as AudioContext)
    const engine = createReefAudioEngine({ createAudioContext, documentRef: doc })

    expect(engine.isEnabled()).toBe(false)
    expect(engine.isInitialized()).toBe(false)
    expect(engine.isAudible()).toBe(false)

    engine.setVolume(0.8)
    engine.setPaused(true)
    engine.setPaused(false)
    engine.setReducedMotion(true)
    engine.setReducedMotion(false)
    doc.setHidden(true)
    doc.setHidden(false)
    engine.playFeedCue()
    engine.playStartleCue()
    vi.advanceTimersByTime(15_000)

    expect(createAudioContext).not.toHaveBeenCalled()
    expect(engine.isInitialized()).toBe(false)

    engine.dispose()
    expect(createAudioContext).not.toHaveBeenCalled()
    expect(doc.listenerCount()).toBe(0)
  })

  it('builds procedural filtration, surface shimmer, and bubble layers and ramps master gain smoothly', () => {
    const mockCtx = createMockAudioContext('suspended')
    const doc = createMockDocument(false)
    let seed = 0.25
    const deterministicRandom = () => {
      seed = (seed * 16807) % 1
      return seed
    }

    const engine = createReefAudioEngine({
      createAudioContext: () => mockCtx as unknown as AudioContext,
      documentRef: doc,
      random: deterministicRandom,
    })

    expect(engine.setEnabled(true)).toBe(true)
    expect(engine.isInitialized()).toBe(true)
    expect(engine.isEnabled()).toBe(true)
    expect(engine.isAudible()).toBe(true)
    expect(mockCtx.resume).toHaveBeenCalledTimes(1)

    // Master gain is the 2nd GainNode (mixBus -> masterGain -> destination).
    const masterGain = mockCtx.gains[1]
    const expectedGain = volumeToMasterGain(DEFAULT_REEF_AUDIO_VOLUME)
    expect(masterGain.connect).toHaveBeenCalledWith(mockCtx.destination)
    expect(masterGain.gain.cancelScheduledValues).toHaveBeenCalledWith(10)
    expect(masterGain.gain.setValueAtTime).toHaveBeenCalledWith(0, 10)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      expectedGain,
      10 + AUDIO_FADE_DURATION_SECONDS,
    )

    // Procedural buffers: brown noise (filtration) + pink noise (shimmer), finite & bounded.
    expect(mockCtx.buffers).toHaveLength(2)
    for (const buf of mockCtx.buffers) {
      let maxAbs = 0
      for (let i = 0; i < buf.data.length; i++) {
        expect(Number.isFinite(buf.data[i])).toBe(true)
        maxAbs = Math.max(maxAbs, Math.abs(buf.data[i]))
      }
      expect(maxAbs).toBeGreaterThan(0.1)
      expect(maxAbs).toBeLessThanOrEqual(0.9)
    }

    // Filtration lowpass (85-220 Hz) and surface shimmer bandpass (900-2400 Hz).
    const filtrationLowpass = mockCtx.filters.find((f) => f.type === 'lowpass' && f.frequency.value >= 85 && f.frequency.value <= 220)
    const shimmerBandpass = mockCtx.filters.find((f) => f.type === 'bandpass' && f.frequency.value >= 900 && f.frequency.value <= 2400)
    expect(filtrationLowpass).toBeDefined()
    expect(shimmerBandpass).toBeDefined()

    // Advancing timers emits sparse upward-chirped sine bubble pops and cleans them up on end.
    const initialOscCount = mockCtx.oscillators.length
    vi.advanceTimersByTime(7000)
    expect(mockCtx.oscillators.length).toBeGreaterThan(initialOscCount)
    const bubbleOsc = mockCtx.oscillators[initialOscCount]
    expect(bubbleOsc.type).toBe('sine')
    expect(bubbleOsc.frequency.setValueAtTime).toHaveBeenCalled()
    expect(bubbleOsc.frequency.exponentialRampToValueAtTime).toHaveBeenCalled()
    const [startFreq] = bubbleOsc.frequency.setValueAtTime.mock.calls[0]
    const [endFreq] = bubbleOsc.frequency.exponentialRampToValueAtTime.mock.calls[0]
    expect(startFreq).toBeGreaterThanOrEqual(280)
    expect(endFreq).toBeGreaterThan(startFreq)

    bubbleOsc.onended?.()
    expect(bubbleOsc.disconnect).toHaveBeenCalled()

    // Live volume update ramps smoothly to the new perceptual gain.
    mockCtx.currentTime = 12
    engine.setVolume(0.8)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      volumeToMasterGain(0.8),
      expect.closeTo(12.06, 5),
    )

    engine.dispose()
  })

  it('fades smoothly to silence and suspends on Pause, reduced-motion, and visibilitychange, resuming cleanly', () => {
    const mockCtx = createMockAudioContext('running')
    const doc = createMockDocument(false)
    const engine = createReefAudioEngine({
      createAudioContext: () => mockCtx as unknown as AudioContext,
      documentRef: doc,
      random: () => 0.5,
    })

    engine.setEnabled(true)
    const masterGain = mockCtx.gains[1]
    const target = volumeToMasterGain(DEFAULT_REEF_AUDIO_VOLUME)

    // 1. Pause fades to 0 over ~200 ms and suspends AudioContext after fade.
    mockCtx.currentTime = 15
    engine.setPaused(true)
    expect(engine.isAudible()).toBe(false)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      15 + AUDIO_FADE_DURATION_SECONDS,
    )
    const oscBeforePauseWait = mockCtx.oscillators.length
    vi.advanceTimersByTime(300)
    expect(mockCtx.suspend).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(10_000)
    expect(mockCtx.oscillators.length).toBe(oscBeforePauseWait)

    // Unpause resumes AudioContext and ramps back smoothly.
    mockCtx.currentTime = 20
    engine.setPaused(false)
    expect(engine.isAudible()).toBe(true)
    expect(mockCtx.resume).toHaveBeenCalledTimes(1)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      target,
      20 + AUDIO_FADE_DURATION_SECONDS,
    )

    // 2. Tab visibility hidden fades to 0 and suspends.
    mockCtx.currentTime = 25
    doc.setHidden(true)
    expect(engine.isAudible()).toBe(false)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      25 + AUDIO_FADE_DURATION_SECONDS,
    )
    vi.advanceTimersByTime(300)
    expect(mockCtx.suspend).toHaveBeenCalledTimes(2)

    // Returning visible resumes cleanly.
    mockCtx.currentTime = 30
    doc.setHidden(false)
    expect(engine.isAudible()).toBe(true)
    expect(mockCtx.resume).toHaveBeenCalledTimes(2)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      target,
      30 + AUDIO_FADE_DURATION_SECONDS,
    )

    // 3. System prefers-reduced-motion pauses audio smoothly.
    mockCtx.currentTime = 35
    engine.setReducedMotion(true)
    expect(engine.isAudible()).toBe(false)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      35 + AUDIO_FADE_DURATION_SECONDS,
    )
    vi.advanceTimersByTime(300)
    expect(mockCtx.suspend).toHaveBeenCalledTimes(3)

    // Clearing reduced-motion fades back in.
    mockCtx.currentTime = 40
    engine.setReducedMotion(false)
    expect(engine.isAudible()).toBe(true)
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      target,
      40 + AUDIO_FADE_DURATION_SECONDS,
    )

    engine.dispose()
  })

  it('plays subtle feed droplet and fish startle cues only while active and unmuted', () => {
    const mockCtx = createMockAudioContext('running')
    const doc = createMockDocument(false)
    const engine = createReefAudioEngine({
      createAudioContext: () => mockCtx as unknown as AudioContext,
      documentRef: doc,
      random: () => 0.4,
    })

    engine.setEnabled(true)

    const oscBeforeFeed = mockCtx.oscillators.length
    const bufBeforeFeed = mockCtx.bufferSources.length
    engine.playFeedCue()
    expect(mockCtx.oscillators.length).toBe(oscBeforeFeed + 3)
    expect(mockCtx.bufferSources.length).toBe(bufBeforeFeed + 1)

    const bufBeforeStartle = mockCtx.bufferSources.length
    const filterBeforeStartle = mockCtx.filters.length
    engine.playStartleCue()
    expect(mockCtx.bufferSources.length).toBe(bufBeforeStartle + 1)
    expect(mockCtx.filters.length).toBe(filterBeforeStartle + 1)
    expect(mockCtx.filters[filterBeforeStartle].frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      210,
      expect.any(Number),
    )

    // Suspended while paused -> event cues must stay silent no-ops.
    engine.setPaused(true)
    const oscPaused = mockCtx.oscillators.length
    const bufPaused = mockCtx.bufferSources.length
    engine.playFeedCue()
    engine.playStartleCue()
    expect(mockCtx.oscillators.length).toBe(oscPaused)
    expect(mockCtx.bufferSources.length).toBe(bufPaused)

    // Muted -> event cues stay silent no-ops.
    engine.setPaused(false)
    engine.setEnabled(false)
    engine.playFeedCue()
    engine.playStartleCue()
    expect(mockCtx.oscillators.length).toBe(oscPaused)
    expect(mockCtx.bufferSources.length).toBe(bufPaused)

    engine.dispose()
  })

  it('disconnects all nodes, stops active sources, removes listeners, and closes AudioContext on dispose', () => {
    const mockCtx = createMockAudioContext('running')
    const doc = createMockDocument(false)
    const engine = createReefAudioEngine({
      createAudioContext: () => mockCtx as unknown as AudioContext,
      documentRef: doc,
      random: () => 0.3,
    })

    engine.setEnabled(true)
    engine.playFeedCue()
    engine.playStartleCue()

    expect(doc.listenerCount()).toBe(1)
    engine.dispose()

    expect(doc.listenerCount()).toBe(0)
    expect(mockCtx.close).toHaveBeenCalledTimes(1)
    expect(engine.isInitialized()).toBe(false)
    expect(engine.isEnabled()).toBe(false)
    for (const source of mockCtx.bufferSources) {
      expect(source.stop).toHaveBeenCalled()
      expect(source.disconnect).toHaveBeenCalled()
    }
    for (const osc of mockCtx.oscillators) {
      expect(osc.stop).toHaveBeenCalled()
      expect(osc.disconnect).toHaveBeenCalled()
    }
    for (const gain of mockCtx.gains) {
      expect(gain.disconnect).toHaveBeenCalled()
    }
    for (const filter of mockCtx.filters) {
      expect(filter.disconnect).toHaveBeenCalled()
    }

    // Subsequent calls after dispose are safe no-ops.
    expect(engine.setEnabled(true)).toBe(false)
    engine.playFeedCue()
    engine.playStartleCue()
    engine.dispose()
    expect(mockCtx.close).toHaveBeenCalledTimes(1)
  })

  it('falls back gracefully when neither AudioContext nor webkitAudioContext is available', () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)

    expect(isWebAudioSupported()).toBe(false)
    const doc = createMockDocument(false)
    const engine = createReefAudioEngine({ documentRef: doc })

    expect(engine.isSupported()).toBe(false)
    expect(engine.setEnabled(true)).toBe(false)
    expect(engine.isEnabled()).toBe(false)
    expect(engine.isInitialized()).toBe(false)
    expect(() => {
      engine.setVolume(0.75)
      engine.setPaused(true)
      engine.setReducedMotion(true)
      doc.setHidden(true)
      engine.playFeedCue()
      engine.playStartleCue()
      engine.dispose()
    }).not.toThrow()
  })

  it('supports webkitAudioContext fallback and handles AudioContext constructor failure cleanly', () => {
    const webkitCtx = createMockAudioContext('running')
    const WebkitCtor = vi.fn(function WebkitAudioContextMock() { return webkitCtx })
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', WebkitCtor)

    expect(isWebAudioSupported()).toBe(true)
    const engine = createReefAudioEngine({ documentRef: createMockDocument(false) })
    expect(engine.setEnabled(true)).toBe(true)
    expect(WebkitCtor).toHaveBeenCalledTimes(1)
    engine.dispose()

    const failingEngine = createReefAudioEngine({
      createAudioContext: () => { throw new Error('Audio hardware unavailable') },
      documentRef: createMockDocument(false),
    })
    expect(failingEngine.setEnabled(true)).toBe(false)
    expect(failingEngine.isSupported()).toBe(false)
    expect(failingEngine.isInitialized()).toBe(false)
    failingEngine.dispose()
  })

  it('morphs smoothly between reef filtration/bubbles and calm Rio Negro blackwater stream & canopy drips (AQ-218)', () => {
    const mockCtx = createMockAudioContext('running')
    const createAudioContext = vi.fn(() => mockCtx as unknown as AudioContext)
    const doc = createMockDocument(false)
    const engine = createReefAudioEngine({
      createAudioContext,
      documentRef: doc,
      random: () => 0.4,
    })

    // Switching habitat before user opt-in never instantiates AudioContext.
    expect(engine.getHabitatPreset()).toBe('reef')
    engine.setHabitatPreset('rio-negro')
    expect(engine.getHabitatPreset()).toBe('rio-negro')
    expect(createAudioContext).not.toHaveBeenCalled()

    // Opting in while in Rio Negro initializes directly to the laminar blackwater profile.
    expect(engine.setEnabled(true)).toBe(true)
    const rnProfile = HABITAT_AUDIO_PROFILES['rio-negro']
    const streamFilter = mockCtx.filters.find((f) => f.type === 'lowpass' && f.frequency.value === rnProfile.filtrationCutoffHz)
    const shimmerFilter = mockCtx.filters.find((f) => f.type === 'bandpass' && f.frequency.value === rnProfile.shimmerBandpassHz)
    expect(streamFilter).toBeDefined()
    expect(shimmerFilter).toBeDefined()

    // Advancing timers in Rio Negro emits higher-pitched delicate canopy water drips (690+ Hz).
    const oscBeforeDrip = mockCtx.oscillators.length
    vi.advanceTimersByTime(8000)
    expect(mockCtx.oscillators.length).toBeGreaterThan(oscBeforeDrip)
    const dripOsc = mockCtx.oscillators[oscBeforeDrip]
    const [dripStartFreq] = dripOsc.frequency.setValueAtTime.mock.calls[0]
    const [dripEndFreq] = dripOsc.frequency.exponentialRampToValueAtTime.mock.calls[0]
    expect(dripStartFreq).toBeGreaterThanOrEqual(690)
    expect(dripEndFreq).toBeGreaterThan(dripStartFreq)

    // Switching back to Marine Reef smoothly ramps filter targets over AUDIO_HABITAT_TRANSITION_SECONDS.
    mockCtx.currentTime = 24
    engine.setHabitatPreset('reef')
    expect(engine.getHabitatPreset()).toBe('reef')
    expect(streamFilter!.frequency.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      HABITAT_AUDIO_PROFILES.reef.filtrationCutoffHz,
      expect.closeTo(24 + AUDIO_HABITAT_TRANSITION_SECONDS, 5),
    )
    expect(shimmerFilter!.frequency.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      HABITAT_AUDIO_PROFILES.reef.shimmerBandpassHz,
      expect.closeTo(24 + AUDIO_HABITAT_TRANSITION_SECONDS, 5),
    )

    engine.dispose()
  })
})
