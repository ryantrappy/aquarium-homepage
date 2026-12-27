import type { NetworkPumpDisplay } from '../../lib/network-pump'

const TAU = Math.PI * 2

/**
 * Safe physical bounds for coupling the WebGPU rear powerhead jet into the
 * living reef (AQ-172).
 *
 * Guarantees:
 * - Calm baseline (`1.0`) when telemetry is unavailable, stale, warming up,
 *   0 B/s, hidden, or unauthenticated/demo.
 * - Strict upper clamp (`1.65`) under heavy live ingress+egress throughput.
 * - Coral amplitude (`<= 1.10`) and leftward lean (`<= 0.08`) remain strictly
 *   inside `reefFreshSwayMarginM`'s `1.75x` safety envelope so corals never
 *   distort, clip into live rock, or exit their frustum bounds.
 */
export const REEF_FLOW_LIMITS = Object.freeze({
  BASELINE_INTENSITY: 1.0,
  MAX_INTENSITY: 1.65,
  MAX_CORAL_AMPLITUDE_SCALE: 1.10,
  MAX_CORAL_TEMPO_SCALE: 1.48,
  MAX_CORAL_LEFTWARD_LEAN: 0.08,
  MAX_FLAKE_ADVECTION_MPS: 0.22,
  MAX_PELLET_ADVECTION_MPS: 0.06,
  MAX_MOTE_DRIFT_SPEED_MPS: 0.24,
  SMOOTHING_RATE_HZ: 1.8,
  PLUME_BUBBLE_COUNT: 28,
  PLUME_MOTE_COUNT: 36,
  PLUME_MIN_ACTIVE_BUBBLES: 10,
  PLUME_MIN_ACTIVE_MOTES: 14,
  PLUME_OUTLET_Z: 1.26,
  PLUME_COLLAR_RADIUS: 0.24,
  /** Rear glass lies at head-local -0.49; keep every plume particle in open water. */
  PLUME_MIN_LOCAL_X: -0.36,
  PLUME_MAX_LOCAL_X: 1.85,
  /** Water surface lies at head-local +1.42; keep rising micro-bubbles submerged. */
  PLUME_MIN_LOCAL_Y: -1.35,
  PLUME_MAX_LOCAL_Y: 1.30,
  PLUME_BASE_CYCLE_SEC: 2.55,
})

export type ReefFlowControlFlags = Readonly<{
  paused?: boolean
  reducedMotion?: boolean
  hidden?: boolean
}>

export type ReefFlowTarget = Readonly<{
  /** True only when the powerhead is visible, fresh, unpaused, and moving water (> 0 B/s). */
  plumeActive: boolean
  /** Normalized combined ingress+egress throughput factor in [0, 1]. */
  throughput01: number
  /** Clamped target shared flow intensity in [1.0, 1.65]. */
  targetIntensity: number
}>

export type ReefFlowSnapshot = Readonly<{
  /** True only when the discharge plume is actively emitting or visibly frozen from live flow. */
  plumeActive: boolean
  /** Normalized active throughput intensity in [0, 1]. */
  throughput01: number
  /** Smoothed, strictly clamped shared reef current intensity in [1.0, 1.65]. */
  flowIntensity: number
  /** Coral vertex sway amplitude multiplier strictly clamped in [1.0, 1.10]. */
  coralAmplitudeScale: number
  /** Coral vertex sway phase-rate multiplier strictly clamped in [1.0, 1.48]. */
  coralTempoScale: number
  /** Subtle leftward tentacle lean bias in [0, 0.08] (0 at baseline). */
  coralLeftwardLean: number
  /** Discharge plume visibility multiplier in [0, 1] (0 when hidden/degraded/demo/reducedMotion). */
  plumeVisibility: number
  /** Discharge plume jet speed multiplier in [0, 1.65] (0 when inactive). */
  plumeSpeedScale: number
  /** Signed leftward X advection (m/s) for falling food flakes in [-0.22, 0]. */
  foodFlakeAdvectionX: number
  /** Signed leftward X advection (m/s) for falling food pellets in [-0.06, 0]. */
  foodPelletAdvectionX: number
  /** Signed leftward X advection (m/s) for water-column motes in [-0.24, 0]. */
  moteAdvectionX: number
}>

export type PlumeParticleKind = 'bubble' | 'mote'

export type PlumeParticleSample = Readonly<{
  x: number
  y: number
  z: number
  scale: number
  alpha: number
  seed: number
  life: number
}>

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

export function clampReefFlowIntensity(intensity: number): number {
  if (!Number.isFinite(intensity)) return REEF_FLOW_LIMITS.BASELINE_INTENSITY
  return Math.min(REEF_FLOW_LIMITS.MAX_INTENSITY, Math.max(REEF_FLOW_LIMITS.BASELINE_INTENSITY, intensity))
}

/**
 * Returns true when a powerhead display carries a fresh, positive measured
 * network throughput reading that is safe to animate (or freeze on Pause).
 */
export function hasFreshActivePumpTraffic(display: NetworkPumpDisplay | undefined): boolean {
  if (!display || !display.reading || display.reading.status !== 'fresh') return false
  const ingress = Number.isFinite(display.reading.ingressBytesPerSecond)
    ? Math.max(0, display.reading.ingressBytesPerSecond)
    : 0
  const egress = Number.isFinite(display.reading.egressBytesPerSecond)
    ? Math.max(0, display.reading.egressBytesPerSecond)
    : 0
  return ingress + egress > 0
}

/**
 * Computes the unclamped-input-safe target reef flow intensity from live
 * network powerhead display state.
 *
 * Returns calm baseline (`1.0`, `plumeActive: false`) whenever:
 * - Powerhead is `Hidden`, unconfigured, or demo/unauthenticated (`display === undefined`),
 * - Telemetry is `stale`, `unavailable`, warming up, or `0 B/s`,
 * - Aquarium is paused, hidden, or `prefers-reduced-motion` is enabled.
 */
export function computeTargetReefFlowIntensity(
  display: NetworkPumpDisplay | undefined,
  flags?: ReefFlowControlFlags,
): ReefFlowTarget {
  if (
    !display ||
    flags?.paused ||
    flags?.reducedMotion ||
    flags?.hidden ||
    !display.dynamics.active ||
    !hasFreshActivePumpTraffic(display)
  ) {
    return {
      plumeActive: false,
      throughput01: 0,
      targetIntensity: REEF_FLOW_LIMITS.BASELINE_INTENSITY,
    }
  }

  const raw = Number.isFinite(display.dynamics.totalIntensity) ? display.dynamics.totalIntensity : 0
  const throughput01 = clamp(raw, 0, 1)
  if (throughput01 <= 0) {
    return {
      plumeActive: false,
      throughput01: 0,
      targetIntensity: REEF_FLOW_LIMITS.BASELINE_INTENSITY,
    }
  }

  const span = REEF_FLOW_LIMITS.MAX_INTENSITY - REEF_FLOW_LIMITS.BASELINE_INTENSITY
  const targetIntensity = clampReefFlowIntensity(REEF_FLOW_LIMITS.BASELINE_INTENSITY + throughput01 * span)
  return {
    plumeActive: true,
    throughput01,
    targetIntensity,
  }
}

/**
 * Derives all strictly clamped physical reef coupling factors from a scalar
 * flow intensity in `[1.0, 1.65]`.
 */
export function deriveReefFlowSnapshot(
  flowIntensity: number,
  plumeVisibility: number,
  plumeActive: boolean,
): ReefFlowSnapshot {
  const clampedIntensity = clampReefFlowIntensity(flowIntensity)
  const span = REEF_FLOW_LIMITS.MAX_INTENSITY - REEF_FLOW_LIMITS.BASELINE_INTENSITY
  const surge01 = clamp((clampedIntensity - REEF_FLOW_LIMITS.BASELINE_INTENSITY) / span, 0, 1)
  const visiblePlume = plumeActive && Number.isFinite(plumeVisibility) && plumeVisibility > 0
  const clampedVisibility = visiblePlume ? clamp(plumeVisibility, 0, 1) : 0

  return Object.freeze({
    plumeActive: visiblePlume,
    throughput01: surge01,
    flowIntensity: clampedIntensity,
    coralAmplitudeScale: 1 + surge01 * (REEF_FLOW_LIMITS.MAX_CORAL_AMPLITUDE_SCALE - 1),
    coralTempoScale: 1 + surge01 * (REEF_FLOW_LIMITS.MAX_CORAL_TEMPO_SCALE - 1),
    coralLeftwardLean: surge01 * REEF_FLOW_LIMITS.MAX_CORAL_LEFTWARD_LEAN,
    plumeVisibility: clampedVisibility,
    plumeSpeedScale: visiblePlume ? clampedIntensity : 0,
    foodFlakeAdvectionX: surge01 > 0 ? -surge01 * REEF_FLOW_LIMITS.MAX_FLAKE_ADVECTION_MPS : 0,
    foodPelletAdvectionX: surge01 > 0 ? -surge01 * REEF_FLOW_LIMITS.MAX_PELLET_ADVECTION_MPS : 0,
    moteAdvectionX: surge01 > 0 ? -surge01 * REEF_FLOW_LIMITS.MAX_MOTE_DRIFT_SPEED_MPS : 0,
  })
}

export const CALM_BASELINE_REEF_FLOW: ReefFlowSnapshot = deriveReefFlowSnapshot(
  REEF_FLOW_LIMITS.BASELINE_INTENSITY,
  0,
  false,
)

/**
 * Evaluates local 3D reef current velocity (m/s) at a world water-column
 * position driven by the rear-right powerhead shooting leftward (`-X`).
 * Returns exact zero velocity at calm baseline (`flowIntensity === 1.0`).
 */
export function evaluateReefCurrentAtPosition(
  position: Readonly<{ x: number; y: number; z: number }>,
  kind: 'flake' | 'pellet',
  flow: ReefFlowSnapshot,
  outletWorld?: Readonly<{ x: number; y: number; z: number }>,
): Readonly<{ x: number; y: number; z: number }> {
  const baseVx = kind === 'flake' ? flow.foodFlakeAdvectionX : flow.foodPelletAdvectionX
  if (!Number.isFinite(baseVx) || Math.abs(baseVx) <= 1e-6) {
    return { x: 0, y: 0, z: 0 }
  }

  // Upper water column catches stronger horizontal discharge; near the sand bed
  // (y <= -1.8) current tapers gently so benthic settling stays natural.
  const heightWeight = 0.32 + 0.68 * smoothstep(-1.95, 1.85, position.y)
  let jetBoost = 0.48
  let crossZ = 0
  if (outletWorld) {
    const downstream = outletWorld.x - position.x
    const inJetAxis = downstream >= -0.4 && downstream <= 9.5
    const dy = Math.abs(position.y - outletWorld.y)
    const dz = Math.abs(position.z - outletWorld.z)
    if (inJetAxis) {
      const spread = 0.9 + Math.max(0, downstream) * 0.28
      const radialAtten = Math.exp(-((dy * dy) / (spread * spread * 1.4) + (dz * dz) / ((spread + 3.2) * (spread + 3.2))))
      const axialAtten = 1 - smoothstep(1.5, 9.2, downstream) * 0.55
      jetBoost = 0.45 + 0.55 * radialAtten * axialAtten
      // Gentle Coanda forward deflection away from the rear glass as the jet expands.
      if (kind === 'flake') {
        crossZ = Math.abs(baseVx) * 0.14 * radialAtten * axialAtten * smoothstep(-5.4, -2.0, position.z)
      }
    }
  }

  const vx = clamp(baseVx * heightWeight * jetBoost, -0.35, 0)
  const vz = clamp(crossZ, -0.06, 0.06)
  return { x: vx, y: 0, z: vz }
}

/**
 * Evaluates active particle count for a discharge plume layer given normalized
 * live throughput in `[0, 1]`. Always stays within `[0, maxCount]`.
 */
export function activePlumeParticleCount(kind: PlumeParticleKind, throughput01: number, plumeActive: boolean): number {
  if (!plumeActive) return 0
  const maxCount = kind === 'bubble' ? REEF_FLOW_LIMITS.PLUME_BUBBLE_COUNT : REEF_FLOW_LIMITS.PLUME_MOTE_COUNT
  const minCount = kind === 'bubble' ? REEF_FLOW_LIMITS.PLUME_MIN_ACTIVE_BUBBLES : REEF_FLOW_LIMITS.PLUME_MIN_ACTIVE_MOTES
  const u = clamp(throughput01, 0, 1)
  return Math.round(minCount + (maxCount - minCount) * u)
}

/**
 * Evaluates one particle in the powerhead's conical leftward discharge jet in
 * `head`-local coordinates (`+Z` = jet leftward axis, `+X` = viewer/front,
 * `+Y` = up, rear glass at `x = -0.49`, water surface at `y = +1.42`).
 */
export function evaluatePowerheadPlumeParticle(
  index: number,
  count: number,
  kind: PlumeParticleKind,
  phase: number,
  flow: ReefFlowSnapshot,
): PlumeParticleSample {
  const safeCount = Math.max(1, count)
  const seedBase = kind === 'bubble' ? index * 7 + 11 : index * 7 + 409
  const h0 = hash01(seedBase + 1)
  const h1 = hash01(seedBase + 2)
  const h2 = hash01(seedBase + 3)
  const h3 = hash01(seedBase + 4)
  const h4 = hash01(seedBase + 5)

  // Deterministic staggered offset keeps index 0 near the collar at phase 0
  // while breaking regular ring bands across the jet.
  const birthOffset = (index + 0.35 + (h0 - 0.5) * 0.28) / safeCount
  const rawLife = (phase + birthOffset) % 1
  const life = rawLife < 0 ? rawLife + 1 : rawLife

  const surge01 = clamp(flow.throughput01, 0, 1)
  const isBubble = kind === 'bubble'

  // Submerged turbulent circular jet deceleration: brisk exit from the nozzle
  // collar that slows naturally as it entrains surrounding reef water.
  const baseTravel = isBubble ? 4.8 + surge01 * 3.4 : 5.6 + surge01 * 3.9
  const travel = baseTravel * (0.82 + 0.36 * h1)
  const axialProgress = 1 - Math.pow(1 - life, isBubble ? 1.52 : 1.42)
  const z = REEF_FLOW_LIMITS.PLUME_OUTLET_Z + axialProgress * travel

  // Conical spread (~10-13 deg half-angle) with subtle helical vortex curl.
  const collarR = (isBubble ? 0.035 : 0.05) + h2 * (REEF_FLOW_LIMITS.PLUME_COLLAR_RADIUS - 0.05)
  const coneGrowth = (isBubble ? 0.78 : 1.08) * Math.pow(life, 0.92) * (0.34 + 0.66 * h3)
  const radius = collarR + coneGrowth
  const spinDir = h4 >= 0.5 ? 1 : -1
  const baseAngle = h1 * TAU
  const swirl = baseAngle + life * (1.7 + 1.35 * surge01) * spinDir + 0.32 * Math.sin(life * 7.2 + h0 * TAU)
  const turbulenceAmp = (0.045 + 0.055 * surge01) * life
  const curlY = turbulenceAmp * Math.sin(life * 5.6 + h2 * TAU)
  const curlX = turbulenceAmp * 0.75 * Math.cos(life * 4.8 - h3 * TAU)

  // Buoyant micro-bubbles curve gently upward as jet speed decays; neutrally
  // buoyant motes drift subtly downward/forward into mid-water LED beams.
  const buoyancyY = isBubble ? 0.30 * life * life : -0.14 * life * life
  const wallDeflectX = (isBubble ? 0.24 : 0.38) * life * (0.45 + 0.55 * life)

  const x = clamp(
    Math.cos(swirl) * radius + wallDeflectX + curlX,
    REEF_FLOW_LIMITS.PLUME_MIN_LOCAL_X,
    REEF_FLOW_LIMITS.PLUME_MAX_LOCAL_X,
  )
  const y = clamp(
    Math.sin(swirl) * radius * 0.86 + buoyancyY + curlY,
    REEF_FLOW_LIMITS.PLUME_MIN_LOCAL_Y,
    REEF_FLOW_LIMITS.PLUME_MAX_LOCAL_Y,
  )

  const fadeIn = smoothstep(0, isBubble ? 0.06 : 0.09, life)
  const fadeOut = 1 - smoothstep(isBubble ? 0.58 : 0.50, 1.0, life)
  const visibility = clamp(flow.plumeVisibility, 0, 1)
  const densityBoost = isBubble ? 0.74 + 0.26 * surge01 : 0.54 + 0.34 * surge01
  const alpha = fadeIn * fadeOut * visibility * densityBoost * (0.72 + 0.28 * h4)
  const scale = isBubble
    ? (0.56 + 0.68 * h4) * (0.86 + 0.32 * life) * (0.88 + 0.18 * surge01)
    : (0.62 + 0.78 * h4) * (0.90 + 0.26 * life) * (0.88 + 0.16 * surge01)

  return { x, y, z, scale, alpha, seed: h0, life }
}

export type ReefFlowController = Readonly<{
  setDisplay(display: NetworkPumpDisplay | undefined): void
  step(dtSeconds: number, flags?: ReefFlowControlFlags): ReefFlowSnapshot
  getSnapshot(): ReefFlowSnapshot
  getCoralPhaseOffset(): number
  getMoteDriftAccumX(): number
  resetToBaseline(): ReefFlowSnapshot
}>

/**
 * Stateful, exponentially damped reef-flow coupler shared across the WebGPU
 * powerhead plume, coral tentacle sway, drifting food flakes, and water-column
 * motes. Accumulates continuous phase/drift offsets so traffic changes never
 * teleport corals or motes, freezes cleanly on Pause/hidden tabs, and snaps to
 * calm static baseline on `prefers-reduced-motion`.
 */
export function createReefFlowController(): ReefFlowController {
  let display: NetworkPumpDisplay | undefined
  let currentIntensity: number = REEF_FLOW_LIMITS.BASELINE_INTENSITY
  let currentPlumeVisibility = 0
  let plumeFrozenVisible = false
  let coralPhaseOffset = 0
  let moteDriftAccumX = 0
  let snapshot: ReefFlowSnapshot = CALM_BASELINE_REEF_FLOW

  function rebuildSnapshot(plumeActive: boolean): ReefFlowSnapshot {
    snapshot = deriveReefFlowSnapshot(currentIntensity, currentPlumeVisibility, plumeActive)
    return snapshot
  }

  return Object.freeze({
    setDisplay(next: NetworkPumpDisplay | undefined) {
      display = next
      if (!next || !hasFreshActivePumpTraffic(next)) {
        // Hide the discharge plume immediately when the powerhead is Hidden,
        // unauthenticated/demo, stale, unavailable, or 0 B/s.
        plumeFrozenVisible = false
        currentPlumeVisibility = 0
        rebuildSnapshot(false)
        return
      }
      if (next.dynamics.active) {
        plumeFrozenVisible = true
        if (currentPlumeVisibility <= 0) {
          currentPlumeVisibility = 1
        }
        rebuildSnapshot(true)
      } else if (next.statusBadge === 'Paused') {
        // Preserve frozen plume visibility across Pause while fresh traffic exists.
        rebuildSnapshot(plumeFrozenVisible)
      } else {
        plumeFrozenVisible = false
        currentPlumeVisibility = 0
        rebuildSnapshot(false)
      }
    },

    step(dtSeconds: number, flags?: ReefFlowControlFlags): ReefFlowSnapshot {
      if (flags?.reducedMotion) {
        currentIntensity = REEF_FLOW_LIMITS.BASELINE_INTENSITY
        currentPlumeVisibility = 0
        plumeFrozenVisible = false
        coralPhaseOffset = 0
        moteDriftAccumX = 0
        return rebuildSnapshot(false)
      }

      if (flags?.paused || flags?.hidden || !Number.isFinite(dtSeconds) || dtSeconds <= 0) {
        const keepFrozenPlume = Boolean(display && hasFreshActivePumpTraffic(display) && plumeFrozenVisible)
        if (!keepFrozenPlume) {
          currentPlumeVisibility = 0
          plumeFrozenVisible = false
        }
        return rebuildSnapshot(keepFrozenPlume)
      }

      const target = computeTargetReefFlowIntensity(display, flags)
      const safeDt = Math.min(dtSeconds, 0.25)
      const alpha = 1 - Math.exp(-REEF_FLOW_LIMITS.SMOOTHING_RATE_HZ * safeDt)
      currentIntensity = clampReefFlowIntensity(
        currentIntensity + (target.targetIntensity - currentIntensity) * alpha,
      )
      if (Math.abs(currentIntensity - target.targetIntensity) < 1e-4) {
        currentIntensity = target.targetIntensity
      }

      if (target.plumeActive) {
        plumeFrozenVisible = true
        currentPlumeVisibility = clamp(currentPlumeVisibility + (1 - currentPlumeVisibility) * Math.min(1, safeDt * 4.5), 0, 1)
      } else {
        plumeFrozenVisible = false
        currentPlumeVisibility = 0
      }

      const next = rebuildSnapshot(target.plumeActive)
      coralPhaseOffset += safeDt * (next.coralTempoScale - 1)
      moteDriftAccumX += safeDt * next.moteAdvectionX
      return next
    },

    getSnapshot(): ReefFlowSnapshot {
      return snapshot
    },

    getCoralPhaseOffset(): number {
      return coralPhaseOffset
    },

    getMoteDriftAccumX(): number {
      return moteDriftAccumX
    },

    resetToBaseline(): ReefFlowSnapshot {
      currentIntensity = REEF_FLOW_LIMITS.BASELINE_INTENSITY
      currentPlumeVisibility = 0
      plumeFrozenVisible = false
      coralPhaseOffset = 0
      moteDriftAccumX = 0
      return rebuildSnapshot(false)
    },
  })
}
