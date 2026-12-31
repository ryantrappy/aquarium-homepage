import * as THREE from 'three'
import { FLAGTAIL_GROUPER_ID, isInvertebrateSpecies } from '../../lib/fish'
import { getSpeciesBehaviorProfile, type BehaviorState, type HabitatAnchor } from '../../lib/fish-behavior'
import { INVERTEBRATE_MAX_SAND_Z } from './aragonite-sand'
import { advanceFishBehavior, createFishBehaviorInstance, dispatchBehaviorEvent, getMotionIntent, getNavigationRequest, reportNavigationOutcome, type FishBehaviorInstance } from '../../simulation/behavior-runtime'
import { evaluateLargeFishAvoidanceHeading, evaluateSchoolingSteering, isGroupSchoolingSpecies, LARGE_FISH_AVOIDANCE_MIN_LENGTH_M, type SchoolingPeer } from './schooling-navigation'
import { evaluateAnchorInteractionOffset, isSpeciesCompatibleWithAnchor, resolveSafeAnchorInteractionTarget } from './habitat-anchor-interactions'
import { createFishExtensionRuntime, EMPTY_FISH_EXTENSIONS, type FishExtensionConfig, type FishExtensionSnapshot } from '../../simulation/fish-extensions'
import { findWaterRoute, isWaterSegmentSafe, isWithinDepthAwareWaterBounds, orderHabitatAnchorsForRequest, resolveHabitatRoute, type AxisAlignedBox, type HabitatAnchorLocation, type MaxAbsXAtDepth, type SolidObstacleVolume, type Vec3 } from '../../simulation/habitat-navigation'
import { findMeshRoute, type CapsuleClearanceQuery, type MeshNavigationBudget, type MeshNavigationWorkBudget, type MeshNavigationWorkReport } from '../../simulation/mesh-navigation'
import { simulationSubsteps } from './clock'
import { fishBodyRadiusM, fishRenderLength, ANCHOR_APPROACH_MARGIN_M } from './fish-scale'
import { evaluateTieredVerticalDepthRange } from './fish-spawn'
import {
  computeCurvilinearStepVector,
  computeHeadingLockedStepVector,
  computeLookaheadTarget,
  computeMaxBiomechanicalYawRate,
  evaluateTurnSpeedFactor,
  getRigArchetypeForSpecies,
  stepFishTurnKinematics,
  type FishTurnKinematics,
} from './fish-turning'
import {
  computeCuriousFishGoal,
  evaluateGlassTapStartleDuration,
  GLASS_TAP_STARTLE_RADIUS_M,
  isShyGlassTapSpecies,
  rankShyCoverCandidates,
  type CuriousFishGoal,
  type PointerCuriosityCue,
} from './pointer-reactions'

export type CatmullRomSwimCurveOptions = {
  closed?: boolean
  tension?: number
  samplesPerSegment?: number
}

/**
 * Generates a smooth, continuous 3D swimming spline using `THREE.CatmullRomCurve3`
 * (`AQ-97` AC #1) from a sequence of 3D control waypoints.
 */
export function generateCatmullRomSwimCurve(
  waypoints: readonly Vec3[],
  options: CatmullRomSwimCurveOptions = {},
): { curve: THREE.CatmullRomCurve3; sampledPath: Vec3[] } {
  const validWaypoints = waypoints.filter(
    pt => Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z),
  )
  if (validWaypoints.length < 2) {
    const fallback = validWaypoints[0] ?? { x: 0, y: 0, z: 0 }
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fallback.x, fallback.y, fallback.z),
      new THREE.Vector3(fallback.x, fallback.y, fallback.z),
    ])
    return { curve, sampledPath: validWaypoints.map(pt => ({ ...pt })) }
  }
  const tension = Number.isFinite(options.tension) ? Math.min(1, Math.max(0, options.tension!)) : 0.45
  const samplesPerSegment = Number.isSafeInteger(options.samplesPerSegment) && options.samplesPerSegment! >= 2
    ? options.samplesPerSegment!
    : 4
  const points3 = validWaypoints.map(pt => new THREE.Vector3(pt.x, pt.y, pt.z))
  const curve = new THREE.CatmullRomCurve3(points3, Boolean(options.closed), 'catmullrom', tension)
  const totalSamples = Math.max(2, (validWaypoints.length - 1) * samplesPerSegment)
  const sampledPath = curve.getPoints(totalSamples).map(vec => ({
    x: vec.x,
    y: vec.y,
    z: vec.z,
  }))
  return { curve, sampledPath }
}

/**
 * Smooths a multi-waypoint water route with `THREE.CatmullRomCurve3` while verifying
 * that every sampled spline chord remains obstacle-safe inside `waterBounds` (`AQ-97` AC #1).
 * Falls back to the original route if any spline chord would clip rock or glass bounds.
 */
export function smoothWaterRouteWithCatmullRom(
  waypoints: readonly Vec3[],
  waterBounds: AxisAlignedBox,
  obstacles: readonly SolidObstacleVolume[],
  fishClearanceRadius: number,
  options: CatmullRomSwimCurveOptions = {},
): Vec3[] {
  if (waypoints.length < 3) return waypoints.map(pt => ({ ...pt }))
  const { sampledPath } = generateCatmullRomSwimCurve(waypoints, options)
  for (let i = 1; i < sampledPath.length; i++) {
    if (
      !isWaterSegmentSafe({
        start: sampledPath[i - 1]!,
        target: sampledPath[i]!,
        waterBounds,
        obstacles,
        fishClearanceRadius,
      })
    ) {
      return waypoints.map(pt => ({ ...pt }))
    }
  }
  return sampledPath
}

/**
 * Evaluates the swim-speed-synchronized local body flexion rate (`AQ-97` AC #2, #5).
 * Returns 0 synchronously when paused or under `prefers-reduced-motion`.
 */
export function evaluateSwimSpeedSynchronizedFlexRate(
  speedMps: number,
  cruiseSpeedMps: number,
  animationPlaybackRate = 1,
  options: { paused?: boolean; reducedMotion?: boolean } = {},
): number {
  if (options.paused || options.reducedMotion) return 0
  const safeSpeed = Number.isFinite(speedMps) ? Math.max(0, speedMps) : 0
  const safeCruise = Number.isFinite(cruiseSpeedMps) && cruiseSpeedMps > 0 ? cruiseSpeedMps : 0.35
  const safePlayback = Number.isFinite(animationPlaybackRate) ? Math.max(0, animationPlaybackRate) : 1
  const normalizedSpeed = Math.min(2.5, safeSpeed / safeCruise)
  return (0.55 + Math.min(1.7, normalizedSpeed * 1.15)) * safePlayback
}

export type MeshNavigationConfig = {
  /** World positions, bounds and collider queries share meter units in mesh mode. */
  units: 'meter'
  spacingM: number
  budget: MeshNavigationBudget
  movementBudget: MeshNavigationWorkBudget
  queryCapsule?: CapsuleClearanceQuery
  /** Species-scoped soft tissue access; rigid geometry remains in every query. */
  queryCapsuleForSpecies?: Readonly<Record<string, CapsuleClearanceQuery>>
}
export function meshQueryForSpecies(config: MeshNavigationConfig, speciesId: string): CapsuleClearanceQuery | undefined {
  return config.queryCapsuleForSpecies?.[speciesId] ?? config.queryCapsule
}
export type WaterHabitat = { bounds: AxisAlignedBox; archOpening?: Vec3; maxAbsXAtDepth?: MaxAbsXAtDepth; obstacles: SolidObstacleVolume[]; anchors: HabitatAnchorLocation[]; meshNavigation?: MeshNavigationConfig }
export type SwimmingFish = {
  id: string; speciesId: string; behavior: FishBehaviorInstance; position: Vec3
  yaw: number; pitch: number; bank: number; speed: number; clearance: number
  route: readonly Vec3[]; waypoint: number; random: number; startleSeconds: number
  routeGeneration: number; targetWait: number; navigationAnchor?: HabitatAnchor
  extensions: ReturnType<typeof createFishExtensionRuntime>; animationPlaybackRate: number
  /** Power through a stroke, applied before speed damping and collision checks. */
  strokeThrust?: number
  turnKinematics: FishTurnKinematics
  /** Explicit world-meter query radius; legacy `clearance` is not metric. */
  collisionRadiusM?: number
  /** Cumulative active simulation time in seconds for synchronized school station shifts. */
  simulationSeconds?: number
  /** Smoothed angular yaw velocity (rad/s) for continuous, jerk-free turning inertia. */
  yawVelocityRadPerSec?: number
  /** Smoothed angular pitch velocity (rad/s) for continuous, jerk-free climbing/diving. */
  pitchVelocityRadPerSec?: number
  /** Smoothed blend factor [0, 1] between `rawTarget` and `candidateLookahead`. */
  lookaheadBlend?: number
  /** World origin of an active localized glass-tap startle; cleared once startleSeconds reaches 0. */
  startleOrigin?: Vec3
  /** Optional gentle category-based reef territory preference (-1 left, 0 center, +1 right; AQ-208). */
  preferredTerritorySector?: LateralSector
}
export type SwimmingFishCollisionOptions = { collisionRadiusM?: number; initialYaw?: number }
export const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
/** AQ-49 AC #6: pitch bounds per mode. Legacy/AABB keeps the ±0.28 rad clamp;
 * metric (mesh) mode caps normal cruising pitch by species archetype (±24°–37°)
 * while still allowing steeper vertical travel up to ±π/2 on explicit vertical
 * chimney segments, rate-limited to 1.2 rad/s per substep. */
export const MAX_PITCH_RAD_LEGACY = 0.28
export const MAX_PITCH_RAD_METRIC = Math.PI / 2
export const MAX_PITCH_RATE_RAD_PER_SEC_METRIC = 1.2
export const MAX_PITCH_RAD_RIGID_DISC = 0.42
export const MAX_PITCH_RAD_LABRIFORM_CRUISER = 0.46
export const MAX_PITCH_RAD_AGILE_SWIMMER = 0.64

// The tall sailfin changes depth with its pectorals. Keep its body close
// to level even when a waypoint is directly above it or it turns at the glass.
// The capsule-checked glide along the route can still carry it vertically.
function allowsSteepPitch(speciesId: string): boolean {
  return speciesId !== 'desjardins-sailfin-tang'
}

/**
 * Resolves the realistic maximum pitch magnitude (rad) for a species in metric
 * mode. Laterally compressed disc tangs/butterflyfish/angelfish stay within
 * ±24°–26° during normal angled swimming; agile swimmers allow ±37°. Explicit
 * near-vertical shafts allow up to `MAX_PITCH_RAD_METRIC` for species that
 * can pitch into the passage.
 */
export function maxMetricPitchRadForSpecies(
  speciesId: string,
  horizontalDist = 1,
  verticalDist = 0,
): number {
  if (horizontalDist < 0.02 && Math.abs(verticalDist) > 1e-4 && allowsSteepPitch(speciesId)) {
    return MAX_PITCH_RAD_METRIC
  }
  switch (getRigArchetypeForSpecies(speciesId)) {
    case 'labriform_rigid_disc':
      return MAX_PITCH_RAD_RIGID_DISC
    case 'labriform_cruiser':
    case 'banner_hoverer':
      return MAX_PITCH_RAD_LABRIFORM_CRUISER
    default:
      return MAX_PITCH_RAD_AGILE_SWIMMER
  }
}

/**
 * Advances one angular axis (yaw or pitch) with proportional feathering and
 * bounded angular acceleration, eliminating bang-bang velocity snaps while
 * strictly respecting the caller's per-substep rate cap.
 */
export function stepDampedAngularAxis(input: {
  errorRad: number
  currentVelocityRadPerSec: number
  maxRateRadPerSec: number
  maxAccelRadPerSec2: number
  proportionalGain: number
  dt: number
}): { stepRad: number; velocityRadPerSec: number } {
  const { errorRad, currentVelocityRadPerSec, maxRateRadPerSec, maxAccelRadPerSec2, proportionalGain, dt } = input
  if (!(dt > 0) || !Number.isFinite(dt) || !(maxRateRadPerSec > 0) || !Number.isFinite(errorRad)) {
    return { stepRad: 0, velocityRadPerSec: 0 }
  }
  const safeVel = Number.isFinite(currentVelocityRadPerSec) ? currentVelocityRadPerSec : 0
  const safeAccel = Math.max(1e-4, Number.isFinite(maxAccelRadPerSec2) ? maxAccelRadPerSec2 : 8)
  const absError = Math.abs(errorRad)
  let desiredRate = 0
  if (absError > 1e-5) {
    const propRate = errorRad * proportionalGain
    const brakeRate = Math.sign(errorRad) * Math.sqrt(2 * safeAccel * absError)
    const feathered = Math.abs(propRate) < Math.abs(brakeRate) ? propRate : brakeRate
    desiredRate = clamp(feathered, -maxRateRadPerSec, maxRateRadPerSec)
  }
  const maxDv = safeAccel * dt
  const nextVel = clamp(
    safeVel + clamp(desiredRate - safeVel, -maxDv, maxDv),
    -maxRateRadPerSec,
    maxRateRadPerSec,
  )
  let stepRad = nextVel * dt
  let outVel = nextVel
  // Prevent tiny final-frame overshoot only when stopping on target stays within
  // the angular-acceleration budget (so velocity never snaps discontinuously).
  if (absError > 1e-5 && Math.sign(stepRad) === Math.sign(errorRad) && Math.abs(stepRad) > absError && Math.abs(errorRad / dt - safeVel) <= maxDv) {
    stepRad = errorRad
    outVel = stepRad / dt
  }
  return { stepRad, velocityRadPerSec: outVel }
}
export function seedForId(id: string) { let seed = 2166136261; for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619); return seed >>> 0 }

/**
 * Anchor-approach clearance (AQ-82 AC #3): navigation to and holding at a
 * habitat anchor uses the fish's physical body radius plus a small margin,
 * not the legacy 0.5 m habitat clearance. The anchor is a measured point
 * (socket-derived, or a ledge/burrow placed proud of the rock), so the
 * comfort envelope would strand the fish outside the interaction zone it
 * is supposed to enter; the body radius is the true collision size (AQ-85).
 */
export function anchorApproachClearanceM(fish: SwimmingFish): number {
  return fishBodyRadiusM(fish.speciesId) + ANCHOR_APPROACH_MARGIN_M
}
/** A fish within this distance of a compatible anchor counts as "at" it. */
export const ANCHOR_HOLD_RADIUS_M = 0.8
/** How often a fish holding at an anchor re-checks that it should stay. */
export const ANCHOR_HOLD_REFRESH_SECONDS = 0.25

function isAnchorDepthAllowed(location: HabitatAnchorLocation, range: readonly [number, number] | undefined): boolean {
  const y = location.position.y
  // A clownfish follows its actual host when a custom layout places the
  // anemone outside the habitat's normal cruising band, and compatible client
  // fish descend from midwater to visit a perched cleaner shrimp station.
  return Number.isFinite(y) && (location.anchor === 'hostAnemone' || location.anchor === 'cleaningStation' || !range || (y >= range[0] && y <= range[1]))
}

/**
 * Nearest compatible anchor location of `anchor` within holding range, or
 * undefined. Compatibility is the profile check from AQ-45 (never a
 * substituted anchor type), plus the location's own species list.
 */
function nearestCompatibleAnchor(fish: SwimmingFish, habitat: WaterHabitat, anchor: HabitatAnchor): HabitatAnchorLocation | undefined {
  let best: HabitatAnchorLocation | undefined
  let bestDistance = Infinity
  const range = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds)?.worldYRange
  for (const location of habitat.anchors) {
    if (location.anchor !== anchor || !isSpeciesCompatibleWithAnchor(fish.speciesId, location)
      || !isAnchorDepthAllowed(location, range)) continue
    const dist = distance(location.position, fish.position)
    if (dist < bestDistance) { best = location; bestDistance = dist }
  }
  return bestDistance <= ANCHOR_HOLD_RADIUS_M ? best : undefined
}
function hasCompatibleAnchor(fish: SwimmingFish, habitat: WaterHabitat, anchor: HabitatAnchor): boolean {
  const range = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds)?.worldYRange
  return habitat.anchors.some(location => location.anchor === anchor && isSpeciesCompatibleWithAnchor(fish.speciesId, location)
    && isAnchorDepthAllowed(location, range))
}

/**
 * Clearance for this fish's navigation right now (AABB mode only; mesh mode
 * already navigates with the physical capsule radius). Reduced while the
 * fish is en route to an anchor, while it is holding at one, and while it
 * is already inside the legacy envelope (escape rule: a fish that nestled
 * close to the rock must be able to swim back out with body clearance
 * instead of being stranded by its own comfort envelope).
 */
function effectiveClearanceM(fish: SwimmingFish, habitat: WaterHabitat): number {
  if (habitat.meshNavigation !== undefined) return fish.clearance
  if (fish.navigationAnchor) return anchorApproachClearanceM(fish)
  if (fish.behavior.targetAnchor && nearestCompatibleAnchor(fish, habitat, fish.behavior.targetAnchor)) {
    return anchorApproachClearanceM(fish)
  }
  if (!isWaterSegmentSafe({ start: fish.position, target: fish.position, waterBounds: habitat.bounds, obstacles: habitat.obstacles, fishClearanceRadius: fish.clearance, maxAbsXAtDepth: habitat.maxAbsXAtDepth })) {
    return anchorApproachClearanceM(fish)
  }
  return fish.clearance
}

/**
 * Applies the species-specific anchor-interaction pose (AQ-82 AC #4) when a
 * fish is holding at a compatible anchor: nestling in a host anemone,
 * sheltering among branching coral, perching on a rock ledge, grazing near
 * a coral base, or hovering at a sand burrow. The fish drifts toward the
 * collision-checked interaction target in small bounded steps (never a snap,
 * never forced through rock), its pitch blends toward the interaction pose,
 * and a burrow lookout yaw-locks facing the open water in front of the tank
 * (yaw 0 = +z, toward the viewer). Runs only with no active route and no
 * startle: a travelling or fleeing fish is not mid-interaction. Reduced
 * motion freezes the interaction cycle (a fixed pose, not travel).
 */
function shouldHoldAtAnchorDuringState(
  speciesId: string,
  state: BehaviorState,
  anchor: HabitatAnchor,
): boolean {
  if (state !== 'swim') return true
  if (speciesId === 'ocellaris-clownfish' && anchor === 'hostAnemone') return true
  if (speciesId === 'yellow-watchman-goby' && anchor === 'sandBurrowEntrance') return true
  if (speciesId === 'snowflake-moray-eel' && anchor === 'rockCrevice') return true
  return false
}

function applyAnchorInteraction(
  fish: SwimmingFish,
  habitat: WaterHabitat,
  dt: number,
  reducedMotion = false,
  curiosity?: CuriousFishGoal,
): void {
  if (fish.startleSeconds > 0) return
  if (fish.route.length > 0 && fish.waypoint < fish.route.length) return
  const targetAnchor = fish.behavior.targetAnchor
  if (!targetAnchor) return
  if (!shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, targetAnchor)) return
  const location = nearestCompatibleAnchor(fish, habitat, targetAnchor)
  if (!location) return
  const offset = evaluateAnchorInteractionOffset({
    speciesId: fish.speciesId,
    location,
    state: fish.behavior.state,
    elapsedSeconds: fish.simulationSeconds ?? 0,
    softHomeRadius: location.softHomeRadius,
    paused: false,
    reducedMotion,
  })
  if (!offset) return
  const range = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds)?.worldYRange
  const y = location.position.y
  let adjustedOffset = offset.positionOffset
  if (curiosity && curiosity.weight > 0.08 && fish.speciesId === 'ocellaris-clownfish' && !reducedMotion) {
    const peekPull = clamp(curiosity.weight * 0.45, 0, 0.45)
    const towardX = curiosity.target.x - location.position.x
    const towardY = curiosity.target.y - location.position.y
    const towardZ = curiosity.target.z - location.position.z
    const towardLen = Math.hypot(towardX, towardY, towardZ)
    const maxPeek = Math.min(0.42, offset.softHomeRadius * 1.9)
    const scale = towardLen > maxPeek && towardLen > 1e-6 ? maxPeek / towardLen : 1
    adjustedOffset = {
      x: offset.positionOffset.x + (towardX * scale - offset.positionOffset.x) * peekPull,
      y: offset.positionOffset.y + (towardY * scale - offset.positionOffset.y) * peekPull,
      z: offset.positionOffset.z + (towardZ * scale - offset.positionOffset.z) * peekPull,
    }
  }
  const positionOffset = range && y >= range[0] && y <= range[1]
    ? { ...adjustedOffset, y: clamp(y + adjustedOffset.y, range[0], range[1]) - y }
    : adjustedOffset
  const clearance = anchorApproachClearanceM(fish)
  let target = resolveSafeAnchorInteractionTarget({
    currentPosition: fish.position,
    location,
    offset: { ...offset, positionOffset },
    waterBounds: habitat.bounds,
    obstacles: habitat.meshNavigation === undefined ? habitat.obstacles : [],
    fishClearanceRadius: fish.clearance,
    interactionClearanceRadius: clearance,
  })
  if (target && habitat.meshNavigation !== undefined && movementSafety(fish, habitat, target, clearance) !== 'clear') {
    const frontFallback = { x: location.position.x, y: location.position.y + 0.04, z: location.position.z + 0.08 }
    if (movementSafety(fish, habitat, frontFallback, clearance) === 'clear') {
      target = frontFallback
    } else {
      target = movementSafety(fish, habitat, location.position, clearance) === 'clear' ? { ...location.position } : undefined
    }
  }
  if (!target) return
  const cruise = fish.behavior.variation.cruiseSpeedTankWidthsPerSecond * (habitat.bounds.max.x - habitat.bounds.min.x)
  const dx = target.x - fish.position.x, dy = target.y - fish.position.y, dz = target.z - fish.position.z
  const dist = Math.hypot(dx, dy, dz)
  const horizDist = Math.hypot(dx, dz)
  const isApproaching = dist > offset.softHomeRadius * 1.6
  const maxStep = isApproaching
    ? Math.max(0.008, cruise * dt * 0.85)
    : Math.max(0.004, cruise * dt * 0.45)
  let turnYaw = 0
  let deltaYaw = 0
  let movedHoriz = 0
  const turnRateRad = (fish.behavior.variation.turnDegreesPerSecond * Math.PI) / 180
  const minTurnRadius = Math.max(0.10, fishBodyRadiusM(fish.speciesId) * 3.2)

  const prevAnchorYawVel = fish.yawVelocityRadPerSec ?? 0
  const anchorArch = getRigArchetypeForSpecies(fish.speciesId)
  const anchorLarge = anchorArch === 'labriform_rigid_disc' || anchorArch === 'labriform_cruiser' || anchorArch === 'banner_hoverer'
  const anchorYawAccel = anchorLarge ? 7.0 : 12.0
  if (!offset.yawLockToEntrance && !offset.reverseRetreat && horizDist > 0.010 && !reducedMotion) {
    const desiredYaw = Math.atan2(dx, dz)
    deltaYaw = Math.atan2(Math.sin(desiredYaw - fish.yaw), Math.cos(desiredYaw - fish.yaw))
    const maxTurnRate = computeMaxBiomechanicalYawRate(
      Math.max(fish.speed, cruise * 0.35),
      turnRateRad,
      minTurnRadius,
      fish.startleSeconds,
      deltaYaw,
    )
    const maxTurn = maxTurnRate * dt
    const anchorStep = stepDampedAngularAxis({
      errorRad: deltaYaw,
      currentVelocityRadPerSec: prevAnchorYawVel,
      maxRateRadPerSec: maxTurnRate,
      maxAccelRadPerSec2: anchorYawAccel,
      proportionalGain: anchorLarge ? 5.0 : 8.5,
      dt,
    })
    turnYaw = clamp(anchorStep.stepRad, -maxTurn, maxTurn)
    fish.yaw += turnYaw
    fish.yawVelocityRadPerSec = anchorStep.velocityRadPerSec
  } else if (offset.yawLockToEntrance) {
    deltaYaw = Math.atan2(Math.sin(0 - fish.yaw), Math.cos(0 - fish.yaw))
    const maxTurn = turnRateRad * dt
    const anchorStep = stepDampedAngularAxis({
      errorRad: deltaYaw,
      currentVelocityRadPerSec: prevAnchorYawVel,
      maxRateRadPerSec: turnRateRad,
      maxAccelRadPerSec2: anchorYawAccel,
      proportionalGain: anchorLarge ? 5.0 : 8.5,
      dt,
    })
    turnYaw = clamp(anchorStep.stepRad, -maxTurn, maxTurn)
    fish.yaw += turnYaw
    fish.yawVelocityRadPerSec = anchorStep.velocityRadPerSec
  } else {
    fish.yawVelocityRadPerSec = prevAnchorYawVel * Math.exp(-dt * 6.0)
  }

  if (dist > 1e-6) {
    const useCurvedInZone = !isApproaching && !offset.yawLockToEntrance && !offset.reverseRetreat && horizDist > 0.025 && !reducedMotion
    const headingAlign = useCurvedInZone
      ? Math.max(0.22, 0.5 + 0.5 * Math.cos(deltaYaw))
      : 1.0
    const step = Math.min(dist, maxStep * headingAlign)
    const dirX = dx / dist
    const dirY = dy / dist
    const dirZ = dz / dist
    const chordCandidate = {
      x: fish.position.x + dirX * Math.min(dist, maxStep),
      y: fish.position.y + dirY * Math.min(dist, maxStep),
      z: fish.position.z + dirZ * Math.min(dist, maxStep),
    }
    const candidate = useCurvedInZone
      ? {
          x: fish.position.x + (0.65 * Math.sin(fish.yaw) + 0.35 * dirX) * step,
          y: fish.position.y + dirY * step,
          z: fish.position.z + (0.65 * Math.cos(fish.yaw) + 0.35 * dirZ) * step,
        }
      : chordCandidate
    if (movementSafety(fish, habitat, candidate, clearance) === 'clear') {
      movedHoriz = Math.hypot(candidate.x - fish.position.x, candidate.z - fish.position.z)
      fish.position = candidate
    } else if (candidate !== chordCandidate && movementSafety(fish, habitat, chordCandidate, clearance) === 'clear') {
      movedHoriz = Math.hypot(chordCandidate.x - fish.position.x, chordCandidate.z - fish.position.z)
      fish.position = chordCandidate
    }
  }

  if (dt > 1e-6) {
    const instSpeed = movedHoriz / dt
    fish.speed += (instSpeed - fish.speed) * Math.min(1, dt * 4.5)
    fish.turnKinematics = stepFishTurnKinematics(
      fish.turnKinematics,
      turnYaw,
      dt,
      fish.speed,
      fish.startleSeconds,
      deltaYaw,
    )
    const targetBank = clamp(-fish.turnKinematics.smoothedYawRate * 0.10, -0.14, 0.14)
    fish.bank += (targetBank - fish.bank) * Math.min(1, dt * 5.0)
  }
  const slopePitch = horizDist > 0.015 && !offset.yawLockToEntrance && !offset.reverseRetreat && Math.abs(offset.pitchOffsetRad) < 0.05
    ? clamp(-Math.atan2(dy, horizDist) * 0.45, -0.25, 0.25)
    : 0
  fish.pitch += (offset.pitchOffsetRad + slopePitch - fish.pitch) * Math.min(1, dt * 2.5)
}
function random(fish: SwimmingFish) { fish.random = (Math.imul(fish.random, 1664525) + 1013904223) >>> 0; return fish.random / 4294967296 }
type LateralSector = -1 | 0 | 1
const IDLE_LOCAL_RADIUS_M = 1.1
const SCHOOL_STATION_EPOCH_SECONDS = 25

function leadServiceId(fishId: string): string {
  const separator = fishId.indexOf('::schoolmate-')
  return separator >= 0 ? fishId.slice(0, separator) : fishId
}

function defaultHomeAnchorSeed(fish: SwimmingFish): number {
  if (isGroupSchoolingSpecies(fish.speciesId)) {
    // All conspecific schooling peers steer toward each other in Boids, so sharing
    // one species-wide home station prevents members from pulling against each
    // other into the center gap while keeping distinct schooling species on
    // balanced sides.
    return seedForId(fish.speciesId)
  }
  return seedForId(leadServiceId(fish.id))
}

function schoolStationState(fish: SwimmingFish): {
  seed: number
  side: LateralSector
  xFraction: number
  yFraction: number
  zFraction: number
} {
  const simulationSeconds = fish.simulationSeconds ?? 0
  const epoch = Math.max(0, Math.floor(simulationSeconds / SCHOOL_STATION_EPOCH_SECONDS))
  const flankEpoch = Math.max(0, Math.floor(simulationSeconds / 90))
  const baseSeed = defaultHomeAnchorSeed(fish)
  const seed = (baseSeed ^ Math.imul(epoch, 0x9e3779b1)) >>> 0
  const initialSideBit = baseSeed & 1
  const shiftBit = flankEpoch === 0 ? 0 : (Math.imul(flankEpoch, 0x85ebca6b) ^ (baseSeed >>> 16)) & 1
  const side: LateralSector = (initialSideBit ^ shiftBit) === 0 ? -1 : 1
  const unit1 = ((seed >>> 8) & 0xff) / 255
  const unit2 = ((seed >>> 16) & 0xff) / 255
  const unit3 = ((seed >>> 24) & 0xff) / 255
  // Keep a school's default station anchored on a tank flank (left or right)
  // rather than the middle open gap, and well forward of the reef islands'
  // collision envelope (z <= 0.25 + clearance).
  const xFraction = side === -1 ? 0.10 + unit1 * 0.16 : 0.74 + unit1 * 0.16
  const yFraction = 0.25 + unit2 * 0.5
  const zFraction = 0.78 + unit3 * 0.16
  return { seed, side, xFraction, yFraction, zFraction }
}

function solitaryHomeSector(fish: SwimmingFish): LateralSector {
  const unit = (Math.imul(defaultHomeAnchorSeed(fish), 0x85ebca6b) >>> 0) / 4294967296
  return unit < 0.28 ? -1 : unit < 0.60 ? 0 : 1
}

function chooseLateralSector(fish: SwimmingFish, habitat: WaterHabitat): LateralSector {
  const territory = fish.preferredTerritorySector
  if (isGroupSchoolingSpecies(fish.speciesId)) {
    if (territory !== undefined && random(fish) < 0.82) {
      return territory
    }
    return schoolStationState(fish).side
  }
  const draw = random(fish)
  let sector: LateralSector
  if (territory !== undefined) {
    // Gentle territory preference (~74% home sector, ~16% adjacent arch/flank, ~10% wider cruise)
    // so categorized services group intuitively without invisible hard walls (AQ-208).
    if (draw < 0.74) {
      sector = territory
    } else if (draw < 0.90) {
      sector = territory === 0 ? (random(fish) < 0.5 ? -1 : 1) : 0
    } else {
      sector = territory === -1 ? 1 : territory === 1 ? -1 : (random(fish) < 0.5 ? -1 : 1)
    }
  } else {
    const homeSector = solitaryHomeSector(fish)
    const leftCutoff = homeSector === -1 ? 0.46 : homeSector === 1 ? 0.34 : 0.38
    const centerCutoff = homeSector === -1 ? 0.66 : homeSector === 1 ? 0.54 : 0.62
    sector = draw < leftCutoff ? -1 : draw < centerCutoff ? 0 : 1
  }
  const centerX = (habitat.bounds.min.x + habitat.bounds.max.x) * .5
  const sideThreshold = (habitat.bounds.max.x - habitat.bounds.min.x) * .08
  const currentSide: LateralSector = fish.position.x < centerX - sideThreshold ? -1 : fish.position.x > centerX + sideThreshold ? 1 : 0
  const stayChance = territory !== undefined && sector === territory ? 0.18 : 0.6
  if (currentSide !== 0 && sector === -currentSide && random(fish) < stayChance) sector = currentSide
  return sector
}

function safeLateralRange(habitat: WaterHabitat, z: number, clearance: number): [number, number] | undefined {
  let maxAbsX = Math.max(Math.abs(habitat.bounds.min.x), Math.abs(habitat.bounds.max.x))
  if (habitat.maxAbsXAtDepth) {
    try { maxAbsX = habitat.maxAbsXAtDepth(z) } catch { return undefined }
  }
  if (!Number.isFinite(maxAbsX) || maxAbsX < clearance) return undefined
  const min = Math.max(habitat.bounds.min.x + clearance, -maxAbsX + clearance)
  const max = Math.min(habitat.bounds.max.x - clearance, maxAbsX - clearance)
  return min <= max ? [min, max] : undefined
}

function lateralClearanceForFish(fish: SwimmingFish, habitat: WaterHabitat, collisionClearance: number, anchorApproach = false): number {
  if (!habitat.maxAbsXAtDepth) return collisionClearance
  return anchorApproach
    ? Math.max(anchorApproachClearanceM(fish), collisionClearance)
    : Math.max(fish.clearance, collisionClearance)
}

const BRANCHING_CORAL_SCHOOL_ANCHORS: ReadonlySet<HabitatAnchor> = new Set([
  'branchingCoralShelter',
  'branchingCoralRefuge',
  'coralOutcrop',
])

/**
 * Selects a deterministic branching-coral thicket anchor for schooling species
 * (e.g. blue-green chromis, lyretail anthias) so conspecific schoolmates anchor
 * their shared centroid above compatible branching coral heads instead of empty
 * water when the habitat exposes coral anchors (AQ-45 AC #9).
 */
export function selectSchoolBranchingCoralAnchor(
  speciesId: string,
  anchors: readonly HabitatAnchorLocation[],
  side: LateralSector,
  seed: number,
): HabitatAnchorLocation | undefined {
  if (!isGroupSchoolingSpecies(speciesId) || anchors.length === 0) return undefined
  const compatible = anchors
    .filter(loc => BRANCHING_CORAL_SCHOOL_ANCHORS.has(loc.anchor) && isSpeciesCompatibleWithAnchor(speciesId, loc))
    .sort((a, b) => a.id.localeCompare(b.id))
  if (compatible.length === 0) return undefined
  // Deduplicate co-located anchor types on the same physical coral colony.
  const distinct: HabitatAnchorLocation[] = []
  for (const loc of compatible) {
    if (!distinct.some(existing => distance(existing.position, loc.position) < 0.15)) {
      distinct.push(loc)
    }
  }
  const onSide = side === 0
    ? distinct
    : distinct.filter(loc => (side < 0 ? loc.position.x <= 0.15 : loc.position.x >= -0.15))
  const pool = onSide.length > 0 ? onSide : distinct
  return pool[seed % pool.length]
}

function sampleFreeWaterTarget(
  fish: SwimmingFish,
  habitat: WaterHabitat,
  clearance: number,
  depthRange: readonly [number, number],
  sector: LateralSector,
  localLoiter: boolean,
  preferCoralStation = true,
): Vec3 | undefined {
  const { min, max } = habitat.bounds
  const isInvertebrate = isInvertebrateSpecies(fish.speciesId)
  const effectiveMaxZ = isInvertebrate ? Math.min(max.z, INVERTEBRATE_MAX_SAND_Z + clearance) : max.z
  const isSchool = isGroupSchoolingSpecies(fish.speciesId)
  const preferForeReefZ = isSchool || habitat.obstacles.length > 0 || (effectiveMaxZ - min.z) > 3.5
  const zSpan = effectiveMaxZ - min.z - 2 * clearance
  if (zSpan < 0) return undefined

  const coralStation = isSchool && preferCoralStation
    ? selectSchoolBranchingCoralAnchor(fish.speciesId, habitat.anchors, sector, schoolStationState(fish).seed)
    : undefined

  let y: number
  let z: number
  if (isSchool) {
    const station = schoolStationState(fish)
    const bandMaxY = clamp(max.y - depthRange[0] * (max.y - min.y), min.y + clearance, max.y - clearance)
    const bandMinY = clamp(max.y - depthRange[1] * (max.y - min.y), min.y + clearance, max.y - clearance)
    if (coralStation) {
      // Hover in the water column directly above the chosen branching coral head,
      // clamped strictly inside the species' vertical depth band (AQ-45 AC #9).
      const hoverAbove = coralStation.position.y + 0.35 + (station.yFraction * 0.55) + (random(fish) - 0.5) * 0.25
      y = clamp(hoverAbove, bandMinY, bandMaxY)
      const hoverZ = coralStation.position.z + 0.22 + (random(fish) - 0.5) * 0.55
      z = clamp(hoverZ, min.z + clearance, effectiveMaxZ - clearance)
    } else {
      const bandSpan = depthRange[1] - depthRange[0]
      const bandCenter = depthRange[0] + (0.3 + 0.4 * station.yFraction) * bandSpan
      const jitter = (random(fish) - 0.5) * Math.min(0.18, bandSpan * 0.6)
      const depth = clamp(bandCenter + jitter, depthRange[0], depthRange[1])
      y = clamp(max.y - depth * (max.y - min.y), min.y + clearance, max.y - clearance)
      const zFraction = clamp(station.zFraction + (random(fish) - 0.5) * 0.12, 0.75, 0.96)
      z = min.z + clearance + zFraction * zSpan
    }
  } else {
    const bandMaxY = clamp(max.y - depthRange[0] * (max.y - min.y), min.y + clearance, max.y - clearance)
    const bandMinY = clamp(max.y - depthRange[1] * (max.y - min.y), min.y + clearance, max.y - clearance)
    const isLargeCruiser = habitat.meshNavigation !== undefined
      && (max.x - min.x) >= 4.0
      && !localLoiter
      && !isInvertebrate
      && fishRenderLength(fish.speciesId) >= LARGE_FISH_AVOIDANCE_MIN_LENGTH_M
    if (isLargeCruiser && bandMaxY > bandMinY) {
      // Bias large open-reef cruisers toward gentle elevation changes around their
      // current depth rather than diving across the full vertical band every leg.
      const stepY = (random(fish) - 0.5) * Math.min(1.15, (bandMaxY - bandMinY) * 0.75)
      y = clamp(fish.position.y + stepY, bandMinY, bandMaxY)
    } else {
      const depth = depthRange[0] + random(fish) * (depthRange[1] - depthRange[0])
      y = clamp(max.y - depth * (max.y - min.y), min.y + clearance, max.y - clearance)
    }
    const zDraw = random(fish)
    const zFraction = preferForeReefZ
      ? zDraw < 0.25
        ? 0.14 + zDraw * 1.1
        : 0.68 + (zDraw - 0.25) * 0.36
      : zDraw
    const sampledZ = min.z + clearance + zFraction * zSpan
    if (isLargeCruiser && zSpan > 1.2) {
      // Blend toward the fish's current depth plane so large tangs/angelfish make
      // sweeping lateral reef passes rather than repeatedly running head-on at the glass.
      const localZ = clamp(fish.position.z + (random(fish) - 0.5) * 1.45, min.z + clearance, effectiveMaxZ - clearance)
      z = zDraw < 0.72 ? localZ : sampledZ
    } else {
      z = sampledZ
    }
  }

  const safeRange = safeLateralRange(habitat, z, lateralClearanceForFish(fish, habitat, clearance))
  if (!safeRange) return undefined
  let [xMin, xMax] = safeRange

  if (isSchool) {
    const station = schoolStationState(fish)
    const width = xMax - xMin
    const sectorCenterFraction = sector === -1 ? 0.19 : sector === 0 ? 0.5 : 0.81
    const baseFraction = sector === station.side ? station.xFraction : sectorCenterFraction
    const schoolAnchorX = coralStation
      ? clamp(coralStation.position.x, xMin, xMax)
      : xMin + width * baseFraction
    const halfSpread = localLoiter ? Math.min(0.45, width * 0.08) : Math.min(0.7, width * 0.12)
    const memberBias = fish.behavior.variation.homeOffsetTankWidths * width * 0.4
      * Math.cos(fish.behavior.variation.phaseOffsetRadians)
    const centerX = clamp(schoolAnchorX + memberBias, xMin, xMax)
    const minWindow = Math.max(xMin, centerX - halfSpread)
    const maxWindow = Math.min(xMax, centerX + halfSpread)
    if (minWindow > maxWindow) return undefined
    return { x: minWindow + random(fish) * (maxWindow - minWindow), y, z }
  }

  if (localLoiter) {
    xMin = Math.max(xMin, fish.position.x - IDLE_LOCAL_RADIUS_M)
    xMax = Math.min(xMax, fish.position.x + IDLE_LOCAL_RADIUS_M)
  } else {
    const width = xMax - xMin
    const pad = fish.preferredTerritorySector !== undefined && sector === fish.preferredTerritorySector ? 0.05 : 0
    const lower = Math.max(0, (sector === -1 ? 0 : sector === 0 ? 1 / 3 : 2 / 3) - pad)
    const upper = Math.min(1, (sector === -1 ? 1 / 3 : sector === 0 ? 2 / 3 : 1) + pad)
    const baseMin = xMin
    xMin = baseMin + width * lower
    xMax = baseMin + width * upper
  }
  if (xMin > xMax) return undefined
  return { x: xMin + random(fish) * (xMax - xMin), y, z }
}

function routeInput(fish: SwimmingFish, habitat: WaterHabitat, target: Vec3, clearanceOverride?: number) {
  const collisionClearance = clearanceOverride ?? fish.clearance
  const anchorApproach = Boolean(fish.navigationAnchor || (clearanceOverride !== undefined && clearanceOverride < fish.clearance))
  const waterBounds = isInvertebrateSpecies(fish.speciesId)
    ? {
        min: habitat.bounds.min,
        max: {
          ...habitat.bounds.max,
          z: Math.min(habitat.bounds.max.z, INVERTEBRATE_MAX_SAND_Z + collisionClearance),
        },
      }
    : habitat.bounds
  return {
    start: fish.position,
    target,
    waterBounds,
    obstacles: habitat.obstacles,
    fishClearanceRadius: collisionClearance,
    maxAbsXAtDepth: habitat.maxAbsXAtDepth,
    lateralClearanceRadius: lateralClearanceForFish(fish, habitat, collisionClearance, anchorApproach),
  }
}
function validMeshNavigation(fish: SwimmingFish, habitat: WaterHabitat): habitat is WaterHabitat & { meshNavigation: MeshNavigationConfig } {
  const config = habitat.meshNavigation
  const budgetKeys: readonly (keyof MeshNavigationBudget)[] = ['maxLatticeNodes', 'maxExpandedNodes', 'maxCollisionQueries', 'maxNodeVisits', 'maxTriangleTests']
  const finiteBounds = [habitat.bounds.min.x, habitat.bounds.min.y, habitat.bounds.min.z, habitat.bounds.max.x, habitat.bounds.max.y, habitat.bounds.max.z].every(Number.isFinite)
  return Boolean(config && config.units === 'meter' && typeof config.queryCapsule === 'function' && typeof meshQueryForSpecies(config, fish.speciesId) === 'function'
    && Number.isFinite(config.spacingM) && config.spacingM > 0
    && Number.isFinite(fish.collisionRadiusM) && fish.collisionRadiusM! >= 0
    && config.budget && typeof config.budget === 'object'
    && budgetKeys.every(key => Number.isSafeInteger(config.budget[key]) && config.budget[key] > 0)
    && config.movementBudget && typeof config.movementBudget === 'object'
    && Number.isSafeInteger(config.movementBudget.maxNodeVisits) && config.movementBudget.maxNodeVisits > 0
    && Number.isSafeInteger(config.movementBudget.maxTriangleTests) && config.movementBudget.maxTriangleTests > 0
    && finiteBounds
    && habitat.bounds.min.x < habitat.bounds.max.x && habitat.bounds.min.y < habitat.bounds.max.y && habitat.bounds.min.z < habitat.bounds.max.z
    && habitat.bounds.max.x - habitat.bounds.min.x > 2 * fish.collisionRadiusM!
    && habitat.bounds.max.y - habitat.bounds.min.y > 2 * fish.collisionRadiusM!
    && habitat.bounds.max.z - habitat.bounds.min.z > 2 * fish.collisionRadiusM!)
}
type MutableMeshNavigationBudget = { -readonly [Key in keyof MeshNavigationBudget]: number }
type PlanBudget = { remaining: MutableMeshNavigationBudget }
function newPlanBudget(config: MeshNavigationConfig): PlanBudget { return { remaining: { ...config.budget } } }
function budgetAvailable(budget: PlanBudget): boolean { return Object.values(budget.remaining).every(value => value > 0) }
function spendPlanBudget(budget: PlanBudget, work: MeshNavigationWorkReport): boolean {
  const withinPerSearchLatticeCap = work.latticeNodes <= budget.remaining.maxLatticeNodes
  budget.remaining.maxExpandedNodes = Math.max(0, budget.remaining.maxExpandedNodes - work.expandedNodes)
  budget.remaining.maxCollisionQueries = Math.max(0, budget.remaining.maxCollisionQueries - work.collisionQueries)
  budget.remaining.maxNodeVisits = Math.max(0, budget.remaining.maxNodeVisits - work.nodeVisits)
  budget.remaining.maxTriangleTests = Math.max(0, budget.remaining.maxTriangleTests - work.triangleTests)
  return withinPerSearchLatticeCap
}
function validMeshRequest(fish: SwimmingFish, request: NonNullable<ReturnType<typeof getNavigationRequest>>) {
  const profile = getSpeciesBehaviorProfile(request.speciesId)
  const stateConfig = profile?.states[request.state]
  const declaredAnchor = stateConfig ? ('destination' in stateConfig ? stateConfig.destination : stateConfig.anchor) : undefined
  return request.instanceId === fish.id && request.speciesId === fish.speciesId && Boolean(profile && profile.anchors.includes(request.anchor) && declaredAnchor === request.anchor)
}
function extensionSnapshot(fish: SwimmingFish): FishExtensionSnapshot {
  return Object.freeze({
    instanceId: fish.id, speciesId: fish.speciesId, state: fish.behavior.state,
    position: Object.freeze({ ...fish.position }), yaw: fish.yaw, pitch: fish.pitch, bank: fish.bank, speed: fish.speed,
  })
}
function holdCreviceResident(fish: SwimmingFish): boolean {
  if (getSpeciesBehaviorProfile(fish.speciesId)?.habitatMode !== 'crevice-resident') return false
  fish.speed = 0
  fish.route = []
  fish.startleSeconds = 0
  fish.targetWait = 0
  return true
}
export function createSwimmingFish(id: string, speciesId: string, position: Vec3, clearance = .42, extensions: FishExtensionConfig = EMPTY_FISH_EXTENSIONS, collision: SwimmingFishCollisionOptions = {}): SwimmingFish {
  const initialYaw = collision.initialYaw ?? Math.PI / 2
  if (!Number.isFinite(initialYaw)) throw new RangeError('Fish initial yaw must be finite.')
  let behavior = createFishBehaviorInstance(id, speciesId, seedForId(id))
  // Begin at a cruising phase of the existing state machine, rather than making
  // every newly loaded service wait through the same idle window.
  for (let i = 0; behavior.state === 'idle' && i < 130; i++) behavior = advanceFishBehavior(behavior, .25)
  const initialSnapshot: FishExtensionSnapshot = Object.freeze({
    instanceId: id, speciesId, state: behavior.state, position: Object.freeze({ ...position }),
    yaw: initialYaw, pitch: 0, bank: 0, speed: 0,
  })
  return {
    id, speciesId, behavior, position: { ...position }, yaw: initialYaw, pitch: 0, bank: 0, speed: 0, clearance,
    route: [], waypoint: 1, random: seedForId(id), startleSeconds: 0, routeGeneration: -1, targetWait: 0,
    extensions: createFishExtensionRuntime(extensions, initialSnapshot), animationPlaybackRate: 1,
    collisionRadiusM: collision.collisionRadiusM,
    simulationSeconds: 0,
    yawVelocityRadPerSec: 0,
    pitchVelocityRadPerSec: 0,
    lookaheadBlend: 1,
    turnKinematics: {
      yawRateRadPerSec: 0,
      smoothedYawRate: 0,
      turnCurvature: 0,
      turnCurvatureDelayed: 0,
      turnPhase: 0,
      maneuverStage: 'none',
      exitStrokeSeconds: 0,
      speed: 0,
      startleSeconds: 0,
    },
  }
}
export function startleFish(fish: SwimmingFish, habitat: WaterHabitat) {
  if (holdCreviceResident(fish)) return
  const candidate = dispatchBehaviorEvent(fish.behavior, { type: 'fish-activation', instanceId: fish.id, trigger: fish.speciesId === 'yellow-tang' ? 'high-effort-cue' : 'threat-cue' })
  // A local evasive acceleration does not invent an absent anemone/refuge or
  // strand the runtime in an anchored retreat which can never report arrival.
  if (!candidate.targetAnchor || habitat.anchors.some(anchor => anchor.anchor === candidate.targetAnchor && (!anchor.compatibleSpecies || anchor.compatibleSpecies.some(id => id === fish.speciesId)))) fish.behavior = candidate
  fish.startleSeconds = .95; fish.startleOrigin = undefined; fish.route = []; fish.targetWait = 0
}

/**
 * Triggers a localized, brief cover-dart startle in nearby shy reef species
 * when the viewer deliberately double-taps open mid/lower glass (AQ-175 AC #2).
 * Plans a collision-checked cover or away-from-tap route using the active mesh
 * or AABB router so startled fish never clip rock or coral and recover smoothly.
 */
export function triggerGlassTapStartle(
  fishes: readonly SwimmingFish[],
  habitat: WaterHabitat,
  tapPosition: Vec3,
  options: { radiusM?: number } = {},
): { startledIds: string[] } {
  const startledIds: string[] = []
  if (![tapPosition.x, tapPosition.y, tapPosition.z].every(Number.isFinite)) {
    return { startledIds }
  }
  const radiusM = options.radiusM ?? GLASS_TAP_STARTLE_RADIUS_M
  for (const fish of fishes) {
    if (holdCreviceResident(fish)) continue
    if (!isShyGlassTapSpecies(fish.speciesId)) continue
    const dist = distance(fish.position, tapPosition)
    const duration = evaluateGlassTapStartleDuration(dist, radiusM)
    if (!(duration > 0)) continue

    const useMesh = validMeshNavigation(fish, habitat)
    const clearance = useMesh ? fish.collisionRadiusM! : effectiveClearanceM(fish, habitat)
    const lateralClearance = lateralClearanceForFish(fish, habitat, clearance)
    const candidates = rankShyCoverCandidates({
      speciesId: fish.speciesId,
      position: fish.position,
      tapPosition,
      clearance,
      lateralClearance,
      bounds: habitat.bounds,
      anchors: habitat.anchors,
      maxAbsXAtDepth: habitat.maxAbsXAtDepth,
    })

    let plannedPath: readonly Vec3[] | undefined
    let plannedAnchor: HabitatAnchor | undefined

    if (useMesh) {
      const mesh = habitat.meshNavigation!
      const planBudget = newPlanBudget(mesh)
      const query = meshQueryForSpecies(mesh, fish.speciesId)!
      for (const candidate of candidates) {
        if (!budgetAvailable(planBudget)) break
        const isAnchorTarget = candidate.anchor !== undefined
        if (!insideMeshWater(fish, habitat, candidate.target, isAnchorTarget)) continue
        const candidateLateral = lateralClearanceForFish(fish, habitat, clearance, isAnchorTarget)
        const result = findMeshRoute({
          start: fish.position,
          target: candidate.target,
          waterBounds: habitat.bounds,
          fishClearanceRadius: clearance,
          spacingM: mesh.spacingM,
          queryCapsule: query,
          budget: planBudget.remaining,
          maxAbsXAtDepth: habitat.maxAbsXAtDepth,
          lateralClearanceRadius: candidateLateral,
        })
        if (!spendPlanBudget(planBudget, result.work)) break
        if (result.status === 'route' && result.path.length >= 2) {
          plannedPath = smoothMeshRouteCorners(fish, habitat, result.path, clearance, isAnchorTarget, planBudget)
          plannedAnchor = candidate.anchor
          break
        }
        if (result.status === 'work-limit' && result.reason.startsWith('lattice-')) break
      }
    } else {
      for (const candidate of candidates) {
        const candidateClearance = candidate.anchor ? anchorApproachClearanceM(fish) : clearance
        const path = findWaterRoute(routeInput(fish, habitat, candidate.target, candidateClearance))
        if (path && path.length >= 2) {
          plannedPath = path
          plannedAnchor = candidate.anchor
          break
        }
      }
    }

    fish.startleSeconds = Math.max(fish.startleSeconds, duration)
    fish.startleOrigin = { ...tapPosition }
    fish.targetWait = 0

    if (plannedPath) {
      let boundRetreatAnchor: HabitatAnchor | undefined
      if (plannedAnchor) {
        const retreatCandidate = dispatchBehaviorEvent(fish.behavior, {
          type: 'environment-disturbance',
          instanceIds: [fish.id],
          trigger: 'threat-cue',
        })
        if (retreatCandidate.state === 'retreat' && retreatCandidate.targetAnchor === plannedAnchor) {
          fish.behavior = retreatCandidate
          fish.routeGeneration = retreatCandidate.navigationGeneration
          boundRetreatAnchor = plannedAnchor
        }
      }
      installRoute(fish, plannedPath, boundRetreatAnchor)
    } else {
      fish.route = []
      fish.navigationAnchor = undefined
    }
    startledIds.push(fish.id)
  }
  return { startledIds }
}
function smoothMeshRouteCorners(
  fish: SwimmingFish,
  habitat: WaterHabitat,
  path: readonly Vec3[],
  radiusM: number,
  anchorApproach: boolean,
  planBudget: PlanBudget,
): readonly Vec3[] {
  if (path.length < 3 || !habitat.meshNavigation) return path
  const query = meshQueryForSpecies(habitat.meshNavigation, fish.speciesId)
  if (!query) return path
  const isSegmentClear = (a: Vec3, b: Vec3): boolean => {
    if (!budgetAvailable(planBudget)) return false
    if (!insideMeshWater(fish, habitat, a, anchorApproach) || !insideMeshWater(fish, habitat, b, anchorApproach)) return false
    const res = query({ ...a }, { ...b }, radiusM, {
      maxNodeVisits: Math.min(planBudget.remaining.maxNodeVisits, habitat.meshNavigation!.movementBudget.maxNodeVisits),
      maxTriangleTests: Math.min(planBudget.remaining.maxTriangleTests, habitat.meshNavigation!.movementBudget.maxTriangleTests),
    })
    spendPlanBudget(planBudget, { ...res.work, collisionQueries: 1, expandedNodes: 0, latticeNodes: 0, latticeDimensions: [0, 0, 0] })
    return res.status === 'clear'
  }
  const out: Vec3[] = [path[0]]
  for (let i = 1; i < path.length - 1; i++) {
    const prev = out[out.length - 1]
    const curr = path[i]
    const next = path[i + 1]
    const len1 = distance(prev, curr)
    const len2 = distance(curr, next)
    if (len1 < 0.45 || len2 < 0.45) {
      out.push(curr)
      continue
    }
    const u1x = (curr.x - prev.x) / len1, u1y = (curr.y - prev.y) / len1, u1z = (curr.z - prev.z) / len1
    const u2x = (next.x - curr.x) / len2, u2y = (next.y - curr.y) / len2, u2z = (next.z - curr.z) / len2
    const cosAngle = u1x * u2x + u1y * u2y + u1z * u2z
    // Only chamfer noticeable corners (> 45° bend) when the rounded segments are capsule-clear.
    if (cosAngle > 0.7) {
      out.push(curr)
      continue
    }
    const trim1 = Math.min(len1 * 0.25, 0.42)
    const trim2 = Math.min(len2 * 0.25, 0.42)
    const p1: Vec3 = { x: curr.x - u1x * trim1, y: curr.y - u1y * trim1, z: curr.z - u1z * trim1 }
    const p2: Vec3 = { x: curr.x + u2x * trim2, y: curr.y + u2y * trim2, z: curr.z + u2z * trim2 }
    if (isSegmentClear(prev, p1) && isSegmentClear(p1, p2) && isSegmentClear(p2, next)) {
      out.push(p1, p2)
    } else {
      out.push(curr)
    }
  }
  out.push(path[path.length - 1])
  return out
}

function installRoute(fish: SwimmingFish, path: readonly Vec3[], anchor?: HabitatAnchor) {
  fish.route = path
  fish.waypoint = 1
  fish.navigationAnchor = anchor
}
function completeRouteWaypoint(fish: SwimmingFish) {
  fish.waypoint++
  if (fish.waypoint >= fish.route.length) {
    if (fish.navigationAnchor) {
      fish.behavior = reportNavigationOutcome(fish.behavior, fish.routeGeneration, fish.navigationAnchor, 'arrived')
      fish.navigationAnchor = undefined
      fish.targetWait = 1.2
    } else if (fish.startleOrigin) {
      // Hold briefly at cover after completing a localized glass-tap dart so recovery feels calm.
      fish.targetWait = Math.max(fish.targetWait, 0.55)
    }
  }
}
function reportMeshNavigationFailure(fish: SwimmingFish, request: NonNullable<ReturnType<typeof getNavigationRequest>>, outcome: 'blocked' | 'unavailable') {
  fish.routeGeneration = request.generation
  fish.navigationAnchor = undefined
  fish.route = []
  fish.behavior = reportNavigationOutcome(fish.behavior, request.generation, request.anchor, outcome)
  fish.targetWait = .7
}
function insideMeshWater(fish: SwimmingFish, habitat: WaterHabitat, point: Vec3, anchorApproach = false): boolean {
  const radiusM = fish.collisionRadiusM!
  if (isInvertebrateSpecies(fish.speciesId) && point.z > INVERTEBRATE_MAX_SAND_Z) return false
  return isWithinDepthAwareWaterBounds(point, habitat.bounds, radiusM, habitat.maxAbsXAtDepth, lateralClearanceForFish(fish, habitat, radiusM, anchorApproach))
}
function selectFreeWaterAttemptTarget(
  fish: SwimmingFish,
  habitat: WaterHabitat,
  clearance: number,
  lateralClearance: number,
  depthRange: readonly [number, number],
  sector: LateralSector,
  fallbackSectors: readonly LateralSector[],
  localLoiter: boolean,
  minTargetDistance: number,
  attempt: number,
): Vec3 | undefined {
  const { min, max } = habitat.bounds
  const isSchool = isGroupSchoolingSpecies(fish.speciesId)
  // Prefer the station, but let a blocked school use another safe sector.
  const targetSector = attempt < 8
    ? sector
    : fallbackSectors[(attempt - 8) % fallbackSectors.length]!
  const effectiveLoiter = localLoiter && !(isSchool && attempt >= 6)
  let target: Vec3 | undefined
  if (fish.startleSeconds > 0) {
    const baseYaw = fish.startleOrigin
      ? Math.atan2(fish.position.x - fish.startleOrigin.x, fish.position.z - fish.startleOrigin.z - 0.35)
      : fish.yaw
    const spread = fish.startleOrigin
      ? (attempt === 0 ? 0 : (attempt % 2 ? -1 : 1) * (0.35 + Math.min(1.2, attempt * 0.22)))
      : (attempt % 2 ? -1 : 1) * (.7 + random(fish) * .4)
    const evasiveYaw = baseYaw + spread
    const maxWaterZ = isInvertebrateSpecies(fish.speciesId)
      ? Math.min(max.z - clearance, INVERTEBRATE_MAX_SAND_Z)
      : max.z - clearance
    const z = clamp(fish.position.z + Math.cos(evasiveYaw) * 1.4, min.z + clearance, maxWaterZ)
    const safeRange = safeLateralRange(habitat, z, lateralClearance)
    const height = max.y - min.y
    const minY = clamp(max.y - depthRange[1] * height, min.y + clearance, max.y - clearance)
    const maxY = clamp(max.y - depthRange[0] * height, min.y + clearance, max.y - clearance)
    if (safeRange) target = {
      x: clamp(fish.position.x + Math.sin(evasiveYaw) * 1.4, safeRange[0], safeRange[1]),
      y: clamp(fish.position.y + (fish.startleOrigin ? -0.06 : .15), minY, maxY),
      z,
    }
  } else {
    const arch = habitat.archOpening
    const epoch = Math.floor((fish.simulationSeconds ?? 0) / SCHOOL_STATION_EPOCH_SECONDS)
    const upperSchool = fish.speciesId === 'blue-green-chromis' || fish.speciesId === 'lyretail-anthias'
    // Give groups separate turns behind the bridge, returning to their usual
    // flank stations between crossings. A blocked route falls back normally.
    const rearPass = (epoch + (fish.speciesId === 'blue-green-chromis' ? 0 : 2)) % 4 === 0
    if (arch && upperSchool && rearPass && attempt < 4) {
      const station = schoolStationState(fish)
      const height = max.y - min.y
      const depth = depthRange[0] + (depthRange[1] - depthRange[0]) * (0.2 + 0.3 * random(fish))
      target = {
        x: arch.x + station.side * (0.45 + 1.15 * random(fish)),
        y: clamp(max.y - height * depth, min.y + clearance, max.y - clearance),
        z: arch.z - 0.75 - 0.95 * random(fish),
      }
    } else if (arch && fish.speciesId === 'royal-gramma' && !localLoiter && epoch % 3 === 1 && attempt < 2) {
      // Approach the mouth before crossing the sill. Never steer an upper
      // water school down to the gramma's crevice depth.
      const nearMouth = Math.abs(fish.position.x - arch.x) < 0.55 && fish.position.y < arch.y + 0.4
      const through = nearMouth && fish.position.z > arch.z
      target = { x: arch.x + (random(fish) - 0.5) * 0.32, y: arch.y, z: arch.z + (through ? -1.55 : 1.85) }
    } else {
      target = sampleFreeWaterTarget(fish, habitat, clearance, depthRange, targetSector, effectiveLoiter, attempt < 6)
    }
  }
  if (!target || distance(fish.position, target) < minTargetDistance) return undefined
  const forwardCheckAttempts = isSchool ? 2 : 6
  if (fish.startleSeconds <= 0 && attempt < forwardCheckAttempts && fish.speed > 0.05) {
    const toDx = target.x - fish.position.x
    const toDy = target.y - fish.position.y
    const toDz = target.z - fish.position.z
    const toHoriz = Math.hypot(toDx, toDz)
    const forwardDot = toHoriz > 1e-6 ? (toDx * Math.sin(fish.yaw) + toDz * Math.cos(fish.yaw)) / toHoriz : 1
    if (forwardDot < 0.25) return undefined
    // For large reef cruisers in metric mode, favor sweeping lateral passes with
    // gentle vertical slopes on early attempts, relaxing freely on later attempts.
    if (habitat.meshNavigation !== undefined && (habitat.bounds.max.x - habitat.bounds.min.x) >= 4.0
      && !isSchool && !effectiveLoiter
      && fishRenderLength(fish.speciesId) >= LARGE_FISH_AVOIDANCE_MIN_LENGTH_M && attempt < 5) {
      if (Math.abs(toDx) < Math.abs(toDz) * 0.85) return undefined
      if (toHoriz > 0.2 && Math.abs(toDy) / toHoriz > 0.42) return undefined
    }
  }
  return target
}

function planMesh(fish: SwimmingFish, habitat: WaterHabitat, curiosity?: CuriousFishGoal) {
  const mesh = habitat.meshNavigation!
  const request = getNavigationRequest(fish.behavior)
  if (!validMeshNavigation(fish, habitat)) {
    fish.route = []
    fish.targetWait = .7
    if (request && fish.routeGeneration !== request.generation && fish.startleSeconds <= 0) reportMeshNavigationFailure(fish, request, 'unavailable')
    return
  }

  const radiusM = fish.collisionRadiusM!, planBudget = newPlanBudget(mesh)
  const lateralClearanceRadius = lateralClearanceForFish(fish, habitat, radiusM)
  if (request && fish.routeGeneration !== request.generation && fish.startleSeconds <= 0) {
    if (hasCompatibleAnchor(fish, habitat, request.anchor)
      && !shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, request.anchor)) {
      // Allow free reef patrol during `swim` instead of freezing anchored reef swimmers to one point.
      fish.routeGeneration = request.generation
      fish.navigationAnchor = undefined
    } else {
      const profile = getSpeciesBehaviorProfile(request.speciesId)
      const range = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds)?.worldYRange
      const anchorLateralClearance = lateralClearanceForFish(fish, habitat, radiusM, true)
      const candidates = validMeshRequest(fish, request) && profile
        ? orderHabitatAnchorsForRequest(request, habitat.bounds, habitat.anchors.filter(location => location.anchor === request.anchor
          && (!location.compatibleSpecies || location.compatibleSpecies.includes(profile.speciesId))
          && isAnchorDepthAllowed(location, range)
          && insideMeshWater(fish, habitat, location.position, true)))
        : []
      // A short resting bout can end before a cross-tank trip to cover.
      // Keep the existing side preference for patrols and other anchors.
      if (candidates.some(site => site.shadedRest)) {
        const restDistance = (site: HabitatAnchorLocation) =>
          site.shadedRest ? distance(fish.position, site.position) : Infinity
        candidates.sort((a, b) => restDistance(a) - restDistance(b))
      }
      let failure: 'blocked' | 'unavailable' = candidates.length ? 'blocked' : 'unavailable'
      for (const candidate of candidates) {
        if (!budgetAvailable(planBudget)) { failure = 'unavailable'; break }
        const result = findMeshRoute({ start: fish.position, target: candidate.position, waterBounds: habitat.bounds,
          fishClearanceRadius: radiusM, spacingM: mesh.spacingM, queryCapsule: meshQueryForSpecies(mesh, fish.speciesId)!, budget: planBudget.remaining,
          maxAbsXAtDepth: habitat.maxAbsXAtDepth, lateralClearanceRadius: anchorLateralClearance })
        const withinBudget = spendPlanBudget(planBudget, result.work)
        if (!withinBudget) { failure = 'unavailable'; break }
        if (result.status === 'route') {
          fish.routeGeneration = request.generation
          fish.targetWait = 0
          const smoothed = smoothMeshRouteCorners(fish, habitat, result.path, radiusM, true, planBudget)
          installRoute(fish, smoothed, request.anchor)
          return
        }
        if (result.status !== 'blocked') failure = 'unavailable'
        if (result.status === 'work-limit' && result.reason.startsWith('lattice-')) break
      }
      fish.routeGeneration = request.generation
      fish.behavior = reportNavigationOutcome(fish.behavior, request.generation, request.anchor, failure)
      if (!fish.navigationAnchor && fish.route.length > 0 && fish.waypoint < fish.route.length) return
      fish.route = []
      fish.navigationAnchor = undefined
    }
  }

  // AQ-82 AC #4 (mesh mode): same hold-at-anchor rule as the AABB planner —
  // hold during idle/forage/display/retreat (and home-bound anemone/burrow residents),
  // while freeing active reef swimmers to swim smooth curved routes during `swim`.
  if (request && fish.routeGeneration === request.generation && fish.startleSeconds <= 0
    && fish.behavior.targetAnchor === request.anchor
    && shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, request.anchor)
    && nearestCompatibleAnchor(fish, habitat, request.anchor)) {
    fish.route = []
    fish.targetWait = ANCHOR_HOLD_REFRESH_SECONDS
    return
  }

  const profile = getSpeciesBehaviorProfile(fish.speciesId)!
  const { min, max } = habitat.bounds, r = radiusM
  const depthRange = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds, r)?.normalizedDepthRange ?? profile.depthRange
  const sector = chooseLateralSector(fish, habitat)
  const fallbackSectors = ([-1, 0, 1] as const).filter(candidate => candidate !== sector)
  const localLoiter = fish.behavior.state === 'idle' && (!fish.behavior.targetAnchor || !hasCompatibleAnchor(fish, habitat, fish.behavior.targetAnchor))
  const minTargetDistance = isGroupSchoolingSpecies(fish.speciesId)
    ? Math.min(0.35, Math.max(0.18, (max.x - min.x) * 0.08))
    : 0.7
  // AQ-175 AC #1: an inquisitive mid-water fish noticing a calmly resting
  // pointer routes cleanly around obstacles toward its front-glass standoff.
  if (curiosity && !curiosity.atStandoff && curiosity.weight >= 0.25 && fish.startleSeconds <= 0
    && budgetAvailable(planBudget) && insideMeshWater(fish, habitat, curiosity.target, false)
    && distance(fish.position, curiosity.target) >= 0.35) {
    const curiousResult = findMeshRoute({
      start: fish.position,
      target: curiosity.target,
      waterBounds: habitat.bounds,
      fishClearanceRadius: r,
      spacingM: mesh.spacingM,
      queryCapsule: meshQueryForSpecies(mesh, fish.speciesId)!,
      budget: planBudget.remaining,
      maxAbsXAtDepth: habitat.maxAbsXAtDepth,
      lateralClearanceRadius,
    })
    if (spendPlanBudget(planBudget, curiousResult.work) && curiousResult.status === 'route') {
      const smoothed = smoothMeshRouteCorners(fish, habitat, curiousResult.path, r, false, planBudget)
      installRoute(fish, smoothed)
      return
    }
  }
  for (let attempt = 0; attempt < 12; attempt++) {
    if (!budgetAvailable(planBudget)) break
    const target = selectFreeWaterAttemptTarget(
      fish,
      habitat,
      r,
      lateralClearanceRadius,
      depthRange,
      sector,
      fallbackSectors,
      localLoiter,
      minTargetDistance,
      attempt,
    )
    if (!target) continue
    const result = findMeshRoute({ start: fish.position, target, waterBounds: habitat.bounds,
      fishClearanceRadius: r, spacingM: mesh.spacingM, queryCapsule: meshQueryForSpecies(mesh, fish.speciesId)!, budget: planBudget.remaining,
      maxAbsXAtDepth: habitat.maxAbsXAtDepth, lateralClearanceRadius })
    const withinBudget = spendPlanBudget(planBudget, result.work)
    if (!withinBudget) break
    if (result.status === 'route') {
      const smoothed = smoothMeshRouteCorners(fish, habitat, result.path, r, false, planBudget)
      installRoute(fish, smoothed)
      return
    }
    if (result.status === 'work-limit' && result.reason.startsWith('lattice-')) break
  }
  fish.targetWait = .7
}
function plan(fish: SwimmingFish, habitat: WaterHabitat, curiosity?: CuriousFishGoal) {
  const hostRequest = getNavigationRequest(fish.behavior)
  const host = fish.speciesId === 'ocellaris-clownfish' && hostRequest?.anchor === 'hostAnemone'
    ? nearestCompatibleAnchor(fish, habitat, 'hostAnemone') : undefined
  if (host && movementSafety(fish, habitat, host.position, anchorApproachClearanceM(fish)) === 'clear') {
    fish.routeGeneration = hostRequest!.generation
    // A nearby anemone is this fish's refuge. A generic evasive target
    // would send it out of the tentacles and up to its cruising band.
    if (fish.startleSeconds > 0) {
      installRoute(fish, [{ ...fish.position }, { ...host.position }], host.anchor)
      return
    }
    fish.navigationAnchor = undefined
    fish.route = []
    fish.targetWait = ANCHOR_HOLD_REFRESH_SECONDS
    return
  }
  if (habitat.meshNavigation !== undefined) { planMesh(fish, habitat, curiosity); return }
  const request = getNavigationRequest(fish.behavior)
  if (request && fish.routeGeneration !== request.generation && fish.startleSeconds <= 0) {
    if (hasCompatibleAnchor(fish, habitat, request.anchor)
      && !shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, request.anchor)) {
      fish.routeGeneration = request.generation
      fish.navigationAnchor = undefined
    } else {
      // AQ-82 AC #3: anchor routes use body-radius clearance — the anchor is a
      // measured point, and the legacy 0.5 m envelope would strand the fish
      // outside the interaction zone it is supposed to enter.
      const approachClearance = anchorApproachClearanceM(fish)
      const range = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds)?.worldYRange
      const anchorLocations = habitat.anchors.filter(location => isAnchorDepthAllowed(location, range))
      const result = resolveHabitatRoute({ request, start: fish.position, waterBounds: habitat.bounds, obstacles: habitat.obstacles, anchorLocations, fishClearanceRadius: approachClearance, maxAbsXAtDepth: habitat.maxAbsXAtDepth, lateralClearanceRadius: lateralClearanceForFish(fish, habitat, approachClearance, true) })
      fish.routeGeneration = request.generation
      if (result.status === 'route') { fish.targetWait = 0; fish.route = result.path; fish.waypoint = 1; fish.navigationAnchor = request.anchor; return }
      fish.behavior = reportNavigationOutcome(fish.behavior, request.generation, request.anchor, result.status)
      if (!fish.navigationAnchor && fish.route.length > 0 && fish.waypoint < fish.route.length) return
      fish.route = []
      fish.navigationAnchor = undefined
    }
  }
  // AQ-82 AC #4: hold at anchor during idle/forage/display/retreat (and home-bound residents),
  // while freeing anchored reef swimmers to swim smooth curved routes during `swim`.
  if (request && fish.routeGeneration === request.generation && fish.startleSeconds <= 0
    && fish.behavior.targetAnchor === request.anchor
    && shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, request.anchor)
    && nearestCompatibleAnchor(fish, habitat, request.anchor)) {
    fish.route = []
    fish.targetWait = ANCHOR_HOLD_REFRESH_SECONDS
    return
  }
  const profile = getSpeciesBehaviorProfile(fish.speciesId)!
  const { min, max } = habitat.bounds, r = fish.clearance + .08
  const depthRange = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds, r)?.normalizedDepthRange ?? profile.depthRange
  const sector = chooseLateralSector(fish, habitat)
  const fallbackSectors = ([-1, 0, 1] as const).filter(candidate => candidate !== sector)
  const localLoiter = fish.behavior.state === 'idle' && (!fish.behavior.targetAnchor || !hasCompatibleAnchor(fish, habitat, fish.behavior.targetAnchor))
  const minTargetDistance = isGroupSchoolingSpecies(fish.speciesId)
    ? Math.min(0.35, Math.max(0.18, (max.x - min.x) * 0.08))
    : 0.7
  if (curiosity && !curiosity.atStandoff && curiosity.weight >= 0.25 && fish.startleSeconds <= 0
    && distance(fish.position, curiosity.target) >= 0.35) {
    const curiousPath = findWaterRoute(routeInput(fish, habitat, curiosity.target, effectiveClearanceM(fish, habitat)))
    if (curiousPath) {
      fish.route = curiousPath
      fish.waypoint = 1
      fish.navigationAnchor = undefined
      return
    }
  }
  for (let attempt = 0; attempt < 12; attempt++) {
    const target = selectFreeWaterAttemptTarget(
      fish,
      habitat,
      r,
      r,
      depthRange,
      sector,
      fallbackSectors,
      localLoiter,
      minTargetDistance,
      attempt,
    )
    if (!target) continue
    // AQ-82: a fish leaving an anchor zone it nestled into routes out with
    // the same body-radius clearance it arrived with (escape rule); open
    // water keeps the legacy envelope.
    const path = findWaterRoute(routeInput(fish, habitat, target, effectiveClearanceM(fish, habitat)))
    if (path) { fish.route = path; fish.waypoint = 1; fish.navigationAnchor = undefined; return }
  }
  fish.targetWait = .7
}
export function movementSafety(fish: SwimmingFish, habitat: WaterHabitat, target: Vec3, clearanceOverride?: number, startOverride?: Vec3): 'clear' | 'blocked' | 'unavailable' {
  const start = startOverride ? { ...startOverride } : { ...fish.position }
  if (habitat.meshNavigation === undefined) return isWaterSegmentSafe({ ...routeInput(fish, habitat, target, clearanceOverride), start }) ? 'clear' : 'blocked'
  if (!validMeshNavigation(fish, habitat)) return 'unavailable'
  const end = { ...target }, radiusM = fish.collisionRadiusM!
  const anchorApproach = Boolean(
    fish.navigationAnchor
    || fish.behavior.targetAnchor === 'hostAnemone'
    || (clearanceOverride !== undefined && clearanceOverride < fish.clearance),
  )
  // The mesh oracle checks rock geometry; the glass boundary remains a separate constraint.
  if (!insideMeshWater(fish, habitat, start, anchorApproach) || !insideMeshWater(fish, habitat, end, anchorApproach)) return 'blocked'
  const query = meshQueryForSpecies(habitat.meshNavigation, fish.speciesId)
  const queryBudget = { ...habitat.meshNavigation.movementBudget }
  try {
    const result = query!({ ...start }, { ...end }, radiusM, { ...queryBudget })
    const validWork = result?.work && Number.isSafeInteger(result.work.nodeVisits) && result.work.nodeVisits >= 0
      && Number.isSafeInteger(result.work.triangleTests) && result.work.triangleTests >= 0
      && result.work.nodeVisits <= queryBudget.maxNodeVisits && result.work.triangleTests <= queryBudget.maxTriangleTests
    if (!validWork) return 'unavailable'
    return result.status === 'clear' || result.status === 'blocked' ? result.status : 'unavailable'
  } catch {
    return 'unavailable'
  }
}
function stepFishExtensions(fish: SwimmingFish, dt: number) {
  const result = fish.extensions.step(extensionSnapshot(fish), dt, true)
  fish.animationPlaybackRate = result.playbackRate
  for (const intent of result.behaviorIntents) fish.behavior = dispatchBehaviorEvent(fish.behavior, { ...intent, instanceId: fish.id })
}

export function stepSwimmingFish(fish: SwimmingFish, habitat: WaterHabitat, elapsed: number, stopped = false, options: { reducedMotion?: boolean } = {}) {
  if (holdCreviceResident(fish)) return
  if (stopped) return
  for (const dt of simulationSubsteps(elapsed)) {
    integrateSwimmingFish(fish, habitat, dt)
    stepFishExtensions(fish, dt)
    // AQ-82 AC #4: nestle/shelter/perch/graze while holding at an anchor.
    applyAnchorInteraction(fish, habitat, dt, options.reducedMotion)
  }
}

export type SchoolStepOptions = {
  /** Pause/reduced-motion freeze the steering nudge (the FSM route still advances, as in stepSwimmingFish). */
  paused?: boolean
  reducedMotion?: boolean
  /** Optional calm front-glass pointer curiosity cue (AQ-175 AC #1). */
  pointerCuriosity?: PointerCuriosityCue
}

/**
 * Schooling heading influence (AQ-84): the horizontal cohesion + alignment
 * steering direction for one fish, fed into `integrateSwimmingFish` so the
 * fish turns toward the school under its own yaw/turn kinematics instead of
 * being translated sideways. `cruiseSpeed` is the mean speed of conspecific
 * peers (m/s); the integrator blends the fish's cruise toward it so a
 * lagging outer fish accelerates forward along its heading to catch up.
 */
export type SchoolingHeadingInfluence = {
  dx: number
  dz: number
  cruiseSpeed?: number
  avoidance?: { dx: number; dz: number; weight: number }
}

function schoolingPeer(fish: SwimmingFish): SchoolingPeer {
  return {
    id: fish.id,
    speciesId: fish.speciesId as SchoolingPeer['speciesId'],
    position: { ...fish.position },
    yaw: fish.yaw,
    speed: fish.speed,
    clearanceRadius: fish.clearance,
    // AQ-85: fish-to-fish separation uses the species-proportional physical
    // body radius; `clearance` stays the habitat-obstacle envelope and is
    // only used for segment safety against rocks/walls.
    bodyRadiusM: fishBodyRadiusM(fish.speciesId),
    startleSeconds: fish.startleSeconds,
  }
}

/**
 * Steps a whole school together (AQ-41 AC #1/#3/#4, AQ-44 AC #4/#5): the same
 * per-fish FSM + route integration as `stepSwimmingFish`, plus species-aware
 * Boids steering (`evaluateSchoolingSteering`) folded into the fish's own
 * locomotion (AQ-84). Steering is computed from a pre-move peer snapshot
 * taken once per substep, so results are order-independent and deterministic
 * for a given seed/frame. Cohesion/alignment steer the fish's heading: the
 * horizontal cohesion + alignment direction is passed into
 * `integrateSwimmingFish`, which rotates yaw toward it within the species
 * turn limit and drives the turn kinematics (bank, spine bend, body flex),
 * so outer fish turn and swim into the school instead of sliding sideways.
 * Only personal-space separation still translates the body, as a small
 * bounded nudge applied only when `movementSafety()` reports `clear` for
 * the resulting segment, and dropped — never forced — otherwise.
 * Cohesion/alignment apply only while the fish's motion intent is `hold` or
 * `travel` (idle/swim); separation applies in every state to each moving species.
 * A stopped fish (e.g. keyboard-focused) does not move but still counts as
 * a peer. Fixed cave residents are excluded from this moving peer set.
 * `stopped` is either one flag for the whole school or one flag per fish.
 */
export function stepSwimmingSchool(
  fishes: readonly SwimmingFish[],
  habitat: WaterHabitat,
  elapsed: number,
  stopped: readonly boolean[] | boolean = false,
  options: SchoolStepOptions = {},
) {
  const isStopped = (index: number) => Array.isArray(stopped) ? Boolean(stopped[index]) : stopped
  const moving = fishes.map((fish, index) => ({ fish, index }))
    .filter(({ fish }) => !holdCreviceResident(fish))
  for (const dt of simulationSubsteps(elapsed)) {
    const peers = moving.map(({ fish }) => schoolingPeer(fish))
    moving.forEach(({ fish, index }, peerIndex) => {
      if (isStopped(index)) return
      const intent = getMotionIntent(fish.behavior.state)
      const steering = evaluateSchoolingSteering({
        self: peers[peerIndex],
        peers,
        waterBounds: habitat.bounds,
        obstacles: habitat.obstacles,
        dt,
        paused: options.paused,
        reducedMotion: options.reducedMotion,
        cohesionAllowed: intent === 'hold' || intent === 'travel',
        isSegmentSafe: (_start, target) => movementSafety(fish, habitat, target) === 'clear',
      })
      // AQ-84: cohesion/alignment become a heading influence for the
      // integrator; the fish turns toward the school and closes the
      // distance by swimming forward along its new heading.
      const schoolDx = steering.cohesion.x + steering.alignment.x
      const schoolDz = steering.cohesion.z + steering.alignment.z
      const avoidance = habitat.meshNavigation !== undefined
        ? evaluateLargeFishAvoidanceHeading({
            self: peers[peerIndex],
            peers,
            paused: options.paused,
            reducedMotion: options.reducedMotion,
          })
        : { dx: 0, dz: 0, weight: 0 }
      const hasSchool = Math.hypot(schoolDx, schoolDz) > 1e-9
      const hasAvoid = avoidance.weight > 1e-4
      const schooling: SchoolingHeadingInfluence | undefined =
        hasSchool || hasAvoid
          ? {
              dx: hasSchool ? schoolDx : 0,
              dz: hasSchool ? schoolDz : 0,
              cruiseSpeed: hasSchool ? meanConspecificPeerSpeed(peers, fish) : undefined,
              avoidance: hasAvoid ? avoidance : undefined,
            }
          : undefined
      const curiosity = options.pointerCuriosity && !options.paused && !options.reducedMotion
        ? computeCuriousFishGoal({
            id: fish.id,
            speciesId: fish.speciesId,
            position: fish.position,
            state: fish.behavior.state,
            startleSeconds: fish.startleSeconds,
            clearance: habitat.meshNavigation !== undefined && fish.collisionRadiusM !== undefined
              ? fish.collisionRadiusM
              : effectiveClearanceM(fish, habitat),
            lateralClearance: lateralClearanceForFish(
              fish,
              habitat,
              habitat.meshNavigation !== undefined && fish.collisionRadiusM !== undefined
                ? fish.collisionRadiusM
                : effectiveClearanceM(fish, habitat),
            ),
            bounds: habitat.bounds,
            anchors: habitat.anchors,
            maxAbsXAtDepth: habitat.maxAbsXAtDepth,
            cue: options.pointerCuriosity,
          })
        : undefined
      const substepStart = { ...fish.position }
      integrateSwimmingFish(fish, habitat, dt, schooling, curiosity)
      // AQ-84: only separation still moves the body directly, as a small
      // bounded nudge while fish overlap; regular cohesion/alignment never
      // translate the fish. Verify both the incremental nudge and the combined
      // substep chord stay obstacle-clear around corners.
      if (steering.separation.x || steering.separation.y || steering.separation.z) {
        const candidate = {
          x: fish.position.x + steering.separation.x,
          y: fish.position.y + steering.separation.y,
          z: fish.position.z + steering.separation.z,
        }
        if (movementSafety(fish, habitat, candidate) === 'clear'
          && movementSafety(fish, habitat, candidate, undefined, substepStart) === 'clear') {
          fish.position = candidate
        }
      }
      stepFishExtensions(fish, dt)
      // AQ-82 AC #4: school members holding at an anchor get the same
      // interaction pose as solitary fish (nestle/shelter/perch/graze).
      applyAnchorInteraction(fish, habitat, dt, options.reducedMotion, curiosity)
    })
  }
}

function meanConspecificPeerSpeed(peers: readonly SchoolingPeer[], fish: SwimmingFish): number | undefined {
  let total = 0
  let count = 0
  for (const peer of peers) {
    if (peer.id === fish.id || peer.speciesId !== fish.speciesId || peer.startleSeconds > 0) continue
    total += peer.speed
    count++
  }
  return count > 0 ? total / count : undefined
}

/**
 * Explicit, scoped group disturbance (AQ-41 AC #4 / AQ-44 AC #4): dispatches
 * a `group-disturbance` event with `instanceIds` set to exactly the
 * conspecific grouping-species members of this school — never the omitted
 * (all-fish) form, and never to solitary species. A chromis in `swim` retreats
 * to `branchingCoralRefuge` at ×1.7 per its profile; anthias has no retreat
 * state, so a disturbance leaves it on its existing idle/swim/forage cycle
 * (no retreat is invented). There is currently no live UI trigger for this —
 * a single service click must stay a single-fish `fish-activation` — so the
 * helper is the scoped event path for a future disturbance source, proven in
 * tests. It does not set `startleSeconds`: fleeing fish are already excluded
 * from cohesion/alignment by their `flee` motion intent.
 */
export function disturbSchool(fishes: readonly SwimmingFish[], speciesId: string, trigger: 'threat-cue' | 'high-effort-cue' = 'threat-cue'): void {
  const members = fishes.filter(fish => fish.speciesId === speciesId && isGroupSchoolingSpecies(fish.speciesId))
  if (!members.length) return
  const instanceIds = members.map(fish => fish.id)
  for (const fish of members) {
    fish.behavior = dispatchBehaviorEvent(fish.behavior, { type: 'group-disturbance', instanceIds, trigger })
  }
}
function integrateSwimmingFish(
  fish: SwimmingFish,
  habitat: WaterHabitat,
  dt: number,
  schooling?: SchoolingHeadingInfluence,
  curiosity?: CuriousFishGoal,
) {
  // Configured mesh mode is fail-closed. Invalidate stale routes before they
  // can trigger arrival or movement through a legacy AABB fallback.
  if (habitat.meshNavigation !== undefined && !validMeshNavigation(fish, habitat)) {
    if (fish.navigationAnchor) fish.behavior = reportNavigationOutcome(fish.behavior, fish.routeGeneration, fish.navigationAnchor, 'unavailable')
    fish.route = []; fish.speed = 0; fish.targetWait = .7; fish.navigationAnchor = undefined
  }
  const inAnchorApproach = Boolean(fish.navigationAnchor || fish.behavior.targetAnchor === 'hostAnemone')
  if (habitat.meshNavigation !== undefined && validMeshNavigation(fish, habitat) && !insideMeshWater(fish, habitat, fish.position, inAnchorApproach)) {
    if (fish.navigationAnchor) fish.behavior = reportNavigationOutcome(fish.behavior, fish.routeGeneration, fish.navigationAnchor, 'blocked')
    fish.route = []; fish.speed = 0; fish.targetWait = .7; fish.navigationAnchor = undefined
  }
  fish.simulationSeconds = (fish.simulationSeconds ?? 0) + dt
  fish.behavior = advanceFishBehavior(fish.behavior, dt)
  const profile = getSpeciesBehaviorProfile(fish.speciesId)!
  // AQ-82 AC #3: while en route to an anchor, holding at one, or escaping
  // the legacy envelope after nestling close to the rock, this fish navigates
  // with body-radius clearance instead of the 0.5 m comfort envelope.
  const effectiveClearance = effectiveClearanceM(fish, habitat)
  // AQ-84: rotate the heading toward the schooling direction first, within
  // the species turn limit for this substep. The route turn below is then
  // capped by the remaining budget, so the total turn in one substep never
  // exceeds the species limit. Forward motion along the updated yaw (in the
  // main path) closes the distance to the school — no sideways translation.
  const schoolHeadingMag = schooling ? Math.hypot(schooling.dx, schooling.dz) : 0
  const schoolHeading = schoolHeadingMag > 1e-9 ? Math.atan2(schooling!.dx, schooling!.dz) : fish.yaw
  const schoolDelta = Math.atan2(Math.sin(schoolHeading - fish.yaw), Math.cos(schoolHeading - fish.yaw))
  const baseTurnRateRad = (fish.behavior.variation.turnDegreesPerSecond * Math.PI) / 180
  const minTurnRadiusM = Math.max(0.14, fishBodyRadiusM(fish.speciesId) * 4.5)
  const hasActiveRoute = fish.route.length > 0 && fish.waypoint < fish.route.length
  const schoolTurnShare = hasActiveRoute ? 0.42 : 1
  const schoolMaxTurn = computeMaxBiomechanicalYawRate(
    fish.speed,
    baseTurnRateRad,
    minTurnRadiusM,
    fish.startleSeconds,
    schoolDelta,
  ) * dt * schoolTurnShare
  const schoolTurn = clamp(schoolDelta * Math.min(1, dt * 8.0), -schoolMaxTurn, schoolMaxTurn)
  fish.yaw += schoolTurn
  fish.startleSeconds = Math.max(0, fish.startleSeconds - dt); fish.targetWait -= dt
  if (fish.startleSeconds <= 0 && fish.startleOrigin) fish.startleOrigin = undefined
  if (fish.behavior.state === 'swim' && fish.startleSeconds <= 0 && fish.behavior.stateElapsedSeconds > 2 && fish.routeGeneration !== fish.behavior.navigationGeneration) {
    const forageTransition = profile.transitions.find(t => t.from === 'swim' && t.trigger === 'foraging-opportunity')
    const targetState = forageTransition ? profile.states[forageTransition.to] : undefined
    const expectedAnchor = targetState ? ('destination' in targetState ? targetState.destination : targetState.anchor) : undefined
    if (forageTransition && habitat.anchors.some(anchor =>
      (!expectedAnchor || anchor.anchor === expectedAnchor)
      && isSpeciesCompatibleWithAnchor(fish.speciesId, anchor)
      && distance(anchor.position, fish.position) < 0.9)) {
      fish.behavior = dispatchBehaviorEvent(fish.behavior, { type: 'behavior-opportunity', instanceId: fish.id, trigger: 'foraging-opportunity' })
    }
  }
  const request = getNavigationRequest(fish.behavior)
  const urgentTransition = fish.behavior.state === 'retreat' || fish.behavior.state === 'burst'
  let pendingAnchorPreempt = Boolean(
    fish.startleSeconds <= 0
    && fish.behavior.navigationGeneration !== fish.routeGeneration
    && request
    && shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, request.anchor)
    && hasCompatibleAnchor(fish, habitat, request.anchor),
  )
  // Avoid yanking a cruising fish 180° backward mid-route for a non-urgent anchor
  // transition (e.g. idle/forage timer tick) when the anchor lies behind its heading;
  // let it finish its current crossing segment first, then head smoothly to the anchor.
  if (pendingAnchorPreempt && !urgentTransition && request!.anchor !== 'hostAnemone'
    && hasActiveRoute && fish.speed > 0.22) {
    const activeTarget = fish.route[fish.waypoint]
    if (activeTarget && distance(fish.position, activeTarget) > 0.35) {
      const candidates = habitat.anchors.filter(location => location.anchor === request!.anchor
        && (!location.compatibleSpecies || location.compatibleSpecies.includes(fish.speciesId as never)))
      const nearest = candidates.sort((a, b) => distance(fish.position, a.position) - distance(fish.position, b.position))[0]
      if (nearest) {
        const toAx = nearest.position.x - fish.position.x
        const toAz = nearest.position.z - fish.position.z
        const toAHoriz = Math.hypot(toAx, toAz)
        const forwardDotAnchor = toAHoriz > 1e-6 ? (toAx * Math.sin(fish.yaw) + toAz * Math.cos(fish.yaw)) / toAHoriz : 1
        if (forwardDotAnchor < 0.15) pendingAnchorPreempt = false
      }
    }
  }
  if (fish.startleSeconds <= 0 && fish.behavior.navigationGeneration !== fish.routeGeneration && urgentTransition) {
    if (fish.route.length > 0) fish.targetWait = 0
    fish.route = []
    fish.navigationAnchor = undefined
    if (!request) fish.routeGeneration = fish.behavior.navigationGeneration
  }
  if (((!fish.route.length || fish.waypoint >= fish.route.length) && fish.targetWait <= 0) || pendingAnchorPreempt) plan(fish, habitat, curiosity)
  let rawTarget = fish.route[fish.waypoint]
  if (!rawTarget) {
    const holdingAnchor = Boolean(
      fish.behavior.targetAnchor
      && shouldHoldAtAnchorDuringState(fish.speciesId, fish.behavior.state, fish.behavior.targetAnchor)
      && nearestCompatibleAnchor(fish, habitat, fish.behavior.targetAnchor),
    )
    let curiousTurn = 0
    let curiousDelta = 0
    if (curiosity && curiosity.weight > 0.05 && !holdingAnchor && fish.startleSeconds <= 0) {
      const lookDx = (curiosity.atStandoff ? curiosity.lookTarget.x : curiosity.target.x) - fish.position.x
      const lookDz = (curiosity.atStandoff ? curiosity.lookTarget.z : curiosity.target.z) - fish.position.z
      if (Math.hypot(lookDx, lookDz) > 0.04) {
        const desiredYaw = Math.atan2(lookDx, lookDz)
        curiousDelta = Math.atan2(Math.sin(desiredYaw - fish.yaw), Math.cos(desiredYaw - fish.yaw))
        const curiousMaxRate = baseTurnRateRad * 0.55 * clamp(0.45 + curiosity.weight * 0.55, 0.45, 1)
        const yawStep = stepDampedAngularAxis({
          errorRad: curiousDelta,
          currentVelocityRadPerSec: fish.yawVelocityRadPerSec ?? 0,
          maxRateRadPerSec: curiousMaxRate,
          maxAccelRadPerSec2: 6.0,
          proportionalGain: 4.5,
          dt,
        })
        curiousTurn = clamp(yawStep.stepRad, -curiousMaxRate * dt, curiousMaxRate * dt)
        fish.yaw += curiousTurn
        fish.yawVelocityRadPerSec = yawStep.velocityRadPerSec
      } else {
        fish.yawVelocityRadPerSec = (fish.yawVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
      }
      if (!curiosity.atStandoff) {
        const cruise = fish.behavior.variation.cruiseSpeedTankWidthsPerSecond * (habitat.bounds.max.x - habitat.bounds.min.x)
        const targetDriftSpeed = cruise * (0.38 + 0.34 * curiosity.weight) * Math.max(0.25, Math.cos(curiousDelta))
        fish.speed += (targetDriftSpeed - fish.speed) * Math.min(1, dt * 3.0)
        const stepDist = Math.max(0, fish.speed * dt)
        if (stepDist > 1e-5) {
          const dyToGoal = curiosity.target.y - fish.position.y
          const verticalStep = clamp(dyToGoal * Math.min(1, dt * 1.4), -stepDist * 0.3, stepDist * 0.3)
          const depthRange = evaluateTieredVerticalDepthRange(fish.speciesId, habitat.bounds, effectiveClearance)?.worldYRange
          const nextY = depthRange
            ? clamp(fish.position.y + verticalStep, depthRange[0], depthRange[1])
            : clamp(fish.position.y + verticalStep, habitat.bounds.min.y + effectiveClearance, habitat.bounds.max.y - effectiveClearance)
          const candidate: Vec3 = {
            x: fish.position.x + Math.sin(fish.yaw) * stepDist,
            y: nextY,
            z: fish.position.z + Math.cos(fish.yaw) * stepDist,
          }
          if (movementSafety(fish, habitat, candidate, effectiveClearance) === 'clear') {
            fish.position = candidate
          } else {
            fish.speed *= Math.exp(-dt * 4.5)
          }
        }
      } else {
        fish.speed *= Math.exp(-dt * 2.2)
      }
    } else {
      fish.speed *= Math.exp(-dt * 1.8)
      fish.yawVelocityRadPerSec = (fish.yawVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
    }
    if (!holdingAnchor) {
      // Gently level out pitch and damp pitch velocity when pausing/hovering between free-water routes.
      const levelStep = stepDampedAngularAxis({
        errorRad: -fish.pitch,
        currentVelocityRadPerSec: fish.pitchVelocityRadPerSec ?? 0,
        maxRateRadPerSec: MAX_PITCH_RATE_RAD_PER_SEC_METRIC * 0.6,
        maxAccelRadPerSec2: 3.0,
        proportionalGain: 2.4,
        dt,
      })
      fish.pitch += levelStep.stepRad
      fish.pitchVelocityRadPerSec = levelStep.velocityRadPerSec
    } else {
      fish.pitchVelocityRadPerSec = 0
    }
    fish.lookaheadBlend = 1
    // Level out after a traveling turn; stationary school pivots do not
    // sustain the bank inherited from the preceding route.
    fish.bank *= Math.exp(-dt * 3.5)
    // AQ-84: with no route to follow the fish still turns in place toward
    // the school or calm resting pointer, and the turn kinematics record that turn.
    const totalTurn = schoolTurn + curiousTurn
    const primaryDelta = Math.abs(curiousTurn) > Math.abs(schoolTurn) ? curiousDelta : schoolDelta
    fish.turnKinematics = stepFishTurnKinematics(fish.turnKinematics, totalTurn, dt, fish.speed, fish.startleSeconds, primaryDelta)
    return
  }
  let rawDx = rawTarget.x - fish.position.x, rawDy = rawTarget.y - fish.position.y, rawDz = rawTarget.z - fish.position.z, rawRemaining = Math.hypot(rawDx, rawDy, rawDz)
  let isFinalWaypoint = fish.waypoint + 1 >= fish.route.length
  const horizontalRemaining = Math.hypot(rawDx, rawDz)
  const waypointAbeam = horizontalRemaining > 0.4 * rawRemaining
    && (rawDx * Math.sin(fish.yaw) + rawDz * Math.cos(fish.yaw)) / Math.max(horizontalRemaining, 1e-9) < 0.7
  const passRadius = Math.max(0.35, Math.min(0.6, fish.speed * 0.55))
  const passedWaypoint = rawRemaining < passRadius && waypointAbeam && fish.speed > .04
  const turnWaypointReady = rawRemaining < .025 || (!isFinalWaypoint && rawRemaining < .28) || passedWaypoint
  const meshWaypointWithinSubstep = habitat.meshNavigation === undefined || rawRemaining <= .015 * dt + 1e-12 || passedWaypoint
  if (turnWaypointReady && meshWaypointWithinSubstep) {
    if (habitat.meshNavigation !== undefined) {
      const clearance = movementSafety(fish, habitat, rawTarget, effectiveClearance)
      if (clearance !== 'clear') {
        fish.route = []; fish.speed = Math.min(fish.speed * Math.exp(-dt * 14), 0.04); fish.targetWait = clearance === 'blocked' ? .2 : .7
        fish.yawVelocityRadPerSec = (fish.yawVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
        fish.pitchVelocityRadPerSec = (fish.pitchVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
        fish.lookaheadBlend = 0
        if (fish.navigationAnchor) {
          fish.behavior = reportNavigationOutcome(fish.behavior, fish.routeGeneration, fish.navigationAnchor, clearance)
          fish.navigationAnchor = undefined
        }
        fish.turnKinematics = stepFishTurnKinematics(fish.turnKinematics, schoolTurn, dt, fish.speed, fish.startleSeconds, schoolDelta)
        return
      }
      // Close route points may be acknowledged within a small tolerance when
      // the heading step is clear; only snap position when it fits this substep.
      if (rawRemaining <= .015 * dt + 1e-12) fish.position = { ...rawTarget }
    }
    completeRouteWaypoint(fish)
    const nextWaypoint = fish.route[fish.waypoint]
    if (!nextWaypoint) {
      // Carry turn inertia smoothly instead of slamming angular velocity to 0 on final arrival.
      const coastVel = (fish.yawVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
      const coastTurn = coastVel * dt
      fish.yaw += coastTurn
      fish.yawVelocityRadPerSec = coastVel
      fish.lookaheadBlend = 1
      fish.turnKinematics = stepFishTurnKinematics(fish.turnKinematics, coastTurn + schoolTurn, dt, fish.speed, fish.startleSeconds, schoolDelta)
      const targetBank = clamp(-fish.turnKinematics.smoothedYawRate * 0.12, -0.18, 0.18)
      fish.bank += (targetBank - fish.bank) * Math.min(1, dt * 5.5)
      return
    }
    // Continue directly toward the next intermediate waypoint in the same substep
    // so waypoint handoffs never create a 1-frame dead-stop or yaw-rate zero snap.
    rawTarget = nextWaypoint
    rawDx = rawTarget.x - fish.position.x
    rawDy = rawTarget.y - fish.position.y
    rawDz = rawTarget.z - fish.position.z
    rawRemaining = Math.hypot(rawDx, rawDy, rawDz)
    isFinalWaypoint = fish.waypoint + 1 >= fish.route.length
    if (rawRemaining <= 1e-9) {
      fish.turnKinematics = stepFishTurnKinematics(fish.turnKinematics, schoolTurn, dt, fish.speed, fish.startleSeconds, schoolDelta)
      return
    }
  }
  const cruise = fish.behavior.variation.cruiseSpeedTankWidthsPerSecond * (habitat.bounds.max.x - habitat.bounds.min.x)
  const archetype = getRigArchetypeForSpecies(fish.speciesId)
  const candidateLookahead = computeLookaheadTarget(
    fish.position,
    fish.route,
    fish.waypoint,
    cruise,
    archetype,
  )
  const hasDistinctLookahead = Boolean(
    candidateLookahead
    && candidateLookahead !== rawTarget
    && distance(candidateLookahead, rawTarget) > 1e-5
    && movementSafety(fish, habitat, candidateLookahead, effectiveClearance) === 'clear',
  )
  const lookaheadBlocked = Boolean(
    candidateLookahead
    && candidateLookahead !== rawTarget
    && distance(candidateLookahead, rawTarget) > 1e-5
    && !hasDistinctLookahead,
  )
  const prevBlend = fish.lookaheadBlend ?? 1
  const nextBlend = lookaheadBlocked
    ? Math.max(0, prevBlend - dt * 8.0)
    : Math.min(1, prevBlend + dt * 8.0)
  fish.lookaheadBlend = nextBlend
  let steerTarget = rawTarget
  if (candidateLookahead && nextBlend > 1e-4) {
    const blendedTarget: Vec3 = nextBlend >= 0.999
      ? candidateLookahead
      : {
          x: rawTarget.x + (candidateLookahead.x - rawTarget.x) * nextBlend,
          y: rawTarget.y + (candidateLookahead.y - rawTarget.y) * nextBlend,
          z: rawTarget.z + (candidateLookahead.z - rawTarget.z) * nextBlend,
        }
    if (hasDistinctLookahead || movementSafety(fish, habitat, blendedTarget, effectiveClearance) === 'clear') {
      steerTarget = blendedTarget
    } else {
      fish.lookaheadBlend = 0
    }
  }
  const dx = steerTarget.x - fish.position.x, dz = steerTarget.z - fish.position.z
  let dy = steerTarget.y - fish.position.y
  const steerHoriz = Math.hypot(dx, dz)
  const anchorDocking = fish.navigationAnchor !== undefined && rawRemaining < 0.35
  let steerDx = dx
  let steerDz = dz
  const avoid = schooling?.avoidance
  if (avoid && avoid.weight > 1e-4 && !anchorDocking && fish.startleSeconds <= 0) {
    const horizLen = Math.max(0.25, steerHoriz)
    const blend = clamp(avoid.weight * 0.65, 0, 0.65)
    steerDx = dx * (1 - blend) + avoid.dx * horizLen * blend
    steerDz = dz * (1 - blend) + avoid.dz * horizLen * blend
  } else if (curiosity && curiosity.weight > 0.08 && !anchorDocking && fish.startleSeconds <= 0 && !curiosity.atStandoff) {
    const toCurDx = curiosity.target.x - fish.position.x
    const toCurDy = curiosity.target.y - fish.position.y
    const toCurDz = curiosity.target.z - fish.position.z
    const toCurHoriz = Math.hypot(toCurDx, toCurDz)
    if (toCurHoriz > 0.12) {
      const blend = clamp(curiosity.weight * 0.42, 0, 0.42)
      const horizLen = Math.max(0.25, steerHoriz)
      const candDx = steerDx * (1 - blend) + (toCurDx / toCurHoriz) * horizLen * blend
      const candDz = steerDz * (1 - blend) + (toCurDz / toCurHoriz) * horizLen * blend
      const candHoriz = Math.hypot(candDx, candDz)
      if (candHoriz > 1e-4) {
        const probeDist = Math.min(0.42, toCurHoriz)
        const probeY = fish.position.y + clamp(toCurDy * blend, -probeDist * 0.35, probeDist * 0.35)
        const probe: Vec3 = {
          x: fish.position.x + (candDx / candHoriz) * probeDist,
          y: probeY,
          z: fish.position.z + (candDz / candHoriz) * probeDist,
        }
        if (movementSafety(fish, habitat, probe, effectiveClearance) === 'clear') {
          steerDx = candDx
          steerDz = candDz
          dy = dy * (1 - blend * 0.5) + toCurDy * (blend * 0.5)
        }
      }
    }
  }
  let heading = Math.atan2(steerDx, steerDz)
  if (habitat.meshNavigation === undefined && Math.hypot(steerDx, steerDz) < 0.05) {
    const nextWp = fish.route[fish.waypoint + 1]
    if (nextWp && Math.hypot(nextWp.x - fish.position.x, nextWp.z - fish.position.z) > 0.05) {
      heading = Math.atan2(nextWp.x - fish.position.x, nextWp.z - fish.position.z)
    } else {
      heading = fish.yaw
    }
  }
  let delta = Math.atan2(Math.sin(heading - fish.yaw), Math.cos(heading - fish.yaw))
  // Near the ±π branch cut, continue turning in the active angular-velocity
  // direction instead of braking and reversing across 180°.
  const prevYawVel = fish.yawVelocityRadPerSec ?? 0
  if (Math.abs(delta) > 2.75 && Math.abs(prevYawVel) > 0.25 && Math.sign(delta) !== Math.sign(prevYawVel)) {
    delta += Math.sign(prevYawVel) * Math.PI * 2
  }
  const bioMaxTurn = computeMaxBiomechanicalYawRate(
    fish.speed,
    baseTurnRateRad,
    minTurnRadiusM,
    fish.startleSeconds,
    delta,
  )
  const maxTurn = (anchorDocking ? Math.max(bioMaxTurn, baseTurnRateRad * 1.4) : bioMaxTurn) * dt
  // AQ-84: the route turn shares the species turn budget with the schooling
  // turn already applied above, so the total turn in one substep never
  // exceeds the species limit.
  const routeMaxTurn = Math.max(0, maxTurn - Math.abs(schoolTurn))
  const largeCruiser = archetype === 'labriform_rigid_disc' || archetype === 'labriform_cruiser' || archetype === 'banner_hoverer'
  const yawMaxAccel = fish.startleSeconds > 0
    ? (largeCruiser ? 18.0 : 24.0)
    : (largeCruiser ? 7.5 : 12.0)
  const yawStep = stepDampedAngularAxis({
    errorRad: delta,
    currentVelocityRadPerSec: prevYawVel,
    maxRateRadPerSec: routeMaxTurn / Math.max(dt, 1e-6),
    maxAccelRadPerSec2: yawMaxAccel,
    proportionalGain: fish.startleSeconds > 0 ? 11.0 : (largeCruiser ? 6.0 : 9.0),
    dt,
  })
  const turn = clamp(yawStep.stepRad, -routeMaxTurn, routeMaxTurn)
  fish.yaw += turn
  fish.yawVelocityRadPerSec = yawStep.velocityRadPerSec
  const rawDesiredPitch = -Math.atan2(dy, steerHoriz)
  const speciesPitchCap = habitat.meshNavigation !== undefined
    ? maxMetricPitchRadForSpecies(fish.speciesId, steerHoriz, dy)
    : MAX_PITCH_RAD_LEGACY
  // Allow steeper obstacle-clearing pitch in metric mode only when an obstacle-detour
  // segment genuinely needs more pitch to clear rock/coral (e.g. diving under an overhang).
  let pitchCap = speciesPitchCap
  if (habitat.meshNavigation !== undefined && Math.abs(rawDesiredPitch) > speciesPitchCap && allowsSteepPitch(fish.speciesId)) {
    const probeDist = Math.max(rawRemaining, 0.55)
    const probeAt = (cap: number) => {
      const p = clamp(rawDesiredPitch, -cap, cap)
      const v = computeHeadingLockedStepVector(fish.yaw, p, probeDist)
      return movementSafety(fish, habitat, { x: fish.position.x + v.x, y: fish.position.y + v.y, z: fish.position.z + v.z }, effectiveClearance)
    }
    const detourCap = largeCruiser ? 0.68 : 0.85
    if (probeAt(speciesPitchCap) !== 'clear') {
      pitchCap = probeAt(detourCap) === 'clear' ? detourCap : MAX_PITCH_RAD_METRIC
    } else if (fish.route.length > 2 && Math.abs(dy) > steerHoriz * 0.85) {
      pitchCap = detourCap
    }
  }
  const desiredPitch = clamp(rawDesiredPitch, -pitchCap, pitchCap)
  if (habitat.meshNavigation !== undefined) {
    // A hovering grouper eases back onto the reef slope. A distant waypoint
    // below it should not nose the whole body down at full pursuit speed.
    const holding = fish.speciesId === FLAGTAIL_GROUPER_ID && fish.startleSeconds <= 0
      ? 1 - clamp(fish.speed / (.35 * fishRenderLength(fish.speciesId)), 0, 1) : 0
    const pitchStep = stepDampedAngularAxis({
      errorRad: desiredPitch - fish.pitch,
      currentVelocityRadPerSec: fish.pitchVelocityRadPerSec ?? 0,
      maxRateRadPerSec: MAX_PITCH_RATE_RAD_PER_SEC_METRIC * (1 - .74 * holding),
      maxAccelRadPerSec2: (largeCruiser ? 3.2 : 4.8) * (1 - .72 * holding),
      proportionalGain: largeCruiser ? 3.2 : 4.0,
      dt,
    })
    const maxPitchStep = MAX_PITCH_RATE_RAD_PER_SEC_METRIC * dt
    fish.pitch = clamp(fish.pitch + clamp(pitchStep.stepRad, -maxPitchStep, maxPitchStep), -MAX_PITCH_RAD_METRIC, MAX_PITCH_RAD_METRIC)
    fish.pitchVelocityRadPerSec = pitchStep.velocityRadPerSec
  } else {
    fish.pitch += (desiredPitch - fish.pitch) * Math.min(1, dt * (rawRemaining < 0.45 ? 10 : 4))
    fish.pitchVelocityRadPerSec = 0
  }
  // AQ-84: banking and the turning rig reflect the smoothed total turn rate
  // (schooling + route) so bank never jerks on single-substep target switches.
  fish.turnKinematics = stepFishTurnKinematics(fish.turnKinematics, turn + schoolTurn, dt, fish.speed, fish.startleSeconds, delta)
  const targetBank = clamp(-fish.turnKinematics.smoothedYawRate * 0.12, -0.18, 0.18)
  fish.bank += (targetBank - fish.bank) * Math.min(1, dt * 5.5)
  let multiplier = profile.states[fish.behavior.state]?.speedMultiplier ?? 1
  // Idle describes hovering at home, not crawling across open water to it.
  if (fish.speciesId === 'ocellaris-clownfish' && fish.navigationAnchor === 'hostAnemone' && rawRemaining > .35) {
    multiplier = Math.max(multiplier, profile.states.swim?.speedMultiplier ?? 1)
  }
  // AQ-84: a lagging outer fish accelerates forward along its heading toward
  // the schoolmates' cruise speed (blended 25%, capped at +20% of its own
  // cruise) instead of being dragged sideways to catch up.
  const schoolCruise = schooling?.cruiseSpeed
  const effectiveCruise = schoolCruise !== undefined && Number.isFinite(schoolCruise)
    ? cruise * 0.75 + Math.min(Math.max(0, schoolCruise), cruise * 1.2) * 0.25
    : cruise
  const effort = fish.startleSeconds > 0 ? (fish.startleOrigin ? 3.5 : 2.8) : multiplier
  const turnSpeedFactor = evaluateTurnSpeedFactor(
    delta,
    fish.startleSeconds,
    fish.turnKinematics.maneuverStage,
    habitat.meshNavigation !== undefined,
  )
  const arrivalSlowdown = isFinalWaypoint ? Math.min(1, rawRemaining / 0.18) : 1.0
  const wanted = effectiveCruise * effort * turnSpeedFactor * arrivalSlowdown * (fish.strokeThrust ?? 1)
  fish.speed += (wanted - fish.speed) * Math.min(1, dt * (fish.startleSeconds > 0 ? 8 : 3.2))

  const travel = Math.min(rawRemaining, Math.max(.015, fish.speed) * dt)
  const chordDir = { x: rawDx / rawRemaining, y: rawDy / rawRemaining, z: rawDz / rawRemaining }
  const stepVec = computeCurvilinearStepVector(fish.yaw, fish.pitch, chordDir, delta, travel, rawRemaining, isFinalWaypoint)
  const headingNext = { x: fish.position.x + stepVec.x, y: fish.position.y + stepVec.y, z: fish.position.z + stepVec.z }
  const chordNext = { x: fish.position.x + chordDir.x * travel, y: fish.position.y + chordDir.y * travel, z: fish.position.z + chordDir.z * travel }
  const headingSafety = movementSafety(fish, habitat, headingNext, effectiveClearance)
  const chordSafety = movementSafety(fish, habitat, chordNext, effectiveClearance)
  if (habitat.meshNavigation !== undefined && fish.waypoint + 1 < fish.route.length
    && turnWaypointReady && rawRemaining <= .025 && headingSafety === 'clear'
    && movementSafety(fish, habitat, rawTarget, effectiveClearance) === 'clear') {
    // A close metric waypoint may be acknowledged after a verified forward
    // proposal clears, without snapping the fish sideways onto the node.
    completeRouteWaypoint(fish)
    return
  }
  if (headingSafety === 'clear') fish.position = headingNext
  else if (chordSafety === 'clear') {
    // When grazing a boundary or rock generally facing along the safe chord, glide
    // smoothly along the earliest capsule-clear blended tangent instead of freezing
    // dead in place; keep the in-place pivot when facing away from the chord (e.g.
    // 180° boundary reversals) so fish never crab-slide backward.
    const cosPitch = Math.cos(fish.pitch)
    const forwardDotChord = Math.sin(fish.yaw) * cosPitch * chordDir.x
      + (-Math.sin(fish.pitch)) * chordDir.y
      + Math.cos(fish.yaw) * cosPitch * chordDir.z
    let slid = false
    if (habitat.meshNavigation !== undefined && forwardDotChord > 0.35) {
      const slideTravel = travel * (0.62 + 0.28 * forwardDotChord)
      for (const blend of [0.5, 0.78, 1.0]) {
        const bx = stepVec.x * (1 - blend) + chordDir.x * travel * blend
        const by = stepVec.y * (1 - blend) + chordDir.y * travel * blend
        const bz = stepVec.z * (1 - blend) + chordDir.z * travel * blend
        const bLen = Math.hypot(bx, by, bz)
        if (bLen <= 1e-9) continue
        const scale = slideTravel / bLen
        const slideNext = {
          x: fish.position.x + bx * scale,
          y: fish.position.y + by * scale,
          z: fish.position.z + bz * scale,
        }
        if (movementSafety(fish, habitat, slideNext, effectiveClearance) === 'clear') {
          fish.position = slideNext
          slid = true
          break
        }
      }
    }
    // Keep the route, decay speed smoothly, and gently bias yaw toward the safe chord
    // within the remaining turn and angular-acceleration budget so recovery never snaps.
    fish.speed *= Math.exp(-dt * (slid ? 1.5 : 5))
    fish.lookaheadBlend = Math.max(0, (fish.lookaheadBlend ?? 0) - dt * 12)
    // When a waypoint sits nearly straight above/below the fish, atan2(chordDir.x, chordDir.z)
    // is numerical noise that can pin the nose against the tank wall; steer toward open interior.
    const chordHoriz = Math.hypot(chordDir.x, chordDir.z)
    const chordYaw = chordHoriz > 0.15
      ? Math.atan2(chordDir.x, chordDir.z)
      : habitat.meshNavigation === undefined && Math.hypot(fish.position.x, fish.position.z) > 0.25
        ? Math.atan2(-fish.position.x, -fish.position.z)
        : fish.yaw
    const recoveryDelta = Math.atan2(Math.sin(chordYaw - fish.yaw), Math.cos(chordYaw - fish.yaw))
    const remainingBudget = Math.max(0, Math.min(maxTurn * (slid ? 0.45 : 0.35), maxTurn - Math.abs(turn) - Math.abs(schoolTurn)))
    const maxVelTotal = prevYawVel + yawMaxAccel * dt
    const minVelTotal = prevYawVel - yawMaxAccel * dt
    const currentVel = turn / Math.max(dt, 1e-6)
    const targetRecoveryVel = clamp(recoveryDelta * (largeCruiser ? 5.0 : 8.0), -remainingBudget / Math.max(dt, 1e-6), remainingBudget / Math.max(dt, 1e-6))
    const boundedTotalVel = clamp(currentVel + targetRecoveryVel, minVelTotal, maxVelTotal)
    const recoveryTurn = clamp((boundedTotalVel - currentVel) * dt, -remainingBudget, remainingBudget)
    fish.yaw += recoveryTurn
    fish.yawVelocityRadPerSec = (turn + recoveryTurn) / Math.max(dt, 1e-6)
  } else {
    const failure = headingSafety === 'unavailable' || chordSafety === 'unavailable' ? 'unavailable' : 'blocked'
    fish.route = []; fish.speed = habitat.meshNavigation !== undefined ? Math.min(fish.speed * Math.exp(-dt * 14), 0.04) : 0; fish.targetWait = failure === 'blocked' ? .2 : .7
    fish.yawVelocityRadPerSec = (fish.yawVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
    fish.pitchVelocityRadPerSec = (fish.pitchVelocityRadPerSec ?? 0) * Math.exp(-dt * 6.0)
    fish.lookaheadBlend = 0
    if (fish.navigationAnchor) {
      fish.behavior = reportNavigationOutcome(fish.behavior, fish.routeGeneration, fish.navigationAnchor, failure)
      fish.navigationAnchor = undefined
    }
  }
}
