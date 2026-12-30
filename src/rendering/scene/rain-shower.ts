import {
  CLEAR_WEATHER_CLOUD_MODULATION,
  type WeatherCloudModulation,
} from './weather-clouds'

/**
 * Pure TypeScript tropical rain shower emitter for WebGPU water disturbances (AQ-234).
 *
 * Generates natural quasi-random raindrop impacts across the visible water-surface plane
 * so `WaterDisturbances` renders expanding concentric ripple rings on the underside of the
 * ceiling and living caustic interference across the aragonite / quartz silica bed.
 *
 * Zero `three/webgpu` imports so Vite keeps WebGPU inside its lazy chunk.
 */

export const RAIN_SHOWER_LIMITS = Object.freeze({
  DROPS_PER_SECOND: 12.5,
  MAX_DROPS_PER_STEP: 4,
  MIN_STRENGTH: 0.62,
  MAX_STRENGTH: 1.0,
  SURFACE_Z_MIN: -3.25,
  SURFACE_Z_MAX: 1.75,
  DEFAULT_HALF_WIDTH_M: 4.35,
  OVERCAST_RAMP_TAU_S: 1.15,
  OVERCAST_KEY_SCALE: 0.84,
  OVERCAST_SHAFT_SCALE: 0.72,
  OVERCAST_CAUSTIC_SCALE: 1.14,
  OVERCAST_LED_SCALE: 0.82,
  OVERCAST_CROWN_SCALE: 0.91,
})

export type RaindropImpact = Readonly<{
  x: number
  z: number
  strength: number
}>

export type RainShowerStepInput = Readonly<{
  dtSeconds: number
  enabled: boolean
  paused: boolean
  reducedMotion: boolean
  surfaceHalfWidthM?: number
}>

export type RainShowerStepResult = Readonly<{
  drops: readonly RaindropImpact[]
  overcast: WeatherCloudModulation
  intensity01: number
}>

export type RainShowerController = {
  step(input: RainShowerStepInput): RainShowerStepResult
  getIntensity(): number
  reset(): void
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value <= 0 ? 0 : value >= 1 ? 1 : value
}

/** Deterministic R2 low-discrepancy sequence so raindrops cover the surface evenly without grid bands. */
function quasiRandomPair(index: number): [number, number] {
  const n = Math.max(1, Math.floor(index))
  const u = (0.5 + n * 0.7548776662466927) % 1
  const v = (0.5 + n * 0.5698402909980532) % 1
  return [u, v]
}

export function evaluateRainOvercastModulation(
  intensity01: number,
  elapsedSeconds: number,
): WeatherCloudModulation {
  const k = clamp01(intensity01)
  if (k <= 1e-4) return CLEAR_WEATHER_CLOUD_MODULATION
  const breathe = 0.92 + 0.08 * Math.sin(elapsedSeconds * 0.35)
  const cover = clamp01(0.46 * k * breathe)
  return {
    cloudCover: cover,
    keyScale: 1 - (1 - RAIN_SHOWER_LIMITS.OVERCAST_KEY_SCALE) * k,
    shaftScale: 1 - (1 - RAIN_SHOWER_LIMITS.OVERCAST_SHAFT_SCALE) * k,
    // Slightly boost floor caustic contrast so overlapping raindrop rings shimmer crisply on sand.
    causticScale: 1 + (RAIN_SHOWER_LIMITS.OVERCAST_CAUSTIC_SCALE - 1) * k,
    ledScale: 1 - (1 - RAIN_SHOWER_LIMITS.OVERCAST_LED_SCALE) * k,
    crownScale: 1 - (1 - RAIN_SHOWER_LIMITS.OVERCAST_CROWN_SCALE) * k,
    cloudCenterX: Math.sin(elapsedSeconds * 0.14) * 2.2,
    cloudHalfWidth: 3.6,
    spatialDepth: cover * 0.45,
  }
}

export function createRainShowerController(): RainShowerController {
  let elapsedSeconds = 0
  let dropAccumulator = 0
  let dropIndex = 0
  let intensity = 0

  return {
    step(input) {
      if (input.reducedMotion) {
        intensity = 0
        dropAccumulator = 0
        return {
          drops: [],
          overcast: CLEAR_WEATHER_CLOUD_MODULATION,
          intensity01: 0,
        }
      }

      if (input.paused) {
        if (!input.enabled) {
          intensity = 0
          dropAccumulator = 0
        }
        return {
          drops: [],
          overcast: evaluateRainOvercastModulation(intensity, elapsedSeconds),
          intensity01: intensity,
        }
      }

      const dt = Number.isFinite(input.dtSeconds) && input.dtSeconds > 0 ? Math.min(input.dtSeconds, 0.25) : 0
      const target = input.enabled ? 1 : 0
      if (dt > 0) {
        const alpha = 1 - Math.exp(-dt / RAIN_SHOWER_LIMITS.OVERCAST_RAMP_TAU_S)
        intensity = intensity + (target - intensity) * alpha
        if (Math.abs(intensity - target) < 1e-4) intensity = target
        elapsedSeconds += dt
      }

      if (!input.enabled || dt <= 0) {
        dropAccumulator = 0
        return {
          drops: [],
          overcast: evaluateRainOvercastModulation(intensity, elapsedSeconds),
          intensity01: intensity,
        }
      }

      // Gentle gust modulation so shower rhythm feels organic rather than metronomic.
      const gust = 0.85 + 0.30 * (0.5 + 0.5 * Math.sin(elapsedSeconds * 0.72 + 0.4))
      dropAccumulator += dt * RAIN_SHOWER_LIMITS.DROPS_PER_SECOND * gust * Math.max(0.45, intensity)

      const halfWidth = Number.isFinite(input.surfaceHalfWidthM) && (input.surfaceHalfWidthM ?? 0) > 0.5
        ? Math.min(5.2, input.surfaceHalfWidthM!)
        : RAIN_SHOWER_LIMITS.DEFAULT_HALF_WIDTH_M
      const zMin = RAIN_SHOWER_LIMITS.SURFACE_Z_MIN
      const zMax = RAIN_SHOWER_LIMITS.SURFACE_Z_MAX

      const drops: RaindropImpact[] = []
      while (dropAccumulator >= 1 && drops.length < RAIN_SHOWER_LIMITS.MAX_DROPS_PER_STEP) {
        dropAccumulator -= 1
        dropIndex += 1
        const [u, v] = quasiRandomPair(dropIndex)
        const x = (u * 2 - 1) * halfWidth
        const z = zMin + v * (zMax - zMin)
        const strengthPhase = (dropIndex * 0.6180339887498949) % 1
        const strength = RAIN_SHOWER_LIMITS.MIN_STRENGTH
          + (RAIN_SHOWER_LIMITS.MAX_STRENGTH - RAIN_SHOWER_LIMITS.MIN_STRENGTH) * strengthPhase
        drops.push({ x, z, strength })
      }
      if (dropAccumulator > RAIN_SHOWER_LIMITS.MAX_DROPS_PER_STEP) {
        dropAccumulator = RAIN_SHOWER_LIMITS.MAX_DROPS_PER_STEP
      }

      return {
        drops,
        overcast: evaluateRainOvercastModulation(intensity, elapsedSeconds),
        intensity01: intensity,
      }
    },

    getIntensity() {
      return intensity
    },

    reset() {
      elapsedSeconds = 0
      dropAccumulator = 0
      dropIndex = 0
      intensity = 0
    },
  }
}
