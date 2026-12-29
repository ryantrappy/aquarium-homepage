/**
 * Pure TypeScript passing-cloud Weather Mode simulation for daytime Auto photoperiod
 * on WebGPU (AQ-200). Zero `three/webgpu` imports so Vite keeps WebGPU in its lazy chunk.
 *
 * Models slow, C2-continuous tropical cumulus cloud shadows sweeping smoothly across the
 * overhead reef LED fixture during daytime Auto photoperiod — gently softening volumetric
 * shafts, direct key-light intensity, and caustic filigree without strobing or harsh dark drops.
 */

export const WEATHER_CLOUD_LIMITS = Object.freeze({
  CYCLE_SECONDS: 76,
  // Primary soft cumulus passage: starts gently at 4 s, peaks at 14 s, clears at 24 s
  PRIMARY_START_S: 4,
  PRIMARY_END_S: 24,
  PRIMARY_PEAK_COVER: 0.88,
  PRIMARY_SWEEP_START_X: -4.8,
  PRIMARY_SWEEP_END_X: 4.8,
  PRIMARY_HALF_WIDTH_M: 2.75,
  // Secondary lighter tropical cloud wisp: starts at 46 s, peaks at 54 s, clears at 62 s
  SECONDARY_START_S: 46,
  SECONDARY_END_S: 62,
  SECONDARY_PEAK_COVER: 0.56,
  SECONDARY_SWEEP_START_X: -4.2,
  SECONDARY_SWEEP_END_X: 4.5,
  SECONDARY_HALF_WIDTH_M: 2.35,
  // Daytime Auto photoperiod gate (fades out cleanly before Sunset / Actinic Night)
  DAYLIGHT_GATE_MIN: 0.35,
  DAYLIGHT_GATE_MAX: 0.92,
  // Smooth engagement / disengagement time constants (seconds)
  ENABLE_TAU_S: 1.25,
  DISABLE_TAU_S: 0.95,
  // Bounded luminance floors at peak cloud cover (rich tropical cloud shadow without harsh dark drops)
  MIN_KEY_SCALE: 0.58,
  MIN_SHAFT_SCALE: 0.36,
  MIN_CAUSTIC_SCALE: 0.38,
  MIN_LED_SCALE: 0.62,
  MIN_CROWN_SCALE: 0.76,
  // Spatial cloud band floors (shafts, caustics, and overhead light directly under the drifting cloud edge)
  SPATIAL_SHAFT_FLOOR: 0.22,
  SPATIAL_CAUSTIC_FLOOR: 0.24,
  SPATIAL_LIGHT_FLOOR: 0.74,
  SPATIAL_FALLOFF_GAIN: 1.15,
  EPSILON: 1e-4,
})

export type WeatherCloudModulation = Readonly<{
  /** Normalized passing-cloud intensity in `[0, 1]` (`0` = clear sunlit sky). */
  cloudCover: number
  /** Multiplier for direct Three.js key light intensity in `[0.70, 1.0]`. */
  keyScale: number
  /** Multiplier for overhead volumetric & plane light shafts in `[0.52, 1.0]`. */
  shaftScale: number
  /** Multiplier for refracted caustics on sand, reef, and fish in `[0.56, 1.0]`. */
  causticScale: number
  /** Multiplier for overhead LED ceiling/lamp reflection brightness in `[0.72, 1.0]`. */
  ledScale: number
  /** Subtle crown diffuse softening in `[0.86, 1.0]` keeping corals readable under clouds. */
  crownScale: number
  /** World-space X center (meters) of the sweeping cloud shadow band. */
  cloudCenterX: number
  /** World-space horizontal half-width (meters) of the soft cloud edge. */
  cloudHalfWidth: number
  /** Spatial shadow-band depth in `[0, 1]` (`0` disables spatial darkening cleanly). */
  spatialDepth: number
}>

export const CLEAR_WEATHER_CLOUD_MODULATION: WeatherCloudModulation = Object.freeze({
  cloudCover: 0,
  keyScale: 1,
  shaftScale: 1,
  causticScale: 1,
  ledScale: 1,
  crownScale: 1,
  cloudCenterX: 0,
  cloudHalfWidth: WEATHER_CLOUD_LIMITS.PRIMARY_HALF_WIDTH_M,
  spatialDepth: 0,
})

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value <= 0 ? 0 : value >= 1 ? 1 : value
}

/** C2-continuous quintic smoothstep (`0` first & second derivatives at both endpoints). */
function quinticSmoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/** Symmetric bell curve over `[0, 1]` built from C2 quintic smoothsteps (`0` at 0 & 1, `1` at 0.5). */
function quinticBell(u: number): number {
  const clamped = clamp01(u)
  const rise = quinticSmoothstep(0, 0.5, clamped)
  const fall = 1 - quinticSmoothstep(0.5, 1, clamped)
  return rise * fall
}

function wrapCycleSeconds(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return 0
  const cycle = WEATHER_CLOUD_LIMITS.CYCLE_SECONDS
  const wrapped = elapsedSeconds % cycle
  return wrapped < 0 ? wrapped + cycle : wrapped
}

/**
 * Pure TypeScript mirror of the WGSL spatial cloud shadow attenuation evaluated
 * along world-space X in `reefShafts`, plane `bands`, and `applyWebGPUCaustics`.
 */
export function evaluateWeatherCloudSpatialAttenuation(
  worldX: number,
  cloudCenterX: number,
  cloudHalfWidth: number,
  spatialDepth: number,
  floor: number,
): number {
  if (!Number.isFinite(worldX) || !Number.isFinite(spatialDepth) || spatialDepth <= 0) return 1
  const safeWidth = Math.max(0.5, Number.isFinite(cloudHalfWidth) ? cloudHalfWidth : 2.5)
  const safeCenter = Number.isFinite(cloudCenterX) ? cloudCenterX : 0
  const dx = (worldX - safeCenter) / safeWidth
  const band = Math.exp(-dx * dx * WEATHER_CLOUD_LIMITS.SPATIAL_FALLOFF_GAIN)
  const mask = clamp01(band * clamp01(spatialDepth))
  const safeFloor = clamp01(floor)
  return 1 + (safeFloor - 1) * mask
}

/**
 * Pure deterministic evaluator for passing-cloud modulation at a given simulation clock
 * and daytime Auto photoperiod weight. Returns `CLEAR_WEATHER_CLOUD_MODULATION` outside
 * daytime or between cloud passages.
 */
export function evaluateWeatherCloudEnvelope(
  elapsedSeconds: number,
  daylightWeight: number,
  activity = 1,
): WeatherCloudModulation {
  const safeActivity = clamp01(activity)
  if (safeActivity <= WEATHER_CLOUD_LIMITS.EPSILON) return CLEAR_WEATHER_CLOUD_MODULATION

  const daylightGate = quinticSmoothstep(
    WEATHER_CLOUD_LIMITS.DAYLIGHT_GATE_MIN,
    WEATHER_CLOUD_LIMITS.DAYLIGHT_GATE_MAX,
    clamp01(daylightWeight),
  )
  const gate = daylightGate * safeActivity
  if (gate <= WEATHER_CLOUD_LIMITS.EPSILON) return CLEAR_WEATHER_CLOUD_MODULATION

  const phaseS = wrapCycleSeconds(elapsedSeconds)
  let rawCover = 0
  let cloudCenterX = 0
  let cloudHalfWidth: number = WEATHER_CLOUD_LIMITS.PRIMARY_HALF_WIDTH_M

  if (phaseS > WEATHER_CLOUD_LIMITS.PRIMARY_START_S && phaseS < WEATHER_CLOUD_LIMITS.PRIMARY_END_S) {
    const u = (phaseS - WEATHER_CLOUD_LIMITS.PRIMARY_START_S)
      / (WEATHER_CLOUD_LIMITS.PRIMARY_END_S - WEATHER_CLOUD_LIMITS.PRIMARY_START_S)
    // Gentle soft shoulder asymmetry (slightly fuller leading edge) while preserving C2 continuity
    const shoulder = 0.90 + 0.10 * Math.sin(u * Math.PI * 2)
    rawCover = clamp01(quinticBell(u) * shoulder * WEATHER_CLOUD_LIMITS.PRIMARY_PEAK_COVER)
    cloudCenterX = WEATHER_CLOUD_LIMITS.PRIMARY_SWEEP_START_X
      + (WEATHER_CLOUD_LIMITS.PRIMARY_SWEEP_END_X - WEATHER_CLOUD_LIMITS.PRIMARY_SWEEP_START_X) * u
    cloudHalfWidth = WEATHER_CLOUD_LIMITS.PRIMARY_HALF_WIDTH_M
  } else if (phaseS > WEATHER_CLOUD_LIMITS.SECONDARY_START_S && phaseS < WEATHER_CLOUD_LIMITS.SECONDARY_END_S) {
    const u = (phaseS - WEATHER_CLOUD_LIMITS.SECONDARY_START_S)
      / (WEATHER_CLOUD_LIMITS.SECONDARY_END_S - WEATHER_CLOUD_LIMITS.SECONDARY_START_S)
    rawCover = clamp01(quinticBell(u) * WEATHER_CLOUD_LIMITS.SECONDARY_PEAK_COVER)
    cloudCenterX = WEATHER_CLOUD_LIMITS.SECONDARY_SWEEP_START_X
      + (WEATHER_CLOUD_LIMITS.SECONDARY_SWEEP_END_X - WEATHER_CLOUD_LIMITS.SECONDARY_SWEEP_START_X) * u
    cloudHalfWidth = WEATHER_CLOUD_LIMITS.SECONDARY_HALF_WIDTH_M
  }

  const cloudCover = rawCover * gate
  if (cloudCover <= WEATHER_CLOUD_LIMITS.EPSILON) return CLEAR_WEATHER_CLOUD_MODULATION

  return {
    cloudCover,
    keyScale: 1 - (1 - WEATHER_CLOUD_LIMITS.MIN_KEY_SCALE) * cloudCover,
    shaftScale: 1 - (1 - WEATHER_CLOUD_LIMITS.MIN_SHAFT_SCALE) * cloudCover,
    causticScale: 1 - (1 - WEATHER_CLOUD_LIMITS.MIN_CAUSTIC_SCALE) * cloudCover,
    ledScale: 1 - (1 - WEATHER_CLOUD_LIMITS.MIN_LED_SCALE) * cloudCover,
    crownScale: 1 - (1 - WEATHER_CLOUD_LIMITS.MIN_CROWN_SCALE) * cloudCover,
    cloudCenterX,
    cloudHalfWidth,
    spatialDepth: clamp01(cloudCover * 1.08),
  }
}

export type WeatherCloudStepInput = Readonly<{
  dtSeconds: number
  enabled: boolean
  isAutoMode: boolean
  daylightWeight: number
  paused: boolean
  reducedMotion: boolean
}>

export type WeatherCloudController = {
  step(input: WeatherCloudStepInput): WeatherCloudModulation
  getSnapshot(): WeatherCloudModulation
  getElapsedSeconds(): number
  reset(): void
}

/**
 * Stateful, allocation-minimal passing-cloud controller for WebGPU Auto photoperiod.
 * - Advances cloud time only while enabled in Auto mode and unpaused without reduced motion.
 * - Freezes cloud position and envelope cleanly during Pause.
 * - Disables cloud motion cleanly under `prefers-reduced-motion: reduce`.
 * - Fades smoothly to clear when turned off or when leaving Auto photoperiod.
 */
export function createWeatherCloudController(): WeatherCloudController {
  let elapsedSeconds = 0
  let activity = 0
  let lastDaylightWeight = 1
  const current = {
    cloudCover: CLEAR_WEATHER_CLOUD_MODULATION.cloudCover,
    keyScale: CLEAR_WEATHER_CLOUD_MODULATION.keyScale,
    shaftScale: CLEAR_WEATHER_CLOUD_MODULATION.shaftScale,
    causticScale: CLEAR_WEATHER_CLOUD_MODULATION.causticScale,
    ledScale: CLEAR_WEATHER_CLOUD_MODULATION.ledScale,
    crownScale: CLEAR_WEATHER_CLOUD_MODULATION.crownScale,
    cloudCenterX: CLEAR_WEATHER_CLOUD_MODULATION.cloudCenterX,
    cloudHalfWidth: CLEAR_WEATHER_CLOUD_MODULATION.cloudHalfWidth,
    spatialDepth: CLEAR_WEATHER_CLOUD_MODULATION.spatialDepth,
  }

  function writeModulation(next: WeatherCloudModulation): WeatherCloudModulation {
    current.cloudCover = next.cloudCover
    current.keyScale = next.keyScale
    current.shaftScale = next.shaftScale
    current.causticScale = next.causticScale
    current.ledScale = next.ledScale
    current.crownScale = next.crownScale
    current.cloudCenterX = next.cloudCenterX
    current.cloudHalfWidth = next.cloudHalfWidth
    current.spatialDepth = next.spatialDepth
    return current
  }

  return {
    step(input) {
      if (input.reducedMotion) {
        activity = 0
        return writeModulation(CLEAR_WEATHER_CLOUD_MODULATION)
      }

      const activeTarget = input.enabled && input.isAutoMode ? 1 : 0
      if (input.paused) {
        // Freeze current cloud progression when paused; if user switches to a manual preset
        // or disables Weather Mode while paused, clear immediately so manual presets stay unaffected.
        if (activeTarget === 0) {
          activity = 0
          return writeModulation(CLEAR_WEATHER_CLOUD_MODULATION)
        }
        return current
      }

      const dt = Number.isFinite(input.dtSeconds) && input.dtSeconds > 0 ? Math.min(input.dtSeconds, 0.25) : 0
      lastDaylightWeight = clamp01(input.daylightWeight)

      if (dt > 0) {
        const tau = activeTarget > activity ? WEATHER_CLOUD_LIMITS.ENABLE_TAU_S : WEATHER_CLOUD_LIMITS.DISABLE_TAU_S
        const alpha = 1 - Math.exp(-dt / tau)
        activity += (activeTarget - activity) * alpha
        if (Math.abs(activeTarget - activity) <= WEATHER_CLOUD_LIMITS.EPSILON) {
          activity = activeTarget
        }
        if (activity > WEATHER_CLOUD_LIMITS.EPSILON) {
          elapsedSeconds = wrapCycleSeconds(elapsedSeconds + dt)
        } else {
          elapsedSeconds = 0
        }
      }

      return writeModulation(evaluateWeatherCloudEnvelope(elapsedSeconds, lastDaylightWeight, activity))
    },
    getSnapshot() {
      return current
    },
    getElapsedSeconds() {
      return elapsedSeconds
    },
    reset() {
      elapsedSeconds = 0
      activity = 0
      lastDaylightWeight = 1
      writeModulation(CLEAR_WEATHER_CLOUD_MODULATION)
    },
  }
}
