export type CoralFeedingMorselSample = Readonly<{
  kind: string
  phase: string
  position: Readonly<{ x: number; y: number; z?: number }>
}>

/**
 * Bounded biological response constants for WebGPU diurnal (Actinic Night) and
 * feeding-driven coral polyp behaviors (`AQ-198`).
 */
export const CORAL_POLYP_LIMITS = Object.freeze({
  NIGHT_OPEN_TAU_SEC: 1.45,
  NIGHT_CLOSE_TAU_SEC: 1.05,
  FEEDING_RISE_TAU_SEC: 0.85,
  FEEDING_DECAY_TAU_SEC: 3.4,
  FEEDING_BIAS_TAU_SEC: 0.9,
  REDUCED_MOTION_VERTEX_SCALE: 0.28,
  ZERO_EPSILON: 0.0005,
  MAX_STEP_DT_SEC: 0.5,
  /** Maximum nocturnal sweeper elongation along a strand axis (local model units). */
  MAX_SWEEPER_REACH_LOCAL: 0.052,
  /** Maximum temporary feeding puff lift on LPS tentacles/oral tissue (local model units). */
  MAX_FEEDING_PUFF_LOCAL: 0.028,
  /** Maximum temporary surge sway multiplier boost during active feeding (`1 + 0.22`). */
  MAX_FEEDING_SWAY_BOOST: 0.22,
  /** Maximum lateral sway bias toward drifting food centroid (local units). */
  MAX_FEEDING_BIAS_LEAN: 0.042,
  /** World Y ceiling below which drifting food most strongly excites reef LPS corals. */
  CORAL_BAND_MAX_Y: 1.35,
  CORAL_BAND_MIN_Y: -2.4,
} as const)

export type CoralPolypResponseState = Readonly<{
  /** Physical vertex motion driver for Actinic Night (`0` in Daylight, damped under reduced motion). */
  nightMotion: number
  /** Biofluorescence & nocturnal accent glow driver (`0` in Daylight, `0..1` in Actinic Night). */
  nightFluoro: number
  /** Smooth temporary LPS feeding puff/extension (`0` at rest, `0..1` during/shortly after feeding). */
  feedingPuff: number
  /** Smooth temporary LPS surge sway amplification (`0..1`, damped under reduced motion). */
  feedingSway: number
  /** Horizontal food-centroid drift bias (`-1..+1`) nudging LPS tentacles toward nearby food. */
  feedingBiasX: number
}>

export type CoralPolypStepOptions = Readonly<{
  paused?: boolean
  reducedMotion?: boolean
  actinicWeight?: number
  morsels?: readonly CoralFeedingMorselSample[]
}>

export type CoralPolypResponseController = {
  step(dtSeconds: number, options?: CoralPolypStepOptions): CoralPolypResponseState
  getState(): CoralPolypResponseState
  reset(): void
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value <= 0 ? 0 : value >= 1 ? 1 : value
}

function clampSigned(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value <= -1 ? -1 : value >= 1 ? 1 : value
}

function smoothstepScalar(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function snapZero(value: number): number {
  return Math.abs(value) <= CORAL_POLYP_LIMITS.ZERO_EPSILON ? 0 : value
}

/**
 * Deterministic sparse sweeper-strand selector matching WGSL `reefSweeperMask`:
 * selects ~22% of outer LPS strands so nocturnal sweeper tentacles emerge organically
 * across the colony without stretching every tentacle uniformly.
 */
export function evaluateNightSweeperMask(seed: number): number {
  if (!Number.isFinite(seed)) return 0
  const raw = Math.sin(seed * 73.1 + 1.37) * 43758.5453
  const hashed = raw - Math.floor(raw)
  return smoothstepScalar(0.74, 0.94, hashed)
}

/**
 * Pure TypeScript reference for LPS nocturnal sweeper elongation + feeding puff lift
 * along a strand axis (local units). Returns exact `0` in resting Daylight (`nightMotion === 0 && feedingPuff === 0`)
 * and at strand roots (`w <= 0.02`).
 */
export function evaluateLPSPolypExtension(
  w: number,
  seed: number,
  nightMotion: number,
  feedingPuff: number,
  allowSweepers: boolean,
): number {
  const nw = clamp01(w)
  if (nw <= 0.02) return 0
  const nm = clamp01(nightMotion)
  const fp = clamp01(feedingPuff)
  if (nm <= 0 && fp <= 0) return 0
  const sweeper = allowSweepers
    ? evaluateNightSweeperMask(seed) * Math.pow(nw, 1.45) * CORAL_POLYP_LIMITS.MAX_SWEEPER_REACH_LOCAL * nm
    : 0
  const puff = smoothstepScalar(0.18, 0.95, nw) * CORAL_POLYP_LIMITS.MAX_FEEDING_PUFF_LOCAL * fp
  return sweeper + puff
}

/**
 * Scores active food morsels into a bounded `[0, 1]` coral feeding excitation target
 * and horizontal centroid bias `[-1, 1]` with zero heap allocations.
 */
export function evaluateCoralFeedingTarget(
  morsels: readonly CoralFeedingMorselSample[] | undefined,
): { intensity: number; biasX: number } {
  if (!morsels || morsels.length === 0) return { intensity: 0, biasX: 0 }
  let weightedSum = 0
  let weightedX = 0
  for (let i = 0; i < morsels.length; i++) {
    const m = morsels[i]!
    if (m.phase === 'consumed') continue
    const x = m.position?.x
    const y = m.position?.y
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    // Plankton clouds drift right through LPS crowns and provoke the strongest polyp response.
    const kindWeight =
      m.kind === 'plankton' ? 1.45
        : m.kind === 'flake' ? 1.0
          : m.kind === 'pellet' ? 0.9
            : 0.7
    // Morsels entering the mid-to-lower reef zone excite corals more strongly than top-surface drops.
    const depthWeight = 0.25 + 0.75 * (1 - smoothstepScalar(-0.4, CORAL_POLYP_LIMITS.CORAL_BAND_MAX_Y, y))
    const settleWeight = m.phase === 'settled' ? 0.55 : 1.0
    const w = kindWeight * depthWeight * settleWeight
    weightedSum += w
    weightedX += clampSigned(x / 3.2) * w
  }
  if (weightedSum <= 0.001) return { intensity: 0, biasX: 0 }
  // Smooth saturating response: ~6–8 drifting morsels reach strong coral feeding excitation.
  const intensity = clamp01(1 - Math.exp(-weightedSum / 4.2))
  const biasX = clampSigned(weightedX / weightedSum)
  return { intensity, biasX }
}

/**
 * Allocation-free controller stepping diurnal Actinic Night and Feeding polyp states.
 */
export function createCoralPolypResponseController(): CoralPolypResponseController {
  let nightMotion = 0
  let nightFluoro = 0
  let feedingPuff = 0
  let feedingSway = 0
  let feedingBiasX = 0

  const state = {
    nightMotion: 0,
    nightFluoro: 0,
    feedingPuff: 0,
    feedingSway: 0,
    feedingBiasX: 0,
  }

  function syncState(): CoralPolypResponseState {
    state.nightMotion = nightMotion
    state.nightFluoro = nightFluoro
    state.feedingPuff = feedingPuff
    state.feedingSway = feedingSway
    state.feedingBiasX = feedingBiasX
    return state
  }

  function step(dtSeconds: number, options: CoralPolypStepOptions = {}): CoralPolypResponseState {
    if (options.paused) return syncState()
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0
      ? Math.min(dtSeconds, CORAL_POLYP_LIMITS.MAX_STEP_DT_SEC)
      : 0
    if (dt <= 0) return syncState()

    const actinic = clamp01(options.actinicWeight ?? 0)
    const vertexScale = options.reducedMotion ? CORAL_POLYP_LIMITS.REDUCED_MOTION_VERTEX_SCALE : 1

    const targetNightFluoro = actinic
    const targetNightMotion = actinic * vertexScale
    const nightFluoroTau = targetNightFluoro >= nightFluoro
      ? CORAL_POLYP_LIMITS.NIGHT_OPEN_TAU_SEC
      : CORAL_POLYP_LIMITS.NIGHT_CLOSE_TAU_SEC
    const nightMotionTau = targetNightMotion >= nightMotion
      ? CORAL_POLYP_LIMITS.NIGHT_OPEN_TAU_SEC
      : CORAL_POLYP_LIMITS.NIGHT_CLOSE_TAU_SEC
    nightFluoro = snapZero(nightFluoro + (targetNightFluoro - nightFluoro) * (1 - Math.exp(-dt / nightFluoroTau)))
    nightMotion = snapZero(nightMotion + (targetNightMotion - nightMotion) * (1 - Math.exp(-dt / nightMotionTau)))

    const { intensity, biasX } = evaluateCoralFeedingTarget(options.morsels)
    const targetPuff = intensity * vertexScale
    const targetSway = intensity * vertexScale
    const puffTau = targetPuff >= feedingPuff
      ? CORAL_POLYP_LIMITS.FEEDING_RISE_TAU_SEC
      : CORAL_POLYP_LIMITS.FEEDING_DECAY_TAU_SEC
    const swayTau = targetSway >= feedingSway
      ? CORAL_POLYP_LIMITS.FEEDING_RISE_TAU_SEC
      : CORAL_POLYP_LIMITS.FEEDING_DECAY_TAU_SEC

    feedingPuff = snapZero(feedingPuff + (targetPuff - feedingPuff) * (1 - Math.exp(-dt / puffTau)))
    feedingSway = snapZero(feedingSway + (targetSway - feedingSway) * (1 - Math.exp(-dt / swayTau)))

    const targetBiasX = intensity > 0.001 ? biasX * vertexScale : 0
    feedingBiasX = snapZero(feedingBiasX + (targetBiasX - feedingBiasX) * (1 - Math.exp(-dt / CORAL_POLYP_LIMITS.FEEDING_BIAS_TAU_SEC)))

    return syncState()
  }

  function reset(): void {
    nightMotion = 0
    nightFluoro = 0
    feedingPuff = 0
    feedingSway = 0
    feedingBiasX = 0
    syncState()
  }

  return {
    step,
    getState: () => syncState(),
    reset,
  }
}
