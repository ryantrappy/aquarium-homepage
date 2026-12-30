/**
 * Opt-in procedural Web Audio ambient aquarium soundscape (AQ-181, AQ-218).
 *
 * Synthesizes all acoustic layers purely with Web Audio API nodes and
 * generated noise buffers (zero external audio files), adapting smoothly
 * between habitats:
 *
 * Marine Reef (`'reef'`):
 *  1. Soft underwater filtration / sump hum (low-passed brown noise + warm
 *     sub-octave water resonance with slow LFO breathing).
 *  2. Delicate surface shimmer / trickle (LFO-modulated band-passed pink noise).
 *  3. Occasional rising micro-bubble pops (sparse upward-chirped sine envelopes).
 *
 * Rio Negro Blackwater (`'rio-negro'`):
 *  1. Calm laminar river-channel current glide (broader, softer low-passed brown
 *     noise with subdued resonance, removing mechanical sump hum).
 *  2. Warm flooded-forest stream hush gliding past submerged roots (lower-band
 *     pink noise with unhurried LFO drift).
 *  3. Sparse overhanging igapó canopy water drips (soft crystalline droplets).
 *
 * Plus interactive event cues (droplet plink on food drops and faint water-swish
 * on startle). Audio is strictly off by default and never instantiates or resumes
 * an AudioContext until the user explicitly opts in.
 */

import { DEFAULT_HABITAT_PRESET, type HabitatPreset } from './habitat-preset'

export const REEF_AUDIO_PREFS_STORAGE_KEY = 'reef-control:ambient-audio'
export const DEFAULT_REEF_AUDIO_VOLUME = 0.5
export const AUDIO_FADE_DURATION_SECONDS = 0.2
export const AUDIO_VOLUME_RAMP_SECONDS = 0.06
export const AUDIO_HABITAT_TRANSITION_SECONDS = 0.35
export const MAX_MASTER_GAIN = 0.55

export type HabitatAudioProfile = Readonly<{
  filtrationCutoffHz: number
  filtrationQ: number
  filtrationLfoHz: number
  filtrationLfoDepthHz: number
  filtrationGain: number
  resonanceFreqAHz: number
  resonanceFreqBHz: number
  resonanceGainA: number
  resonanceGainB: number
  shimmerBandpassHz: number
  shimmerQ: number
  shimmerSoftenHz: number
  shimmerFreqLfoHz: number
  shimmerFreqLfoDepthHz: number
  shimmerGain: number
  shimmerAmpLfoHz: number
  shimmerAmpLfoDepth: number
}>

export const HABITAT_AUDIO_PROFILES: Readonly<Record<HabitatPreset, HabitatAudioProfile>> = Object.freeze({
  reef: Object.freeze({
    filtrationCutoffHz: 155,
    filtrationQ: 0.75,
    filtrationLfoHz: 0.07,
    filtrationLfoDepthHz: 26,
    filtrationGain: 0.52,
    resonanceFreqAHz: 62,
    resonanceFreqBHz: 93,
    resonanceGainA: 0.045,
    resonanceGainB: 0.022,
    shimmerBandpassHz: 1520,
    shimmerQ: 1.2,
    shimmerSoftenHz: 2800,
    shimmerFreqLfoHz: 0.11,
    shimmerFreqLfoDepthHz: 340,
    shimmerGain: 0.095,
    shimmerAmpLfoHz: 0.16,
    shimmerAmpLfoDepth: 0.036,
  }),
  'rio-negro': Object.freeze({
    filtrationCutoffHz: 235,
    filtrationQ: 0.52,
    filtrationLfoHz: 0.042,
    filtrationLfoDepthHz: 18,
    filtrationGain: 0.38,
    resonanceFreqAHz: 54,
    resonanceFreqBHz: 81,
    resonanceGainA: 0.014,
    resonanceGainB: 0.008,
    shimmerBandpassHz: 860,
    shimmerQ: 0.92,
    shimmerSoftenHz: 1850,
    shimmerFreqLfoHz: 0.065,
    shimmerFreqLfoDepthHz: 165,
    shimmerGain: 0.145,
    shimmerAmpLfoHz: 0.09,
    shimmerAmpLfoDepth: 0.028,
  }),
})

export type ReefAudioPrefs = {
  enabled: boolean
  volume: number
}

export const DEFAULT_REEF_AUDIO_PREFS: ReefAudioPrefs = {
  enabled: false,
  volume: DEFAULT_REEF_AUDIO_VOLUME,
}

export type AudioContextConstructor = new () => AudioContext

export type VisibilityDocumentLike = Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>

export type ReefAudioEngineOptions = {
  createAudioContext?: () => AudioContext | null
  fadeDurationSeconds?: number
  random?: () => number
  documentRef?: VisibilityDocumentLike | null
  habitatPreset?: HabitatPreset
}

export type ReefAudioEngine = {
  isSupported(): boolean
  isInitialized(): boolean
  isEnabled(): boolean
  isAudible(): boolean
  getVolume(): number
  getTargetGain(): number
  getHabitatPreset(): HabitatPreset
  isRainShowerEnabled?(): boolean
  setEnabled(enabled: boolean): boolean
  setVolume(volume: number): void
  setHabitatPreset(preset: HabitatPreset): void
  setRainShower?(enabled: boolean): void
  setPaused(paused: boolean): void
  setReducedMotion(reduced: boolean): void
  setHidden(hidden: boolean): void
  playFeedCue(): void
  playStartleCue(): void
  dispose(): void
}

type GlobalWithWebkitAudio = typeof globalThis & {
  webkitAudioContext?: AudioContextConstructor
}

/** Clamps volume to [0, 1] rounded to whole-percent precision; falls back on non-finite input. */
export function normalizeReefAudioVolume(value: unknown, fallback = DEFAULT_REEF_AUDIO_VOLUME): number {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return fallback
  const clamped = Math.min(1, Math.max(0, numeric))
  return Math.round(clamped * 100) / 100
}

/** Maps linear UI slider volume [0, 1] to a gentle perceptual master gain [0, MAX_MASTER_GAIN]. */
export function volumeToMasterGain(volume: number): number {
  const normalized = normalizeReefAudioVolume(volume, 0)
  if (normalized <= 0) return 0
  return Math.pow(normalized, 1.6) * MAX_MASTER_GAIN
}

/** SSR-safe localStorage read; defaults to disabled at comfortable ambient volume. */
export function readReefAudioPrefs(): ReefAudioPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_REEF_AUDIO_PREFS }
  try {
    const raw = window.localStorage.getItem(REEF_AUDIO_PREFS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_REEF_AUDIO_PREFS }
    const parsed = JSON.parse(raw) as Partial<ReefAudioPrefs> | null
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_REEF_AUDIO_PREFS }
    return {
      enabled: parsed.enabled === true,
      volume: normalizeReefAudioVolume(parsed.volume, DEFAULT_REEF_AUDIO_VOLUME),
    }
  } catch {
    return { ...DEFAULT_REEF_AUDIO_PREFS }
  }
}

/** SSR-safe localStorage write; ignores private-mode / quota errors. */
export function writeReefAudioPrefs(prefs: ReefAudioPrefs): void {
  if (typeof window === 'undefined') return
  try {
    const normalized: ReefAudioPrefs = {
      enabled: Boolean(prefs.enabled),
      volume: normalizeReefAudioVolume(prefs.volume, DEFAULT_REEF_AUDIO_VOLUME),
    }
    window.localStorage.setItem(REEF_AUDIO_PREFS_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // Private-mode / disabled storage must not break audio controls or settings.
  }
}

export function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof globalThis === 'undefined') return null
  const scope = globalThis as GlobalWithWebkitAudio
  if (typeof scope.AudioContext === 'function') return scope.AudioContext
  if (typeof scope.webkitAudioContext === 'function') return scope.webkitAudioContext
  return null
}

export function isWebAudioSupported(): boolean {
  return getAudioContextConstructor() !== null
}

function createCrossfadedNoiseBuffer(
  ctx: AudioContext,
  durationSeconds: number,
  generateSamples: (count: number) => Float32Array,
): AudioBuffer {
  const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100
  const length = Math.max(64, Math.round(sampleRate * durationSeconds))
  const fadeSamples = Math.min(Math.floor(length * 0.12), Math.max(8, Math.round(sampleRate * 0.3)))
  const raw = generateSamples(length + fadeSamples)

  let peak = 0
  for (let i = 0; i < raw.length; i++) {
    const abs = Math.abs(raw[i])
    if (abs > peak) peak = abs
  }
  const scale = peak > 0.0001 ? 0.85 / peak : 1

  const buffer = ctx.createBuffer(1, length, sampleRate)
  const channel = buffer.getChannelData(0)

  for (let i = 0; i < length; i++) {
    if (i < fadeSamples) {
      const weight = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeSamples)
      channel[i] = (raw[i] * weight + raw[length + i] * (1 - weight)) * scale
    } else {
      channel[i] = raw[i] * scale
    }
  }
  return buffer
}

function createBrownNoiseBuffer(ctx: AudioContext, random: () => number): AudioBuffer {
  return createCrossfadedNoiseBuffer(ctx, 4, (count) => {
    const out = new Float32Array(count)
    let last = 0
    for (let i = 0; i < count; i++) {
      const white = random() * 2 - 1
      last = (last + 0.025 * white) / 1.025
      out[i] = last
    }
    return out
  })
}

function createPinkNoiseBuffer(ctx: AudioContext, random: () => number): AudioBuffer {
  return createCrossfadedNoiseBuffer(ctx, 4, (count) => {
    const out = new Float32Array(count)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    let b4 = 0
    let b5 = 0
    let b6 = 0
    for (let i = 0; i < count; i++) {
      const white = random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
      b6 = white * 0.115926
    }
    return out
  })
}

function safeDisconnect(node: { disconnect?: () => void } | null | undefined): void {
  if (!node || typeof node.disconnect !== 'function') return
  try {
    node.disconnect()
  } catch {
    // Node may already be disconnected.
  }
}

function safeStop(node: { stop?: () => void } | null | undefined): void {
  if (!node || typeof node.stop !== 'function') return
  try {
    node.stop()
  } catch {
    // Source may already be stopped.
  }
}

type TransientEntry = {
  sources: Array<{ stop?: () => void; disconnect?: () => void }>
  nodes: Array<{ disconnect?: () => void }>
}

export function createReefAudioEngine(options: ReefAudioEngineOptions = {}): ReefAudioEngine {
  const fadeDurationSeconds = options.fadeDurationSeconds ?? AUDIO_FADE_DURATION_SECONDS
  const random = options.random ?? Math.random
  const doc = options.documentRef === undefined
    ? (typeof document !== 'undefined' ? document : null)
    : options.documentRef

  const instantiateContext = options.createAudioContext ?? (() => {
    const Ctor = getAudioContextConstructor()
    return Ctor ? new Ctor() : null
  })

  let enabled = false
  let volume = DEFAULT_REEF_AUDIO_VOLUME
  let habitatPreset: HabitatPreset = options.habitatPreset ?? DEFAULT_HABITAT_PRESET
  let rainShowerEnabled = false
  let paused = false
  let reducedMotion = false
  let hidden = Boolean(doc?.hidden)
  let disposed = false
  let initFailed = false

  let ctx: AudioContext | null = null
  let masterGain: GainNode | null = null
  let mixBus: GainNode | null = null
  let pinkBuffer: AudioBuffer | null = null
  let persistentSources: Array<{ stop?: () => void; disconnect?: () => void }> = []
  let persistentNodes: Array<{ disconnect?: () => void }> = []
  let tunableNodes: {
    filtrationFilter: BiquadFilterNode
    filtrationLfo: OscillatorNode
    filtrationLfoGain: GainNode
    filtrationGain: GainNode
    resonanceOscA: OscillatorNode
    resonanceOscB: OscillatorNode
    resonanceGainA: GainNode
    resonanceGainB: GainNode
    shimmerFilter: BiquadFilterNode
    shimmerSoften: BiquadFilterNode
    shimmerFreqLfo: OscillatorNode
    shimmerFreqLfoGain: GainNode
    shimmerGain: GainNode
    shimmerAmpLfo: OscillatorNode
    shimmerAmpLfoGain: GainNode
    rainGain: GainNode
  } | null = null
  const activeTransients = new Set<TransientEntry>()

  let bubbleTimer: ReturnType<typeof setTimeout> | undefined
  let suspendTimer: ReturnType<typeof setTimeout> | undefined
  let lastTargetGain = 0

  function supported(): boolean {
    if (initFailed) return false
    if (options.createAudioContext) return true
    return isWebAudioSupported()
  }

  function shouldPlay(): boolean {
    return !disposed && enabled && !paused && !reducedMotion && !hidden && volume > 0
  }

  function computeTargetGain(): number {
    return shouldPlay() ? volumeToMasterGain(volume) : 0
  }

  function clearBubbleTimer(): void {
    if (bubbleTimer !== undefined) {
      clearTimeout(bubbleTimer)
      bubbleTimer = undefined
    }
  }

  function clearSuspendTimer(): void {
    if (suspendTimer !== undefined) {
      clearTimeout(suspendTimer)
      suspendTimer = undefined
    }
  }

  function registerTransient(entry: TransientEntry, primarySource: AudioScheduledSourceNode): void {
    activeTransients.add(entry)
    primarySource.onended = () => {
      activeTransients.delete(entry)
      for (const source of entry.sources) safeDisconnect(source)
      for (const node of entry.nodes) safeDisconnect(node)
    }
  }

  function emitBubblePop(delaySeconds = 0, gainScale = 1): void {
    if (disposed || !ctx || !mixBus || !shouldPlay()) return
    const now = ctx.currentTime + delaySeconds
    const osc = ctx.createOscillator()
    const env = ctx.createGain()

    const startFreq = 285 + random() * 90 // ~320 Hz center
    const endFreq = 700 + random() * 180 // ~780 Hz center
    const duration = 0.03 + random() * 0.012 // ~35 ms center
    const peak = (0.045 + random() * 0.03) * gainScale

    osc.type = 'sine'
    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration)

    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.012)

    osc.connect(env)
    env.connect(mixBus)

    const entry: TransientEntry = { sources: [osc], nodes: [env] }
    registerTransient(entry, osc)

    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  function emitCanopyDrip(delaySeconds = 0, gainScale = 1): void {
    if (disposed || !ctx || !mixBus || !shouldPlay()) return
    const now = ctx.currentTime + delaySeconds
    const osc = ctx.createOscillator()
    const env = ctx.createGain()

    // Calm flooded-forest water droplet falling from overhanging igapó foliage.
    const startFreq = 690 + random() * 240
    const endFreq = 1280 + random() * 440
    const duration = 0.026 + random() * 0.012
    const peak = (0.032 + random() * 0.022) * gainScale

    osc.type = 'sine'
    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration)

    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.016)

    osc.connect(env)
    env.connect(mixBus)

    const entry: TransientEntry = { sources: [osc], nodes: [env] }
    registerTransient(entry, osc)

    osc.start(now)
    osc.stop(now + duration + 0.024)
  }

  function scheduleNextBubble(): void {
    clearBubbleTimer()
    if (disposed || !ctx || !shouldPlay()) return
    const isBlackwater = habitatPreset === 'rio-negro'
    const delayMs = rainShowerEnabled
      ? 420 + Math.round(random() * 680)
      : isBlackwater
        ? 2900 + Math.round(random() * 4600)
        : 1900 + Math.round(random() * 4200)
    bubbleTimer = setTimeout(() => {
      bubbleTimer = undefined
      if (disposed || !ctx || !shouldPlay()) return
      if (rainShowerEnabled) {
        emitCanopyDrip(0, 0.72)
        if (random() < 0.45) {
          emitCanopyDrip(0.09 + random() * 0.14, 0.48)
        }
      } else if (habitatPreset === 'rio-negro') {
        emitCanopyDrip(0, 1)
        if (random() < 0.28) {
          emitCanopyDrip(0.18 + random() * 0.16, 0.58)
        }
      } else {
        emitBubblePop(0, 1)
        // Occasional soft secondary micro-bubble for organic tank realism.
        if (random() < 0.32) {
          emitBubblePop(0.14 + random() * 0.14, 0.65)
        }
      }
      scheduleNextBubble()
    }, delayMs)
  }

  function rampAudioParam(param: AudioParam, targetValue: number, rampSeconds: number): void {
    if (!ctx) return
    const now = ctx.currentTime
    const current = Number.isFinite(param.value) ? param.value : targetValue
    if (rampSeconds <= 0) {
      param.value = targetValue
      return
    }
    param.cancelScheduledValues(now)
    param.setValueAtTime(current, now)
    param.linearRampToValueAtTime(targetValue, now + Math.max(0.01, rampSeconds))
  }

  function applyHabitatProfile(rampSeconds: number): void {
    if (!tunableNodes) return
    const profile = HABITAT_AUDIO_PROFILES[habitatPreset]
    rampAudioParam(tunableNodes.filtrationFilter.frequency, profile.filtrationCutoffHz, rampSeconds)
    rampAudioParam(tunableNodes.filtrationFilter.Q, profile.filtrationQ, rampSeconds)
    rampAudioParam(tunableNodes.filtrationLfo.frequency, profile.filtrationLfoHz, rampSeconds)
    rampAudioParam(tunableNodes.filtrationLfoGain.gain, profile.filtrationLfoDepthHz, rampSeconds)
    rampAudioParam(tunableNodes.filtrationGain.gain, profile.filtrationGain, rampSeconds)
    rampAudioParam(tunableNodes.resonanceOscA.frequency, profile.resonanceFreqAHz, rampSeconds)
    rampAudioParam(tunableNodes.resonanceOscB.frequency, profile.resonanceFreqBHz, rampSeconds)
    rampAudioParam(tunableNodes.resonanceGainA.gain, profile.resonanceGainA, rampSeconds)
    rampAudioParam(tunableNodes.resonanceGainB.gain, profile.resonanceGainB, rampSeconds)
    rampAudioParam(tunableNodes.shimmerFilter.frequency, profile.shimmerBandpassHz, rampSeconds)
    rampAudioParam(tunableNodes.shimmerFilter.Q, profile.shimmerQ, rampSeconds)
    rampAudioParam(tunableNodes.shimmerSoften.frequency, profile.shimmerSoftenHz, rampSeconds)
    rampAudioParam(tunableNodes.shimmerFreqLfo.frequency, profile.shimmerFreqLfoHz, rampSeconds)
    rampAudioParam(tunableNodes.shimmerFreqLfoGain.gain, profile.shimmerFreqLfoDepthHz, rampSeconds)
    rampAudioParam(tunableNodes.shimmerGain.gain, profile.shimmerGain, rampSeconds)
    rampAudioParam(tunableNodes.shimmerAmpLfo.frequency, profile.shimmerAmpLfoHz, rampSeconds)
    rampAudioParam(tunableNodes.shimmerAmpLfoGain.gain, profile.shimmerAmpLfoDepth, rampSeconds)
  }

  function buildAudioGraph(audioCtx: AudioContext): void {
    const profile = HABITAT_AUDIO_PROFILES[habitatPreset]
    const brownBuffer = createBrownNoiseBuffer(audioCtx, random)
    pinkBuffer = createPinkNoiseBuffer(audioCtx, random)

    mixBus = audioCtx.createGain()
    mixBus.gain.value = 1

    masterGain = audioCtx.createGain()
    masterGain.gain.value = 0
    mixBus.connect(masterGain)
    masterGain.connect(audioCtx.destination)

    // Layer 1a: Warm low-passed brown noise filtration / laminar stream body.
    const filtrationSource = audioCtx.createBufferSource()
    filtrationSource.buffer = brownBuffer
    filtrationSource.loop = true

    const filtrationFilter = audioCtx.createBiquadFilter()
    filtrationFilter.type = 'lowpass'
    filtrationFilter.frequency.value = profile.filtrationCutoffHz
    filtrationFilter.Q.value = profile.filtrationQ

    const filtrationLfo = audioCtx.createOscillator()
    filtrationLfo.type = 'sine'
    filtrationLfo.frequency.value = profile.filtrationLfoHz
    const filtrationLfoGain = audioCtx.createGain()
    filtrationLfoGain.gain.value = profile.filtrationLfoDepthHz
    filtrationLfo.connect(filtrationLfoGain)
    filtrationLfoGain.connect(filtrationFilter.frequency)

    const filtrationGain = audioCtx.createGain()
    filtrationGain.gain.value = profile.filtrationGain

    filtrationSource.connect(filtrationFilter)
    filtrationFilter.connect(filtrationGain)
    filtrationGain.connect(mixBus)

    // Layer 1b: Gentle sub-octave water resonance (soft pure sine fifth, no harsh buzz).
    const resonanceOscA = audioCtx.createOscillator()
    resonanceOscA.type = 'sine'
    resonanceOscA.frequency.value = profile.resonanceFreqAHz
    const resonanceGainA = audioCtx.createGain()
    resonanceGainA.gain.value = profile.resonanceGainA

    const resonanceOscB = audioCtx.createOscillator()
    resonanceOscB.type = 'sine'
    resonanceOscB.frequency.value = profile.resonanceFreqBHz
    const resonanceGainB = audioCtx.createGain()
    resonanceGainB.gain.value = profile.resonanceGainB

    const resonanceFilter = audioCtx.createBiquadFilter()
    resonanceFilter.type = 'lowpass'
    resonanceFilter.frequency.value = 145
    resonanceFilter.Q.value = 0.7

    const resonanceBus = audioCtx.createGain()
    resonanceBus.gain.value = 1

    const resonanceLfo = audioCtx.createOscillator()
    resonanceLfo.type = 'sine'
    resonanceLfo.frequency.value = 0.045
    const resonanceLfoGain = audioCtx.createGain()
    resonanceLfoGain.gain.value = 0.16
    resonanceLfo.connect(resonanceLfoGain)
    resonanceLfoGain.connect(resonanceBus.gain)

    resonanceOscA.connect(resonanceGainA)
    resonanceGainA.connect(resonanceFilter)
    resonanceOscB.connect(resonanceGainB)
    resonanceGainB.connect(resonanceFilter)
    resonanceFilter.connect(resonanceBus)
    resonanceBus.connect(mixBus)

    // Layer 2: Delicate surface shimmer / flooded-forest laminar stream hush.
    const shimmerSource = audioCtx.createBufferSource()
    shimmerSource.buffer = pinkBuffer
    shimmerSource.loop = true

    const shimmerFilter = audioCtx.createBiquadFilter()
    shimmerFilter.type = 'bandpass'
    shimmerFilter.frequency.value = profile.shimmerBandpassHz
    shimmerFilter.Q.value = profile.shimmerQ

    const shimmerSoften = audioCtx.createBiquadFilter()
    shimmerSoften.type = 'lowpass'
    shimmerSoften.frequency.value = profile.shimmerSoftenHz
    shimmerSoften.Q.value = 0.6

    const shimmerFreqLfo = audioCtx.createOscillator()
    shimmerFreqLfo.type = 'sine'
    shimmerFreqLfo.frequency.value = profile.shimmerFreqLfoHz
    const shimmerFreqLfoGain = audioCtx.createGain()
    shimmerFreqLfoGain.gain.value = profile.shimmerFreqLfoDepthHz
    shimmerFreqLfo.connect(shimmerFreqLfoGain)
    shimmerFreqLfoGain.connect(shimmerFilter.frequency)

    const shimmerGain = audioCtx.createGain()
    shimmerGain.gain.value = profile.shimmerGain

    const shimmerAmpLfo = audioCtx.createOscillator()
    shimmerAmpLfo.type = 'sine'
    shimmerAmpLfo.frequency.value = profile.shimmerAmpLfoHz
    const shimmerAmpLfoGain = audioCtx.createGain()
    shimmerAmpLfoGain.gain.value = profile.shimmerAmpLfoDepth
    shimmerAmpLfo.connect(shimmerAmpLfoGain)
    shimmerAmpLfoGain.connect(shimmerGain.gain)

    shimmerSource.connect(shimmerFilter)
    shimmerFilter.connect(shimmerSoften)
    shimmerSoften.connect(shimmerGain)
    shimmerGain.connect(mixBus)

    // Layer 3: Optional tropical rain-on-water surface patter (AQ-234).
    const rainSource = audioCtx.createBufferSource()
    rainSource.buffer = pinkBuffer
    rainSource.loop = true

    const rainBand = audioCtx.createBiquadFilter()
    rainBand.type = 'bandpass'
    rainBand.frequency.value = 2150
    rainBand.Q.value = 0.85

    const rainSoften = audioCtx.createBiquadFilter()
    rainSoften.type = 'lowpass'
    rainSoften.frequency.value = 3900
    rainSoften.Q.value = 0.6

    const rainGain = audioCtx.createGain()
    rainGain.gain.value = rainShowerEnabled ? 0.18 : 0

    rainSource.connect(rainBand)
    rainBand.connect(rainSoften)
    rainSoften.connect(rainGain)
    rainGain.connect(mixBus)

    tunableNodes = {
      filtrationFilter,
      filtrationLfo,
      filtrationLfoGain,
      filtrationGain,
      resonanceOscA,
      resonanceOscB,
      resonanceGainA,
      resonanceGainB,
      shimmerFilter,
      shimmerSoften,
      shimmerFreqLfo,
      shimmerFreqLfoGain,
      shimmerGain,
      shimmerAmpLfo,
      shimmerAmpLfoGain,
      rainGain,
    }

    persistentSources = [
      filtrationSource,
      filtrationLfo,
      resonanceOscA,
      resonanceOscB,
      resonanceLfo,
      shimmerSource,
      shimmerFreqLfo,
      shimmerAmpLfo,
      rainSource,
    ]
    persistentNodes = [
      filtrationFilter,
      filtrationLfoGain,
      filtrationGain,
      resonanceGainA,
      resonanceGainB,
      resonanceFilter,
      resonanceBus,
      resonanceLfoGain,
      shimmerFilter,
      shimmerSoften,
      shimmerFreqLfoGain,
      shimmerGain,
      shimmerAmpLfoGain,
      rainBand,
      rainSoften,
      rainGain,
      mixBus,
      masterGain,
    ]

    for (const source of persistentSources) {
      if ('start' in source && typeof (source as AudioScheduledSourceNode).start === 'function') {
        ;(source as AudioScheduledSourceNode).start()
      }
    }
  }

  function ensureContext(): boolean {
    if (disposed || initFailed) return false
    if (ctx) return true
    try {
      const created = instantiateContext()
      if (!created) {
        initFailed = true
        return false
      }
      buildAudioGraph(created)
      ctx = created
      return true
    } catch {
      initFailed = true
      cleanupGraph()
      return false
    }
  }

  function cleanupGraph(): void {
    clearBubbleTimer()
    clearSuspendTimer()
    for (const entry of activeTransients) {
      for (const source of entry.sources) {
        safeStop(source)
        safeDisconnect(source)
      }
      for (const node of entry.nodes) safeDisconnect(node)
    }
    activeTransients.clear()

    for (const source of persistentSources) {
      safeStop(source)
      safeDisconnect(source)
    }
    for (const node of persistentNodes) {
      safeDisconnect(node)
    }
    persistentSources = []
    persistentNodes = []
    tunableNodes = null
    mixBus = null
    masterGain = null
    pinkBuffer = null
    lastTargetGain = 0
  }

  function syncMasterGain(rampSeconds = fadeDurationSeconds): void {
    if (disposed || !ctx || !masterGain) return

    const active = shouldPlay()
    const target = active ? volumeToMasterGain(volume) : 0
    const now = ctx.currentTime
    // Capture the live interpolated AudioParam value before cancelling scheduled
    // automation so mid-fade transitions anchor cleanly without audible clicks.
    const currentValue = Number.isFinite(masterGain.gain.value) ? masterGain.gain.value : lastTargetGain

    if (active) {
      clearSuspendTimer()
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void Promise.resolve(ctx.resume()).catch(() => undefined)
      }
      masterGain.gain.cancelScheduledValues(now)
      masterGain.gain.setValueAtTime(currentValue, now)
      masterGain.gain.linearRampToValueAtTime(target, now + Math.max(0.01, rampSeconds))
      lastTargetGain = target
      if (bubbleTimer === undefined) scheduleNextBubble()
    } else {
      clearBubbleTimer()
      masterGain.gain.cancelScheduledValues(now)
      masterGain.gain.setValueAtTime(currentValue, now)
      masterGain.gain.linearRampToValueAtTime(0, now + Math.max(0.01, rampSeconds))
      lastTargetGain = 0

      clearSuspendTimer()
      const suspendDelayMs = Math.round(Math.max(0.01, rampSeconds) * 1000) + 30
      suspendTimer = setTimeout(() => {
        suspendTimer = undefined
        if (disposed || shouldPlay() || !ctx) return
        if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
          void Promise.resolve(ctx.suspend()).catch(() => undefined)
        }
      }, suspendDelayMs)
    }
  }

  function onVisibilityChange(): void {
    if (!doc || disposed) return
    setHidden(Boolean(doc.hidden))
  }

  doc?.addEventListener('visibilitychange', onVisibilityChange)

  function setEnabled(next: boolean): boolean {
    if (disposed) return false
    const wantEnabled = Boolean(next)
    if (!wantEnabled) {
      enabled = false
      syncMasterGain(fadeDurationSeconds)
      return false
    }
    if (!ensureContext()) {
      enabled = false
      return false
    }
    enabled = true
    syncMasterGain(fadeDurationSeconds)
    return true
  }

  function setVolume(next: number): void {
    if (disposed) return
    volume = normalizeReefAudioVolume(next, DEFAULT_REEF_AUDIO_VOLUME)
    if (ctx) {
      syncMasterGain(volume > 0 ? AUDIO_VOLUME_RAMP_SECONDS : fadeDurationSeconds)
    }
  }

  function setHabitatPreset(next: HabitatPreset): void {
    if (disposed) return
    const nextPreset: HabitatPreset = next === 'rio-negro' ? 'rio-negro' : 'reef'
    if (habitatPreset === nextPreset) return
    habitatPreset = nextPreset
    if (ctx && tunableNodes) {
      applyHabitatProfile(AUDIO_HABITAT_TRANSITION_SECONDS)
      if (shouldPlay()) {
        scheduleNextBubble()
      }
    }
  }

  function setRainShower(next: boolean): void {
    if (disposed) return
    const wantRain = Boolean(next)
    if (rainShowerEnabled === wantRain) return
    rainShowerEnabled = wantRain
    if (ctx && tunableNodes) {
      rampAudioParam(tunableNodes.rainGain.gain, wantRain ? 0.18 : 0, AUDIO_HABITAT_TRANSITION_SECONDS)
      if (shouldPlay()) {
        scheduleNextBubble()
      }
    }
  }

  function setPaused(next: boolean): void {
    if (disposed) return
    const nextPaused = Boolean(next)
    if (paused === nextPaused) return
    paused = nextPaused
    syncMasterGain(fadeDurationSeconds)
  }

  function setReducedMotion(next: boolean): void {
    if (disposed) return
    const nextReduced = Boolean(next)
    if (reducedMotion === nextReduced) return
    reducedMotion = nextReduced
    syncMasterGain(fadeDurationSeconds)
  }

  function setHidden(next: boolean): void {
    if (disposed) return
    const nextHidden = Boolean(next)
    if (hidden === nextHidden) return
    hidden = nextHidden
    syncMasterGain(fadeDurationSeconds)
  }

  function playFeedCue(): void {
    if (disposed || !ctx || !mixBus || !shouldPlay()) return
    const now = ctx.currentTime
    const droplets = [
      { offset: 0, startFreq: 480 + random() * 60, endFreq: 960 + random() * 140, duration: 0.042, peak: 0.062 },
      { offset: 0.055, startFreq: 560 + random() * 70, endFreq: 1120 + random() * 140, duration: 0.036, peak: 0.046 },
      { offset: 0.125, startFreq: 510 + random() * 60, endFreq: 1020 + random() * 120, duration: 0.038, peak: 0.032 },
    ]

    for (const drop of droplets) {
      const startTime = now + drop.offset
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(drop.startFreq, startTime)
      osc.frequency.exponentialRampToValueAtTime(drop.endFreq, startTime + drop.duration)

      env.gain.setValueAtTime(0.0001, startTime)
      env.gain.exponentialRampToValueAtTime(drop.peak, startTime + 0.005)
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + drop.duration + 0.015)

      osc.connect(env)
      env.connect(mixBus)
      registerTransient({ sources: [osc], nodes: [env] }, osc)
      osc.start(startTime)
      osc.stop(startTime + drop.duration + 0.025)
    }

    // Whisper-soft surface water splash kiss accompanying the pellets.
    if (pinkBuffer) {
      const noise = ctx.createBufferSource()
      noise.buffer = pinkBuffer
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(1650, now)
      filter.Q.value = 1.6

      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, now)
      env.gain.exponentialRampToValueAtTime(0.028, now + 0.012)
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.095)

      noise.connect(filter)
      filter.connect(env)
      env.connect(mixBus)
      registerTransient({ sources: [noise], nodes: [filter, env] }, noise)

      const bufferDuration = pinkBuffer.duration || 1
      const offset = random() * Math.max(0, bufferDuration - 0.15)
      noise.start(now, offset, 0.11)
    }
  }

  function playStartleCue(): void {
    if (disposed || !ctx || !mixBus || !pinkBuffer || !shouldPlay()) return
    const now = ctx.currentTime
    const noise = ctx.createBufferSource()
    noise.buffer = pinkBuffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.3
    filter.frequency.setValueAtTime(720, now)
    filter.frequency.exponentialRampToValueAtTime(210, now + 0.13)

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(0.13, now + 0.022)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)

    noise.connect(filter)
    filter.connect(env)
    env.connect(mixBus)
    registerTransient({ sources: [noise], nodes: [filter, env] }, noise)

    const bufferDuration = pinkBuffer.duration || 1
    const offset = random() * Math.max(0, bufferDuration - 0.2)
    noise.start(now, offset, 0.165)
  }

  function dispose(): void {
    if (disposed) return
    disposed = true
    enabled = false
    doc?.removeEventListener('visibilitychange', onVisibilityChange)
    const closingContext = ctx
    ctx = null
    cleanupGraph()
    if (closingContext && typeof closingContext.close === 'function' && closingContext.state !== 'closed') {
      void Promise.resolve(closingContext.close()).catch(() => undefined)
    }
  }

  return {
    isSupported: supported,
    isInitialized: () => ctx !== null,
    isEnabled: () => enabled,
    isAudible: shouldPlay,
    getVolume: () => volume,
    getTargetGain: computeTargetGain,
    getHabitatPreset: () => habitatPreset,
    isRainShowerEnabled: () => rainShowerEnabled,
    setEnabled,
    setVolume,
    setHabitatPreset,
    setRainShower,
    setPaused,
    setReducedMotion,
    setHidden,
    playFeedCue,
    playStartleCue,
    dispose,
  }
}
