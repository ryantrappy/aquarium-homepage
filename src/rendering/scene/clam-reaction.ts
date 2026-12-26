export const TRIDACNA_CLAM_CORAL_ID = 'coral_17_tridacna_clam_rightfront'

export type ClamReactionPhase = 'relaxed' | 'retracting' | 'holding' | 'recovering'

export type ClamDemoMode = 'retracted' | 'relaxed'

export type ClamSunDirection = Readonly<{
  x: number
  y: number
  z: number
}>

export type ClamWorldTarget = Readonly<{
  x: number
  y: number
  z: number
  radius: number
}>

export type ClamShadowSwimmer = Readonly<{
  id?: string
  x: number
  y: number
  z: number
  radius: number
}>

export type ClamShadowEvaluation = Readonly<{
  triggered: boolean
  strongestIntensity: number
  triggeringId?: string
}>

export type ClamReactionConfig = Readonly<{
  /** Fast protective neuromuscular flinch duration in seconds (~0.18-0.30 s). */
  retractDurationSec: number
  /** Brief tucked hold duration at peak retraction (~0.6-1.0 s). */
  holdDurationSec: number
  /** Smooth cautious re-extension duration (~3.5-5.0 s). */
  recoverDurationSec: number
  /** Post-recovery cooldown before overhead fish shadows may trigger again (~4 s). */
  shadowCooldownSec: number
  /** Minimum interval after a flinch starts before a manual tap may re-trigger. */
  tapCooldownSec: number
  /** Maximum retract value during recovery at which a deliberate tap can re-flinch. */
  tapRetriggerMaxRetract: number
  /** Gentle continuous mantle/siphon breathing frequency in Hz (~0.18-0.28 Hz). */
  breathHz: number
  /** Minimum height above the clam mantle plane for an overhead fish shadow trigger (m). */
  shadowMinHeightM: number
  /** Maximum height above the clam mantle plane for an overhead fish shadow trigger (m). */
  shadowMaxHeightM: number
  /** Cone spread per meter of fish height above the clam mantle. */
  shadowConeSpread: number
  /** Multiplier applied to clam mantle radius when sizing the detection cone base. */
  clamRadiusScale: number
  /** Multiplier applied to fish body radius when sizing shadow coverage. */
  fishRadiusScale: number
  /** Minimum swimmer body radius (m) required to cast a detectable shadow. */
  minSwimmerRadiusM: number
  /** Direction vector pointing toward the overhead reef LED key light. */
  sunDirection: ClamSunDirection
}>

const DEFAULT_KEY_LIGHT_LEN = Math.hypot(0.95, 9.2, 0.45)

export const DEFAULT_CLAM_SUN_DIRECTION: ClamSunDirection = Object.freeze({
  x: 0.95 / DEFAULT_KEY_LIGHT_LEN,
  y: 9.2 / DEFAULT_KEY_LIGHT_LEN,
  z: 0.45 / DEFAULT_KEY_LIGHT_LEN,
})

export const DEFAULT_CLAM_REACTION_CONFIG: ClamReactionConfig = Object.freeze({
  retractDurationSec: 0.24,
  holdDurationSec: 0.80,
  recoverDurationSec: 4.2,
  shadowCooldownSec: 4.2,
  tapCooldownSec: 1.2,
  tapRetriggerMaxRetract: 0.65,
  breathHz: 0.22,
  shadowMinHeightM: 0.04,
  shadowMaxHeightM: 2.8,
  shadowConeSpread: 0.16,
  clamRadiusScale: 0.95,
  fishRadiusScale: 1.15,
  minSwimmerRadiusM: 0.03,
  sunDirection: DEFAULT_CLAM_SUN_DIRECTION,
})

export type ClamReactionSnapshot = Readonly<{
  phase: ClamReactionPhase
  /** Normalized retraction factor in `[0, 1]` (`0` = relaxed open, `1` = fully retracted). */
  retract: number
  /** Accumulated continuous breathing clock in seconds (freezes identically on pause/reduced motion). */
  breathTime: number
  /** Seconds remaining before another overhead fish shadow can trigger a flinch. */
  shadowCooldownRemaining: number
  /** Seconds remaining before another direct tap can trigger a flinch. */
  tapCooldownRemaining: number
  /** Total number of flinches triggered since creation/reset. */
  triggerCount: number
  /** Optional demo pose override (`'retracted'` or `'relaxed'`). */
  demoMode?: ClamDemoMode
}>

export type ClamStepOptions = Readonly<{
  paused?: boolean
  reducedMotion?: boolean
  clamTarget?: ClamWorldTarget
  swimmers?: readonly ClamShadowSwimmer[]
}>

export type ClamReactionController = {
  step(dtSeconds: number, options?: ClamStepOptions): ClamReactionSnapshot
  triggerShadow(): boolean
  triggerTap(options?: { force?: boolean }): boolean
  setDemoMode(mode?: ClamDemoMode): ClamReactionSnapshot
  getSnapshot(): ClamReactionSnapshot
  reset(): ClamReactionSnapshot
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

/** Fast-start neuromuscular ease-out curve for the protective flinch (`0 -> 1`). */
export function evaluateClamFlinchCurve(u: number): number {
  const t = clamp01(u)
  const inv = 1 - t
  return 1 - inv * inv * inv
}

/** Smooth C2-continuous recovery curve (`1 -> 0`) with gentle initial caution and soft settling. */
export function evaluateClamRecoveryCurve(u: number): number {
  const t = clamp01(u)
  const smoother = t * t * t * (t * (t * 6 - 15) + 10)
  return 1 - smoother
}

/**
 * Parses the optional `?clamDemo=retracted` / `?clamDemo=relaxed` look-dev query parameter
 * so WebGPU close-ups can be compared cleanly in both dev and production builds.
 */
export function resolveClamDemoMode(search: string | undefined): ClamDemoMode | undefined {
  if (!search) return undefined
  const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    .get('clamDemo')
    ?.trim()
    .toLowerCase()
  if (raw === 'retracted' || raw === 'flinched') return 'retracted'
  if (raw === 'relaxed' || raw === 'open') return 'relaxed'
  return undefined
}

/**
 * Evaluates whether any swimming fish casts an overhead shadow / passes within the
 * photosensitive detection cone above the Tridacna clam mantle.
 */
export function evaluateClamShadowTrigger(
  clam: ClamWorldTarget | undefined,
  swimmers: readonly ClamShadowSwimmer[] | undefined,
  config: Partial<ClamReactionConfig> = {},
): ClamShadowEvaluation {
  if (
    !clam
    || !swimmers
    || swimmers.length === 0
    || !Number.isFinite(clam.x)
    || !Number.isFinite(clam.y)
    || !Number.isFinite(clam.z)
    || !Number.isFinite(clam.radius)
    || clam.radius <= 0
  ) {
    return { triggered: false, strongestIntensity: 0 }
  }

  const cfg: ClamReactionConfig = { ...DEFAULT_CLAM_REACTION_CONFIG, ...config }
  const sunY = Math.max(0.2, Number.isFinite(cfg.sunDirection.y) ? cfg.sunDirection.y : DEFAULT_CLAM_SUN_DIRECTION.y)
  const slopeX = (Number.isFinite(cfg.sunDirection.x) ? cfg.sunDirection.x : DEFAULT_CLAM_SUN_DIRECTION.x) / sunY
  const slopeZ = (Number.isFinite(cfg.sunDirection.z) ? cfg.sunDirection.z : DEFAULT_CLAM_SUN_DIRECTION.z) / sunY

  let strongestIntensity = 0
  let triggeringId: string | undefined

  for (const fish of swimmers) {
    if (
      !Number.isFinite(fish.x)
      || !Number.isFinite(fish.y)
      || !Number.isFinite(fish.z)
      || !Number.isFinite(fish.radius)
      || fish.radius < cfg.minSwimmerRadiusM
    ) {
      continue
    }
    const h = fish.y - clam.y
    if (h < cfg.shadowMinHeightM || h > cfg.shadowMaxHeightM) continue

    // Project fish position along the overhead LED sun vector onto the clam mantle plane.
    const shadowX = fish.x - h * slopeX
    const shadowZ = fish.z - h * slopeZ
    const horizDist = Math.hypot(shadowX - clam.x, shadowZ - clam.z)
    const coneRadius = clam.radius * cfg.clamRadiusScale + fish.radius * cfg.fishRadiusScale + h * cfg.shadowConeSpread
    if (horizDist > coneRadius || coneRadius <= 0) continue

    const radialFactor = 1 - (horizDist / coneRadius) * (horizDist / coneRadius)
    const heightSpan = Math.max(0.1, cfg.shadowMaxHeightM - cfg.shadowMinHeightM)
    const heightFactor = 1 - 0.55 * clamp01((h - cfg.shadowMinHeightM) / heightSpan)
    const intensity = clamp01(radialFactor * heightFactor)
    if (intensity > strongestIntensity) {
      strongestIntensity = intensity
      triggeringId = fish.id
    }
  }

  return strongestIntensity > 0
    ? { triggered: true, strongestIntensity, triggeringId }
    : { triggered: false, strongestIntensity: 0 }
}

/**
 * Creates a deterministic, pure-TypeScript controller driving the WebGPU Tridacna clam's
 * continuous mantle breathing, overhead shadow flinch, direct tap trigger, cooldown damping,
 * smooth recovery, and exact Pause / `prefers-reduced-motion` freeze.
 */
export function createClamReactionController(
  overrides: Partial<ClamReactionConfig> = {},
): ClamReactionController {
  const config: ClamReactionConfig = {
    ...DEFAULT_CLAM_REACTION_CONFIG,
    ...overrides,
  }

  let phase: ClamReactionPhase = 'relaxed'
  let phaseElapsed = 0
  let startRetract = 0
  let retract = 0
  let breathTime = 0
  let shadowCooldownRemaining = 0
  let tapCooldownRemaining = 0
  let triggerCount = 0
  let demoMode: ClamDemoMode | undefined

  function snapshot(): ClamReactionSnapshot {
    if (demoMode === 'retracted') {
      return {
        phase: 'holding',
        retract: 1,
        breathTime: 0,
        shadowCooldownRemaining: 0,
        tapCooldownRemaining: 0,
        triggerCount,
        demoMode,
      }
    }
    if (demoMode === 'relaxed') {
      return {
        phase: 'relaxed',
        retract: 0,
        breathTime: 0,
        shadowCooldownRemaining: 0,
        tapCooldownRemaining: 0,
        triggerCount,
        demoMode,
      }
    }
    return {
      phase,
      retract,
      breathTime,
      shadowCooldownRemaining,
      tapCooldownRemaining,
      triggerCount,
    }
  }

  function startFlinch(): boolean {
    phase = 'retracting'
    phaseElapsed = 0
    startRetract = retract
    tapCooldownRemaining = config.tapCooldownSec
    triggerCount++
    return true
  }

  function triggerShadow(): boolean {
    if (demoMode) return false
    if (phase !== 'relaxed' || shadowCooldownRemaining > 0) return false
    return startFlinch()
  }

  function triggerTap(options?: { force?: boolean }): boolean {
    if (demoMode && !options?.force) return false
    if (options?.force) {
      demoMode = undefined
      return startFlinch()
    }
    if (phase === 'retracting' || phase === 'holding') return false
    if (tapCooldownRemaining > 0) return false
    if (phase === 'recovering' && retract > config.tapRetriggerMaxRetract) return false
    return startFlinch()
  }

  function step(dtSeconds: number, options: ClamStepOptions = {}): ClamReactionSnapshot {
    if (demoMode) return snapshot()
    if (options.paused || options.reducedMotion) return snapshot()

    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(dtSeconds, 0.5) : 0

    // Evaluate overhead fish shadow triggers before integrating the current tick so
    // a newly overhead fish starts the protective flinch cleanly on the same frame.
    if (options.clamTarget && options.swimmers && options.swimmers.length > 0) {
      if (phase === 'relaxed' && shadowCooldownRemaining <= 0) {
        const hit = evaluateClamShadowTrigger(options.clamTarget, options.swimmers, config)
        if (hit.triggered) triggerShadow()
      }
    }

    if (dt <= 0) return snapshot()

    breathTime += dt
    if (tapCooldownRemaining > 0) {
      tapCooldownRemaining = Math.max(0, tapCooldownRemaining - dt)
    }

    let remaining = dt
    // Integrate across phase boundaries accurately even for larger test steps.
    for (let guard = 0; guard < 6 && remaining > 0; guard++) {
      if (phase === 'relaxed') {
        retract = 0
        if (shadowCooldownRemaining > 0) {
          shadowCooldownRemaining = Math.max(0, shadowCooldownRemaining - remaining)
        }
        remaining = 0
      } else if (phase === 'retracting') {
        const dur = Math.max(1e-4, config.retractDurationSec)
        const need = Math.max(0, dur - phaseElapsed)
        const advance = Math.min(remaining, need)
        phaseElapsed += advance
        remaining -= advance
        const u = clamp01(phaseElapsed / dur)
        retract = startRetract + (1 - startRetract) * evaluateClamFlinchCurve(u)
        if (phaseElapsed >= dur - 1e-7) {
          retract = 1
          phase = 'holding'
          phaseElapsed = 0
        }
      } else if (phase === 'holding') {
        const dur = Math.max(0, config.holdDurationSec)
        const need = Math.max(0, dur - phaseElapsed)
        const advance = Math.min(remaining, need)
        phaseElapsed += advance
        remaining -= advance
        retract = 1
        if (phaseElapsed >= dur - 1e-7) {
          phase = 'recovering'
          phaseElapsed = 0
        }
      } else {
        const dur = Math.max(1e-4, config.recoverDurationSec)
        const need = Math.max(0, dur - phaseElapsed)
        const advance = Math.min(remaining, need)
        phaseElapsed += advance
        remaining -= advance
        const u = clamp01(phaseElapsed / dur)
        retract = evaluateClamRecoveryCurve(u)
        if (phaseElapsed >= dur - 1e-7) {
          retract = 0
          phase = 'relaxed'
          phaseElapsed = 0
          shadowCooldownRemaining = config.shadowCooldownSec
        }
      }
    }

    return snapshot()
  }

  function setDemoMode(mode?: ClamDemoMode): ClamReactionSnapshot {
    demoMode = mode
    return snapshot()
  }

  function reset(): ClamReactionSnapshot {
    phase = 'relaxed'
    phaseElapsed = 0
    startRetract = 0
    retract = 0
    breathTime = 0
    shadowCooldownRemaining = 0
    tapCooldownRemaining = 0
    triggerCount = 0
    demoMode = undefined
    return snapshot()
  }

  return {
    step,
    triggerShadow,
    triggerTap,
    setDemoMode,
    getSnapshot: snapshot,
    reset,
  }
}
