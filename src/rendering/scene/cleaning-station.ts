import {
  CLEANING_STATION_CLEANER_SPECIES_ID,
  CLEANING_STATION_CLIENT_SPECIES_IDS,
  isCleaningStationClientSpecies,
  type BehaviorState,
} from '../../lib/fish-behavior'
import {
  isWithinDepthAwareWaterBounds,
  type AxisAlignedBox,
  type HabitatAnchorLocation,
  type Vec3,
} from '../../simulation/habitat-navigation'
import { INVERTEBRATE_MAX_SAND_Z } from './aragonite-sand'
import { fishBodyRadiusM, fishRenderLength } from './fish-scale'
import { computeMaxBiomechanicalYawRate, getRigArchetypeForSpecies } from './fish-turning'
import { maxMetricPitchRadForSpecies, stepDampedAngularAxis } from './motion'
import { MESH_NAVIGATION_COLLISION_RADIUS_M } from './reef-mesh-navigation'

export const CLEANING_STATION_ANCHOR_PREFIX = 'cleaning-station:'

export const CLEANING_STATION_TIMING = Object.freeze({
  INITIAL_COOLDOWN_S: 7.5,
  FAST_INITIAL_COOLDOWN_S: 1.0,
  BETWEEN_VISITS_COOLDOWN_MIN_S: 14.0,
  BETWEEN_VISITS_COOLDOWN_MAX_S: 26.0,
  JOLT_STATION_COOLDOWN_MIN_S: 22.0,
  JOLT_STATION_COOLDOWN_MAX_S: 34.0,
  FAST_BETWEEN_VISITS_COOLDOWN_S: 3.2,
  FAST_JOLT_STATION_COOLDOWN_S: 4.5,
  CLIENT_COOLDOWN_MIN_S: 24.0,
  CLIENT_COOLDOWN_MAX_S: 40.0,
  JOLT_CLIENT_COOLDOWN_MIN_S: 32.0,
  JOLT_CLIENT_COOLDOWN_MAX_S: 48.0,
  FAST_CLIENT_COOLDOWN_S: 4.5,
  VISIT_CHANCE: 0.72,
  MAX_APPROACH_SECONDS: 14.0,
  MAX_APPROACH_REPLANS: 2,
  CALM_CLEANING_DURATION_MIN_S: 4.5,
  CALM_CLEANING_DURATION_MAX_S: 8.5,
  FAST_CALM_CLEANING_DURATION_MIN_S: 7.5,
  FAST_CALM_CLEANING_DURATION_MAX_S: 9.5,
  EARLY_CLEANING_DURATION_MIN_S: 1.8,
  EARLY_CLEANING_DURATION_MAX_S: 3.8,
  JOLT_CLEANING_DURATION_MIN_S: 2.2,
  JOLT_CLEANING_DURATION_MAX_S: 5.0,
  CALM_DEPART_DURATION_S: 1.0,
  EARLY_DEPART_DURATION_S: 0.85,
  JOLT_DEPART_DURATION_S: 0.75,
  JOLT_FLICK_DURATION_S: 0.18,
  ARRIVE_RADIUS_M: 0.16,
  WAYPOINT_PASS_RADIUS_M: 0.24,
  PREEMPT_COOLDOWN_S: 6.0,
  FAST_PREEMPT_COOLDOWN_S: 2.5,
})

const STATION_VERTICAL_BOUND_MARGIN_M = 0.12
const STATION_LATERAL_BOUND_MARGIN_M = 0.20
const STATION_DEPTH_BOUND_MARGIN_M = 0.14
const STATION_CLEARANCE_PROBE_RADIUS_M = 0.08
const MAX_STATION_SELECT_DISTANCE_M = 6.5

export type CleaningStationPhase = 'approach' | 'cleaning' | 'departing'
export type CleaningEndingReason = 'calm-complete' | 'early-departure' | 'client-jolt'
export type CleaningPreemptReason =
  | 'activation'
  | 'startle'
  | 'feeding'
  | 'predation'
  | 'pause'
  | 'focus'
  | 'removed'
  | 'blocked'
  | 'rebuild'

export type CleaningSessionEndEvent = Readonly<{
  shrimpId: string
  clientId: string
  clientSpeciesId: string
  kind: 'natural' | 'preempted'
  reason: CleaningEndingReason | CleaningPreemptReason
}>

export type CleaningStationActor = Readonly<{
  id: string
  speciesId: string
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  yawVelocityRadPerSec: number
  pitchVelocityRadPerSec: number
  cruiseSpeed: number
  turnDegreesPerSecond: number
  /** True when the actor cannot participate (paused, focused, feeding, predation). */
  stopped: boolean
  /** True when the actor is currently startled (e.g. link click or threat cue). */
  startled: boolean
  /** Optional flag distinguishing visual-only schoolmates from primary service fish. */
  schoolmate?: boolean
}>

export type CleaningStationPoseOverride = Readonly<{
  role: 'client' | 'cleaner'
  phase: CleaningStationPhase
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  yawVelocityRadPerSec: number
  pitchVelocityRadPerSec: number
  /** Effort multiplier driving clip playback rate (elevated for shrimp rocking, calm for hovering client). */
  effortMultiplier: number
  /** Optional body-flex state override for the client fish. */
  flexState?: BehaviorState
  /** True during the brief startled jolt burst on a client-jolt ending (drives tail escape gait). */
  joltActive?: boolean
  /** Subtle upward inspection pitch tilt (rad, negative = head up) for perched cleaner shrimp. */
  shrimpInspectionPitchRad?: number
}>

export type CleaningStationCallbacks = Readonly<{
  /** Returns true when `actorId` can safely move from its current position to `end`. */
  canSwim?: (actorId: string, end: Vec3) => boolean
  /** Returns true when a world point clears solid rock/coral geometry at `radiusM`. */
  isPointClear?: (position: Vec3, radiusM: number) => boolean
  /** Returns true when a 3D segment clears solid rock/coral geometry at `radiusM`. */
  isSegmentClear?: (start: Vec3, end: Vec3, radiusM: number) => boolean
  /** Optional obstacle-safe 3D route planner from `actorId`'s current position to `target`. */
  findRoute?: (actorId: string, target: Vec3) => readonly Vec3[] | undefined
  /** Evaluates the aragonite sand floor Y at `(x, z)` so the station sits directly above the perched shrimp. */
  sandHeightAt?: (x: number, z: number) => number
  /** Optional perspective lateral half-width clamp at world Z. */
  maxAbsXAtDepth?: (z: number) => number
  /** Optional callback fired whenever a cleaning session ends naturally or is preempted. */
  onSessionEnd?: (event: CleaningSessionEndEvent) => void
}>

export type CleaningStationRecord = Readonly<{
  shrimpId: string
  anchor: HabitatAnchorLocation
  shrimpPerchPosition: Vec3
  occupiedByClientId?: string
  phase?: CleaningStationPhase
}>

export type CleaningStationSessionSnapshot = Readonly<{
  shrimpId: string
  clientId: string
  clientSpeciesId: string
  phase: CleaningStationPhase
  phaseElapsedSeconds: number
  plannedCleaningSeconds: number
  plannedEnding: CleaningEndingReason
  stationPosition: Vec3
  hoverPosition: Vec3
}>

export type CleaningStationSnapshot = Readonly<{
  stations: readonly CleaningStationRecord[]
  activeSessions: readonly CleaningStationSessionSnapshot[]
  lastEnding?: CleaningSessionEndEvent
  totalCompletedVisits: number
  totalPreemptedVisits: number
}>

export type CleaningStationStepResult = Readonly<{
  overrides: ReadonlyMap<string, CleaningStationPoseOverride>
  stations: readonly CleaningStationRecord[]
  releasedActorIds: readonly string[]
  endedSessions: readonly CleaningSessionEndEvent[]
}>

export type CleaningStationControllerOptions = Readonly<{
  /** Deterministic PRNG seed. */
  seed?: number
  /** Fast verification cadence (`?cleanerDemo=1`) for reliable live observation. */
  fastCadence?: boolean
  /** Optional forced natural ending for deterministic unit tests. */
  forcedEnding?: CleaningEndingReason
}>

export type CleaningStationController = Readonly<{
  step(
    dtSeconds: number,
    actors: readonly CleaningStationActor[],
    bounds: AxisAlignedBox,
    callbacks?: CleaningStationCallbacks,
  ): CleaningStationStepResult
  reconcileServices(validIds: ReadonlySet<string>, callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>): readonly string[]
  preemptActor(actorId: string, reason: CleaningPreemptReason, callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>): readonly string[]
  preemptAll(reason: CleaningPreemptReason, callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>): readonly string[]
  requestImmediateVisit(preferredClientId?: string): void
  isParticipating(actorId: string): boolean
  getActiveStations(): readonly CleaningStationRecord[]
  getSnapshot(): CleaningStationSnapshot
  reset(): void
}>

type ActiveSession = {
  shrimpId: string
  clientId: string
  clientSpeciesId: string
  phase: CleaningStationPhase
  phaseElapsedSeconds: number
  totalApproachSeconds: number
  plannedCleaningSeconds: number
  plannedEnding: CleaningEndingReason
  stationPosition: Vec3
  hoverPosition: Vec3
  hoverYaw: number
  solicitationPitchRad: number
  solicitationBankRad: number
  route: readonly Vec3[]
  waypoint: number
  replanCount: number
  departYaw: number
  departPitch: number
  joltSign: -1 | 1
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function wrapAngle(angle: number): number {
  let a = angle
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

function advanceAlongHeading(pos: Vec3, yaw: number, pitch: number, dist: number): Vec3 {
  const cosPitch = Math.cos(pitch)
  return {
    x: pos.x + Math.sin(yaw) * cosPitch * dist,
    y: pos.y - Math.sin(pitch) * dist,
    z: pos.z + Math.cos(yaw) * cosPitch * dist,
  }
}

function createPrng(initialSeed = 0x2f6e2b1) {
  let state = (initialSeed >>> 0) || 1
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function isFiniteVec3(p: Vec3): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)
}

function isCleanerShrimpSpecies(speciesId: string): boolean {
  return speciesId === CLEANING_STATION_CLEANER_SPECIES_ID
}

function clientHoverOffsetY(speciesId: string): number {
  switch (speciesId) {
    case 'lyretail-anthias':
      return -0.02
    case 'blue-tang':
      return 0.04
    case 'yellow-tang':
    case 'copperband-butterflyfish':
      return 0.03
    default:
      return 0.02
  }
}

function clientSolicitationPitchRad(speciesId: string): number {
  // Negative X rotation tilts the snout UP in Three.js YXZ right-handed coordinates.
  switch (speciesId) {
    case 'copperband-butterflyfish':
      return -0.25
    case 'lyretail-anthias':
      return -0.24
    case 'yellow-tang':
      return -0.22
    case 'blue-tang':
      return -0.20
    default:
      return -0.21
  }
}

function isPointInsideSafeWater(
  point: Vec3,
  bounds: AxisAlignedBox,
  clearanceY: number,
  clearanceLateral: number,
  maxAbsXAtDepth?: (z: number) => number,
): boolean {
  if (!isFiniteVec3(point)) return false
  if (
    point.y < bounds.min.y + clearanceY ||
    point.y > bounds.max.y - clearanceY ||
    point.z < bounds.min.z + STATION_DEPTH_BOUND_MARGIN_M ||
    point.z > bounds.max.z - STATION_DEPTH_BOUND_MARGIN_M
  ) {
    return false
  }
  return isWithinDepthAwareWaterBounds(
    point,
    bounds,
    Math.min(clearanceY, STATION_DEPTH_BOUND_MARGIN_M),
    maxAbsXAtDepth,
    clearanceLateral,
  )
}

/**
 * Resolves a collision-checked `cleaningStation` anchor directly in front of / slightly
 * above a perched `scarlet-skunk-cleaner-shrimp`. Verifies water bounds, lateral frustum
 * bounds, rock/coral clearance, and an unobstructed approach corridor; returns `undefined`
 * (fail-closed) when every candidate offset around the shrimp is obstructed (`AQ-174` AC #1).
 */
export function resolveCleaningStationAnchor(input: {
  shrimp: Pick<CleaningStationActor, 'id' | 'speciesId' | 'position' | 'yaw'>
  bounds: AxisAlignedBox
  callbacks?: Pick<CleaningStationCallbacks, 'isPointClear' | 'isSegmentClear' | 'sandHeightAt' | 'maxAbsXAtDepth'>
}): { anchor: HabitatAnchorLocation; shrimpPerchPosition: Vec3 } | undefined {
  const { shrimp, bounds, callbacks } = input
  if (!isCleanerShrimpSpecies(shrimp.speciesId) || !isFiniteVec3(shrimp.position)) return undefined

  const minSafeY = bounds.min.y + STATION_VERTICAL_BOUND_MARGIN_M
  const maxSafeY = bounds.max.y - 0.18
  if (!(minSafeY <= maxSafeY)) return undefined

  const clampedShrimpZ = Math.min(shrimp.position.z, INVERTEBRATE_MAX_SAND_Z)
  const perchY = callbacks?.sandHeightAt
    ? callbacks.sandHeightAt(shrimp.position.x, clampedShrimpZ)
    : shrimp.position.y
  const shrimpPerchPosition: Vec3 = {
    x: shrimp.position.x,
    y: Number.isFinite(perchY) ? perchY : shrimp.position.y,
    z: clampedShrimpZ,
  }

  // Place the station zone just above the shrimp's outstretched white antennae while
  // staying strictly within navigable swimming water bounds.
  const baseY = clamp(Math.max(minSafeY, shrimpPerchPosition.y + 0.30), minSafeY, maxSafeY)
  const yaw = Number.isFinite(shrimp.yaw) ? shrimp.yaw : 0
  const fwdX = Math.sin(yaw)
  const fwdZ = Math.cos(yaw)
  const rightX = Math.cos(yaw)
  const rightZ = -Math.sin(yaw)

  const candidates: readonly [dx: number, dy: number, dz: number][] = [
    [fwdX * 0.24, 0.0, fwdZ * 0.24],
    [0, 0.0, 0.26],
    [fwdX * 0.18 + rightX * 0.18, 0.04, fwdZ * 0.18 + rightZ * 0.18],
    [fwdX * 0.18 - rightX * 0.18, 0.04, fwdZ * 0.18 - rightZ * 0.18],
    [0.24, 0.04, 0.20],
    [-0.24, 0.04, 0.20],
    [0, 0.10, 0.08],
    [0, 0.08, -0.18],
    [0, 0.16, 0.30],
    [0, 0.16, -0.12],
    [0.32, 0.12, 0.12],
    [-0.32, 0.12, 0.12],
    [0, 0.24, 0.14],
    [0, 0.16, -0.26],
    [0.24, 0.18, -0.24],
    [-0.24, 0.18, -0.24],
  ]

  const pointClear = callbacks?.isPointClear
  const segmentClear = callbacks?.isSegmentClear

  for (const [dx, dy, dz] of candidates) {
    const candidate: Vec3 = {
      x: shrimpPerchPosition.x + dx,
      y: clamp(baseY + dy, minSafeY, maxSafeY),
      z: shrimpPerchPosition.z + dz,
    }
    if (
      !isPointInsideSafeWater(
        candidate,
        bounds,
        STATION_VERTICAL_BOUND_MARGIN_M,
        STATION_LATERAL_BOUND_MARGIN_M,
        callbacks?.maxAbsXAtDepth,
      )
    ) {
      continue
    }
    if (pointClear && !pointClear(candidate, STATION_CLEARANCE_PROBE_RADIUS_M)) {
      continue
    }

    // Require at least one clear approach entry above/front of the station so a client
    // fish can enter and exit smoothly without clipping rock overhangs or coral crowns.
    const approachEntries: readonly Vec3[] = [
      {
        x: candidate.x,
        y: Math.min(maxSafeY, candidate.y + 0.26),
        z: Math.min(bounds.max.z - STATION_DEPTH_BOUND_MARGIN_M, candidate.z + 0.24),
      },
      {
        x: candidate.x,
        y: Math.min(maxSafeY, candidate.y + 0.30),
        z: candidate.z,
      },
    ]
    const hasClearEntry = approachEntries.some(entry => {
      if (
        !isPointInsideSafeWater(
          entry,
          bounds,
          STATION_VERTICAL_BOUND_MARGIN_M,
          STATION_LATERAL_BOUND_MARGIN_M,
          callbacks?.maxAbsXAtDepth,
        )
      ) {
        return false
      }
      if (pointClear && !pointClear(entry, MESH_NAVIGATION_COLLISION_RADIUS_M + 0.02)) {
        return false
      }
      if (segmentClear && !segmentClear(entry, candidate, MESH_NAVIGATION_COLLISION_RADIUS_M)) {
        return false
      }
      return true
    })
    if (!hasClearEntry) continue

    return {
      shrimpPerchPosition,
      anchor: {
        id: `${CLEANING_STATION_ANCHOR_PREFIX}${shrimp.id}`,
        anchor: 'cleaningStation',
        position: candidate,
        softHomeRadius: 0.18,
        compatibleSpecies: CLEANING_STATION_CLIENT_SPECIES_IDS,
      },
    }
  }

  return undefined
}

/**
 * Synchronizes dynamically registered `cleaningStation` anchors into a mutable
 * `HabitatAnchorLocation[]` array without disturbing static reef/coral/burrow anchors.
 */
export function syncCleaningStationAnchors(
  targetAnchors: HabitatAnchorLocation[],
  stations: readonly CleaningStationRecord[],
): void {
  for (let i = targetAnchors.length - 1; i >= 0; i--) {
    const entry = targetAnchors[i]!
    if (entry.anchor === 'cleaningStation' && entry.id.startsWith(CLEANING_STATION_ANCHOR_PREFIX)) {
      targetAnchors.splice(i, 1)
    }
  }
  for (const station of stations) {
    targetAnchors.push(station.anchor)
  }
}

/**
 * Resolves whether `?cleanerDemo=1` (or `true`) is enabled in a URL query string.
 */
export function isCleanerDemoEnabled(search?: string): boolean {
  if (!search) return false
  const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('cleanerDemo')
  if (!raw) return false
  const normalized = raw.trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes'
}

export function createCleaningStationController(
  options: CleaningStationControllerOptions = {},
): CleaningStationController {
  const rand = createPrng(options.seed ?? 0x2f6e2b1)
  const fastCadence = Boolean(options.fastCadence)
  const forcedEnding = options.forcedEnding

  const activeSessions = new Map<string, ActiveSession>()
  const stationCooldowns = new Map<string, number>()
  const clientCooldowns = new Map<string, number>()
  let latestStations: CleaningStationRecord[] = []
  let pendingImmediateVisit: { requested: boolean; preferredClientId?: string } = { requested: false }
  let lastEnding: CleaningSessionEndEvent | undefined
  let totalCompletedVisits = 0
  let totalPreemptedVisits = 0

  function randRange(min: number, max: number): number {
    return min + (max - min) * rand()
  }

  function pickEnding(): CleaningEndingReason {
    if (forcedEnding) return forcedEnding
    if (fastCadence) {
      const u = rand()
      return u < 0.72 ? 'calm-complete' : u < 0.86 ? 'early-departure' : 'client-jolt'
    }
    const u = rand()
    if (u < 0.60) return 'calm-complete'
    if (u < 0.82) return 'early-departure'
    return 'client-jolt'
  }

  function sampleCleaningDuration(ending: CleaningEndingReason): number {
    if (ending === 'early-departure') {
      return randRange(
        CLEANING_STATION_TIMING.EARLY_CLEANING_DURATION_MIN_S,
        CLEANING_STATION_TIMING.EARLY_CLEANING_DURATION_MAX_S,
      )
    }
    if (ending === 'client-jolt') {
      return randRange(
        CLEANING_STATION_TIMING.JOLT_CLEANING_DURATION_MIN_S,
        CLEANING_STATION_TIMING.JOLT_CLEANING_DURATION_MAX_S,
      )
    }
    return fastCadence
      ? randRange(
          CLEANING_STATION_TIMING.FAST_CALM_CLEANING_DURATION_MIN_S,
          CLEANING_STATION_TIMING.FAST_CALM_CLEANING_DURATION_MAX_S,
        )
      : randRange(
          CLEANING_STATION_TIMING.CALM_CLEANING_DURATION_MIN_S,
          CLEANING_STATION_TIMING.CALM_CLEANING_DURATION_MAX_S,
        )
  }

  function departDurationFor(ending: CleaningEndingReason): number {
    if (ending === 'client-jolt') return CLEANING_STATION_TIMING.JOLT_DEPART_DURATION_S
    if (ending === 'early-departure') return CLEANING_STATION_TIMING.EARLY_DEPART_DURATION_S
    return CLEANING_STATION_TIMING.CALM_DEPART_DURATION_S
  }

  function isClientBusy(clientId: string): boolean {
    for (const session of activeSessions.values()) {
      if (session.clientId === clientId) return true
    }
    return false
  }

  function releaseSession(
    shrimpId: string,
    kind: 'natural' | 'preempted',
    reason: CleaningEndingReason | CleaningPreemptReason,
    releasedActorIds: string[],
    endedSessions: CleaningSessionEndEvent[],
    callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>,
  ): void {
    const session = activeSessions.get(shrimpId)
    if (!session) return
    activeSessions.delete(shrimpId)
    releasedActorIds.push(session.shrimpId, session.clientId)

    const isJolt = kind === 'natural' && reason === 'client-jolt'
    if (kind === 'natural') {
      totalCompletedVisits++
      const stationCooldown = fastCadence
        ? (isJolt ? CLEANING_STATION_TIMING.FAST_JOLT_STATION_COOLDOWN_S : CLEANING_STATION_TIMING.FAST_BETWEEN_VISITS_COOLDOWN_S)
        : isJolt
          ? randRange(CLEANING_STATION_TIMING.JOLT_STATION_COOLDOWN_MIN_S, CLEANING_STATION_TIMING.JOLT_STATION_COOLDOWN_MAX_S)
          : randRange(CLEANING_STATION_TIMING.BETWEEN_VISITS_COOLDOWN_MIN_S, CLEANING_STATION_TIMING.BETWEEN_VISITS_COOLDOWN_MAX_S)
      const clientCooldown = fastCadence
        ? CLEANING_STATION_TIMING.FAST_CLIENT_COOLDOWN_S
        : isJolt
          ? randRange(CLEANING_STATION_TIMING.JOLT_CLIENT_COOLDOWN_MIN_S, CLEANING_STATION_TIMING.JOLT_CLIENT_COOLDOWN_MAX_S)
          : randRange(CLEANING_STATION_TIMING.CLIENT_COOLDOWN_MIN_S, CLEANING_STATION_TIMING.CLIENT_COOLDOWN_MAX_S)
      stationCooldowns.set(session.shrimpId, stationCooldown)
      clientCooldowns.set(session.clientId, clientCooldown)
    } else {
      totalPreemptedVisits++
      const preemptCooldown = fastCadence
        ? CLEANING_STATION_TIMING.FAST_PREEMPT_COOLDOWN_S
        : CLEANING_STATION_TIMING.PREEMPT_COOLDOWN_S
      stationCooldowns.set(session.shrimpId, preemptCooldown)
      clientCooldowns.set(session.clientId, preemptCooldown)
    }

    const event: CleaningSessionEndEvent = Object.freeze({
      shrimpId: session.shrimpId,
      clientId: session.clientId,
      clientSpeciesId: session.clientSpeciesId,
      kind,
      reason,
    })
    lastEnding = event
    endedSessions.push(event)
    callbacks?.onSessionEnd?.(event)
  }

  function resolveHoverPositionForClient(
    stationPos: Vec3,
    speciesId: string,
    bounds: AxisAlignedBox,
    callbacks?: CleaningStationCallbacks,
  ): Vec3 {
    const minY = bounds.min.y + 0.08
    const maxY = bounds.max.y - 0.16
    const desired: Vec3 = {
      x: stationPos.x,
      y: clamp(stationPos.y + clientHoverOffsetY(speciesId), minY, maxY),
      z: stationPos.z,
    }
    const inWater = isPointInsideSafeWater(
      desired,
      bounds,
      0.08,
      STATION_LATERAL_BOUND_MARGIN_M,
      callbacks?.maxAbsXAtDepth,
    )
    if (inWater && (!callbacks?.isPointClear || callbacks.isPointClear(desired, STATION_CLEARANCE_PROBE_RADIUS_M))) {
      return desired
    }
    return { ...stationPos }
  }

  function chooseDepartureHeading(
    client: CleaningStationActor,
    ending: CleaningEndingReason,
    joltSign: -1 | 1,
    bounds: AxisAlignedBox,
    callbacks?: CleaningStationCallbacks,
  ): { yaw: number; pitch: number } {
    const basePitch = ending === 'client-jolt' ? -0.26 : -0.18
    const baseYaw = ending === 'client-jolt' ? wrapAngle(client.yaw + joltSign * 0.42) : client.yaw
    const towardCenterYaw = Math.atan2(-client.position.x, -client.position.z + 0.5)
    const candidates: readonly { yaw: number; pitch: number }[] = [
      { yaw: baseYaw, pitch: basePitch },
      { yaw: wrapAngle(baseYaw + 0.48), pitch: basePitch },
      { yaw: wrapAngle(baseYaw - 0.48), pitch: basePitch },
      { yaw: towardCenterYaw, pitch: -0.22 },
      { yaw: wrapAngle(baseYaw + Math.PI * 0.5), pitch: -0.24 },
      { yaw: wrapAngle(baseYaw - Math.PI * 0.5), pitch: -0.24 },
      { yaw: wrapAngle(baseYaw + Math.PI), pitch: -0.24 },
    ]
    for (const candidate of candidates) {
      const probe = advanceAlongHeading(client.position, candidate.yaw, candidate.pitch, 0.42)
      const inWater = isPointInsideSafeWater(probe, bounds, 0.08, 0.16, callbacks?.maxAbsXAtDepth)
      if (inWater && (!callbacks?.canSwim || callbacks.canSwim(client.id, probe))) {
        return candidate
      }
    }
    return { yaw: towardCenterYaw, pitch: -0.20 }
  }

  function tryStartSession(
    station: CleaningStationRecord,
    shrimp: CleaningStationActor,
    actors: readonly CleaningStationActor[],
    bounds: AxisAlignedBox,
    callbacks: CleaningStationCallbacks | undefined,
    preferredClientId?: string,
  ): ActiveSession | undefined {
    // Strictly 1 client per cleaning station at a time.
    if (activeSessions.has(station.shrimpId)) return undefined

    const eligibleClients = actors.filter(actor => {
      if (actor.id === shrimp.id) return false
      if (!isCleaningStationClientSpecies(actor.speciesId)) return false
      if (actor.stopped || actor.startled) return false
      if (isClientBusy(actor.id)) return false
      if (preferredClientId && actor.id !== preferredClientId) return false
      if (!preferredClientId && (clientCooldowns.get(actor.id) ?? 0) > 0) return false
      const dist = distance3(actor.position, station.anchor.position)
      if (!preferredClientId && dist > MAX_STATION_SELECT_DISTANCE_M) return false
      return true
    })

    if (eligibleClients.length === 0) return undefined

    // Rank nearby compatible clients, gently favoring primary service fish over
    // schoolmates at comparable range so labeled reef fish visit visibly.
    eligibleClients.sort((a, b) => {
      const distA = distance3(a.position, station.anchor.position) + (a.schoolmate ? 0.65 : 0)
      const distB = distance3(b.position, station.anchor.position) + (b.schoolmate ? 0.65 : 0)
      return distA - distB || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    })

    for (const client of eligibleClients) {
      const hoverPosition = resolveHoverPositionForClient(
        station.anchor.position,
        client.speciesId,
        bounds,
        callbacks,
      )
      let route: readonly Vec3[]
      const alreadyNear = distance3(client.position, hoverPosition) <= CLEANING_STATION_TIMING.ARRIVE_RADIUS_M
      if (alreadyNear) {
        route = [{ ...client.position }, hoverPosition]
      } else if (callbacks?.findRoute) {
        const planned = callbacks.findRoute(client.id, hoverPosition)
        if (!planned || planned.length < 2) continue
        route = planned
      } else {
        if (callbacks?.canSwim && !callbacks.canSwim(client.id, hoverPosition)) continue
        route = [{ ...client.position }, hoverPosition]
      }

      const ending = pickEnding()
      const plannedCleaningSeconds = sampleCleaningDuration(ending)
      const toStationDx = hoverPosition.x - client.position.x
      const arrivalSide = Math.abs(toStationDx) > 0.12
        ? Math.sign(toStationDx)
        : Math.sin(client.yaw) >= 0
          ? 1
          : -1
      // Present a natural broadside-3/4 profile facing slightly forward toward the viewer.
      const hoverYaw = arrivalSide >= 0 ? Math.PI * 0.42 : -Math.PI * 0.42
      const joltSign: -1 | 1 = rand() < 0.5 ? -1 : 1
      const session: ActiveSession = {
        shrimpId: shrimp.id,
        clientId: client.id,
        clientSpeciesId: client.speciesId,
        phase: alreadyNear ? 'cleaning' : 'approach',
        phaseElapsedSeconds: 0,
        totalApproachSeconds: 0,
        plannedCleaningSeconds,
        plannedEnding: ending,
        stationPosition: { ...station.anchor.position },
        hoverPosition,
        hoverYaw,
        solicitationPitchRad: clientSolicitationPitchRad(client.speciesId),
        solicitationBankRad: arrivalSide >= 0 ? 0.08 : -0.08,
        route,
        waypoint: 1,
        replanCount: 0,
        departYaw: hoverYaw,
        departPitch: -0.18,
        joltSign,
      }
      activeSessions.set(shrimp.id, session)
      return session
    }

    return undefined
  }

  function stepShrimpOverride(
    shrimp: CleaningStationActor,
    client: CleaningStationActor,
    session: ActiveSession,
    dt: number,
  ): CleaningStationPoseOverride {
    const dx = client.position.x - shrimp.position.x
    const dz = client.position.z - shrimp.position.z
    const horiz = Math.hypot(dx, dz)
    const baseFacingYaw = horiz > 1e-4 ? Math.atan2(dx, dz) : shrimp.yaw

    const swayYaw = session.phase === 'cleaning'
      ? 0.16 * Math.sin(session.phaseElapsedSeconds * 8.2)
      : session.phase === 'approach'
        ? 0.08 * Math.sin(session.phaseElapsedSeconds * 5.4)
        : 0
    const desiredYaw = wrapAngle(baseFacingYaw + swayYaw)
    const yawErr = wrapAngle(desiredYaw - shrimp.yaw)
    const maxTurnRate = Math.max(1.4, (shrimp.turnDegreesPerSecond * Math.PI) / 180 * 1.65)
    const yawStep = stepDampedAngularAxis({
      errorRad: yawErr,
      currentVelocityRadPerSec: shrimp.yawVelocityRadPerSec,
      maxRateRadPerSec: maxTurnRate,
      maxAccelRadPerSec2: 9.0,
      proportionalGain: 6.5,
      dt,
    })
    const nextYaw = wrapAngle(shrimp.yaw + yawStep.stepRad)

    const effortMultiplier = session.phase === 'cleaning'
      ? 2.15
      : session.phase === 'approach'
        ? 1.48
        : 1.15
    const shrimpInspectionPitchRad = session.phase === 'cleaning'
      ? -0.11 + 0.025 * Math.sin(session.phaseElapsedSeconds * 6.5)
      : session.phase === 'approach'
        ? -0.05
        : -0.05 * clamp(1 - session.phaseElapsedSeconds / Math.max(0.1, departDurationFor(session.plannedEnding)), 0, 1)

    return {
      role: 'cleaner',
      phase: session.phase,
      position: { ...shrimp.position },
      yaw: nextYaw,
      pitch: 0,
      bank: 0,
      speed: 0,
      yawVelocityRadPerSec: yawStep.velocityRadPerSec,
      pitchVelocityRadPerSec: 0,
      effortMultiplier,
      shrimpInspectionPitchRad,
    }
  }

  function stepClientApproach(
    client: CleaningStationActor,
    session: ActiveSession,
    dt: number,
    bounds: AxisAlignedBox,
    callbacks?: CleaningStationCallbacks,
  ): CleaningStationPoseOverride | 'arrived' | 'blocked' {
    session.totalApproachSeconds += dt
    if (session.totalApproachSeconds > CLEANING_STATION_TIMING.MAX_APPROACH_SECONDS) {
      return 'blocked'
    }

    const distToHover = distance3(client.position, session.hoverPosition)
    if (distToHover <= CLEANING_STATION_TIMING.ARRIVE_RADIUS_M) {
      return 'arrived'
    }

    // Advance past intermediate waypoints once close enough and clear toward the next point.
    while (session.waypoint < session.route.length - 1) {
      const wp = session.route[session.waypoint]!
      const nextWp = session.route[session.waypoint + 1]!
      const distWp = distance3(client.position, wp)
      if (
        distWp <= 0.08 ||
        (distWp <= CLEANING_STATION_TIMING.WAYPOINT_PASS_RADIUS_M &&
          (!callbacks?.canSwim || callbacks.canSwim(client.id, nextWp)))
      ) {
        session.waypoint++
      } else {
        break
      }
    }

    const target = session.route[session.waypoint] ?? session.hoverPosition
    const dx = target.x - client.position.x
    const dy = target.y - client.position.y
    const dz = target.z - client.position.z
    const dist = Math.hypot(dx, dy, dz)
    if (dist <= 1e-4) {
      return distToHover <= CLEANING_STATION_TIMING.ARRIVE_RADIUS_M ? 'arrived' : 'blocked'
    }

    const horizDist = Math.hypot(dx, dz)
    const desiredYaw = horizDist > 1e-4 ? Math.atan2(dx, dz) : client.yaw
    const yawErr = wrapAngle(desiredYaw - client.yaw)

    const baseTurnRateRad = (client.turnDegreesPerSecond * Math.PI) / 180
    const minTurnRadius = Math.max(0.12, fishBodyRadiusM(client.speciesId) * 3.8)
    const maxYawRate = computeMaxBiomechanicalYawRate(
      Math.max(client.speed, client.cruiseSpeed * 0.45),
      baseTurnRateRad * 1.15,
      minTurnRadius,
      0,
      yawErr,
    )
    const archetype = getRigArchetypeForSpecies(client.speciesId)
    const largeCruiser = archetype === 'labriform_rigid_disc' || archetype === 'labriform_cruiser'
    const yawStep = stepDampedAngularAxis({
      errorRad: yawErr,
      currentVelocityRadPerSec: client.yawVelocityRadPerSec,
      maxRateRadPerSec: maxYawRate,
      maxAccelRadPerSec2: largeCruiser ? 7.5 : 11.5,
      proportionalGain: largeCruiser ? 5.2 : 7.5,
      dt,
    })
    const nextYaw = wrapAngle(client.yaw + yawStep.stepRad)

    const pitchLimit = Math.max(0.42, maxMetricPitchRadForSpecies(client.speciesId, horizDist, dy))
    const desiredPitch = clamp(-Math.atan2(dy, Math.max(horizDist, 0.05)), -pitchLimit, pitchLimit)
    const pitchStep = stepDampedAngularAxis({
      errorRad: desiredPitch - client.pitch,
      currentVelocityRadPerSec: client.pitchVelocityRadPerSec,
      maxRateRadPerSec: 1.35,
      maxAccelRadPerSec2: largeCruiser ? 3.8 : 5.5,
      proportionalGain: 3.8,
      dt,
    })
    const nextPitch = clamp(client.pitch + pitchStep.stepRad, -pitchLimit, pitchLimit)

    const alignment = Math.max(0.28, 0.5 + 0.5 * Math.cos(yawErr))
    const finalEase = distToHover < 0.55 ? 0.24 + 0.76 * (distToHover / 0.55) : 1.0
    const targetSpeed = Math.max(0.06, client.cruiseSpeed * 0.88) * alignment * finalEase
    const nextSpeed = client.speed + (targetSpeed - client.speed) * (1 - Math.exp(-dt * 4.5))

    const stepDist = Math.min(dist, nextSpeed * dt)
    const headingCandidate = advanceAlongHeading(client.position, nextYaw, nextPitch, stepDist)
    const chordCandidate: Vec3 = {
      x: client.position.x + (dx / dist) * stepDist,
      y: client.position.y + (dy / dist) * stepDist,
      z: client.position.z + (dz / dist) * stepDist,
    }

    const canUse = (pt: Vec3) =>
      isPointInsideSafeWater(pt, bounds, 0.08, 0.14, callbacks?.maxAbsXAtDepth) &&
      (!callbacks?.canSwim || callbacks.canSwim(client.id, pt))

    let chosenPos: Vec3 | undefined
    if (canUse(headingCandidate)) {
      chosenPos = headingCandidate
    } else if (canUse(chordCandidate)) {
      chosenPos = chordCandidate
    } else {
      const approachDetours: readonly Vec3[] = [
        advanceAlongHeading(client.position, wrapAngle(nextYaw + 0.55), 0, stepDist * 0.85),
        advanceAlongHeading(client.position, wrapAngle(nextYaw - 0.55), 0, stepDist * 0.85),
        advanceAlongHeading(client.position, wrapAngle(nextYaw - Math.PI * 0.5), 0, stepDist * 0.85),
        advanceAlongHeading(client.position, wrapAngle(nextYaw + Math.PI * 0.5), 0, stepDist * 0.85),
        { x: client.position.x, y: client.position.y, z: client.position.z + stepDist },
        { x: client.position.x, y: client.position.y, z: client.position.z - stepDist },
        { x: client.position.x, y: client.position.y + stepDist, z: client.position.z },
      ]
      for (const alt of approachDetours) {
        if (canUse(alt)) {
          chosenPos = alt
          break
        }
      }
    }
    if (!chosenPos) {
      if (callbacks?.findRoute && session.replanCount < CLEANING_STATION_TIMING.MAX_APPROACH_REPLANS) {
        session.replanCount++
        const replanned = callbacks.findRoute(client.id, session.hoverPosition)
        if (replanned && replanned.length >= 2) {
          session.route = replanned
          session.waypoint = 1
          return {
            role: 'client',
            phase: 'approach',
            position: { ...client.position },
            yaw: nextYaw,
            pitch: nextPitch,
            bank: client.bank * Math.exp(-dt * 5.0),
            speed: client.speed * Math.exp(-dt * 6.0),
            yawVelocityRadPerSec: yawStep.velocityRadPerSec,
            pitchVelocityRadPerSec: pitchStep.velocityRadPerSec,
            effortMultiplier: 0.85,
            flexState: 'swim',
          }
        }
        return 'blocked'
      }
      return 'blocked'
    }

    const targetBank = clamp(-yawStep.velocityRadPerSec * 0.11, -0.15, 0.15)
    const nextBank = client.bank + (targetBank - client.bank) * Math.min(1, dt * 5.5)

    return {
      role: 'client',
      phase: 'approach',
      position: chosenPos,
      yaw: nextYaw,
      pitch: nextPitch,
      bank: nextBank,
      speed: nextSpeed,
      yawVelocityRadPerSec: yawStep.velocityRadPerSec,
      pitchVelocityRadPerSec: pitchStep.velocityRadPerSec,
      effortMultiplier: clamp(0.75 + 0.25 * finalEase, 0.7, 1.05),
      flexState: 'swim',
    }
  }

  function stepClientCleaning(
    client: CleaningStationActor,
    session: ActiveSession,
    dt: number,
    bounds: AxisAlignedBox,
    callbacks?: CleaningStationCallbacks,
  ): CleaningStationPoseOverride {
    const t = session.phaseElapsedSeconds
    const bobY = 0.014 * Math.sin(t * Math.PI * 2 * 0.30)
    const driftX = 0.012 * Math.sin(t * Math.PI * 2 * 0.17)
    const driftZ = 0.008 * Math.cos(t * Math.PI * 2 * 0.19)

    const targetPos: Vec3 = {
      x: session.hoverPosition.x + driftX,
      y: clamp(session.hoverPosition.y + bobY, bounds.min.y + 0.08, bounds.max.y - 0.16),
      z: session.hoverPosition.z + driftZ,
    }
    const dx = targetPos.x - client.position.x
    const dy = targetPos.y - client.position.y
    const dz = targetPos.z - client.position.z
    const dist = Math.hypot(dx, dy, dz)
    const maxStep = Math.max(0.004, client.cruiseSpeed * 0.35 * dt)
    const step = Math.min(dist, maxStep)
    const proposedPos: Vec3 = dist > 1e-6
      ? {
          x: client.position.x + (dx / dist) * step,
          y: client.position.y + (dy / dist) * step,
          z: client.position.z + (dz / dist) * step,
        }
      : { ...client.position }

    const canMove =
      isPointInsideSafeWater(proposedPos, bounds, 0.08, 0.14, callbacks?.maxAbsXAtDepth) &&
      (!callbacks?.canSwim || callbacks.canSwim(client.id, proposedPos))
    const nextPos = canMove ? proposedPos : { ...client.position }

    const desiredYaw = wrapAngle(session.hoverYaw + 0.05 * Math.sin(t * Math.PI * 2 * 0.15))
    const yawErr = wrapAngle(desiredYaw - client.yaw)
    const yawStep = stepDampedAngularAxis({
      errorRad: yawErr,
      currentVelocityRadPerSec: client.yawVelocityRadPerSec,
      maxRateRadPerSec: 1.15,
      maxAccelRadPerSec2: 4.0,
      proportionalGain: 3.4,
      dt,
    })
    const nextYaw = wrapAngle(client.yaw + yawStep.stepRad)

    // Subtle head-up solicitation tilt (negative X pitch) with gentle breathing.
    const desiredPitch = session.solicitationPitchRad + 0.025 * Math.sin(t * Math.PI * 2 * 0.28)
    const pitchStep = stepDampedAngularAxis({
      errorRad: desiredPitch - client.pitch,
      currentVelocityRadPerSec: client.pitchVelocityRadPerSec,
      maxRateRadPerSec: 0.72,
      maxAccelRadPerSec2: 2.2,
      proportionalGain: 2.6,
      dt,
    })
    const nextPitch = clamp(client.pitch + pitchStep.stepRad, -0.34, 0.24)

    // Gentle flank roll presenting the gills/side cleanly toward the cleaner shrimp.
    const desiredBank = session.solicitationBankRad + 0.02 * Math.sin(t * Math.PI * 2 * 0.22)
    const nextBank = client.bank + (desiredBank - client.bank) * Math.min(1, dt * 2.8)

    // Calm slow hovering speed so pectoral fins beat gently instead of thrashing.
    const hoverTargetSpeed = Math.min(0.045, client.cruiseSpeed * 0.14)
    const nextSpeed = Math.min(
      0.14,
      client.speed + (hoverTargetSpeed - client.speed) * (1 - Math.exp(-dt * 9.5)),
    )

    return {
      role: 'client',
      phase: 'cleaning',
      position: nextPos,
      yaw: nextYaw,
      pitch: nextPitch,
      bank: nextBank,
      speed: nextSpeed,
      yawVelocityRadPerSec: yawStep.velocityRadPerSec,
      pitchVelocityRadPerSec: pitchStep.velocityRadPerSec,
      effortMultiplier: 0.66,
      flexState: 'idle',
    }
  }

  function stepClientDeparting(
    client: CleaningStationActor,
    session: ActiveSession,
    dt: number,
    bounds: AxisAlignedBox,
    callbacks?: CleaningStationCallbacks,
  ): CleaningStationPoseOverride | 'blocked' {
    const isJolt = session.plannedEnding === 'client-jolt'
    const inJoltFlick = isJolt && session.phaseElapsedSeconds <= CLEANING_STATION_TIMING.JOLT_FLICK_DURATION_S
    const joltActive = isJolt && session.phaseElapsedSeconds <= 0.55

    const desiredYaw = inJoltFlick
      ? wrapAngle(session.departYaw + session.joltSign * 0.18)
      : session.departYaw
    const yawErr = wrapAngle(desiredYaw - client.yaw)
    const baseTurnRateRad = (client.turnDegreesPerSecond * Math.PI) / 180
    const yawStep = stepDampedAngularAxis({
      errorRad: yawErr,
      currentVelocityRadPerSec: client.yawVelocityRadPerSec,
      maxRateRadPerSec: isJolt ? baseTurnRateRad * 2.1 : baseTurnRateRad * 1.15,
      maxAccelRadPerSec2: isJolt ? 20.0 : 8.5,
      proportionalGain: isJolt ? 10.5 : 5.5,
      dt,
    })
    const nextYaw = wrapAngle(client.yaw + yawStep.stepRad)

    const pitchLimit = Math.max(0.42, maxMetricPitchRadForSpecies(client.speciesId))
    const desiredPitch = clamp(session.departPitch, -pitchLimit, pitchLimit)
    const pitchStep = stepDampedAngularAxis({
      errorRad: desiredPitch - client.pitch,
      currentVelocityRadPerSec: client.pitchVelocityRadPerSec,
      maxRateRadPerSec: isJolt ? 1.8 : 1.0,
      maxAccelRadPerSec2: isJolt ? 7.5 : 3.4,
      proportionalGain: isJolt ? 6.0 : 3.2,
      dt,
    })
    const nextPitch = clamp(client.pitch + pitchStep.stepRad, -pitchLimit, pitchLimit)

    const targetSpeed = isJolt
      ? client.cruiseSpeed * (inJoltFlick ? 1.85 : 1.45)
      : session.plannedEnding === 'early-departure'
        ? client.cruiseSpeed * 0.88
        : client.cruiseSpeed * 0.78
    const nextSpeed = client.speed + (targetSpeed - client.speed) * (1 - Math.exp(-dt * (isJolt ? 9.0 : 4.2)))

    const canUse = (pt: Vec3) =>
      isPointInsideSafeWater(pt, bounds, 0.08, 0.14, callbacks?.maxAbsXAtDepth) &&
      (!callbacks?.canSwim || callbacks.canSwim(client.id, pt))

    const primaryPos = advanceAlongHeading(client.position, nextYaw, nextPitch, nextSpeed * dt)
    let chosenPos: Vec3 | undefined
    let chosenYaw = nextYaw
    let chosenPitch = nextPitch
    let chosenSpeed = nextSpeed

    if (canUse(primaryPos)) {
      chosenPos = primaryPos
    } else {
      const detours: readonly { yaw: number; pitch: number; speedScale: number }[] = [
        { yaw: nextYaw, pitch: clamp(nextPitch - 0.20, -pitchLimit, pitchLimit), speedScale: 0.72 },
        { yaw: wrapAngle(nextYaw + 0.5), pitch: nextPitch, speedScale: 0.7 },
        { yaw: wrapAngle(nextYaw - 0.5), pitch: nextPitch, speedScale: 0.7 },
        { yaw: nextYaw, pitch: nextPitch, speedScale: 0.35 },
      ]
      for (const detour of detours) {
        const altSpeed = nextSpeed * detour.speedScale
        const altPos = advanceAlongHeading(client.position, detour.yaw, detour.pitch, altSpeed * dt)
        if (canUse(altPos)) {
          chosenPos = altPos
          chosenYaw = detour.yaw
          chosenPitch = detour.pitch
          chosenSpeed = altSpeed
          break
        }
      }
    }

    if (!chosenPos) return 'blocked'

    const targetBank = clamp(-yawStep.velocityRadPerSec * 0.12, -0.18, 0.18)
    const nextBank = client.bank + (targetBank - client.bank) * Math.min(1, dt * 6.0)

    return {
      role: 'client',
      phase: 'departing',
      position: chosenPos,
      yaw: chosenYaw,
      pitch: chosenPitch,
      bank: nextBank,
      speed: chosenSpeed,
      yawVelocityRadPerSec: yawStep.velocityRadPerSec,
      pitchVelocityRadPerSec: pitchStep.velocityRadPerSec,
      effortMultiplier: isJolt ? 1.65 : 1.0,
      flexState: isJolt ? 'burst' : 'swim',
      joltActive,
    }
  }

  return Object.freeze({
    step(
      dtSeconds: number,
      actors: readonly CleaningStationActor[],
      bounds: AxisAlignedBox,
      callbacks?: CleaningStationCallbacks,
    ): CleaningStationStepResult {
      const overrides = new Map<string, CleaningStationPoseOverride>()
      const releasedActorIds: string[] = []
      const endedSessions: CleaningSessionEndEvent[] = []

      const byId = new Map(actors.map(actor => [actor.id, actor]))

      // 1. Prune sessions whose shrimp or client disappeared, was stopped/focused, or startled.
      for (const [shrimpId, session] of [...activeSessions.entries()]) {
        const shrimp = byId.get(shrimpId)
        const client = byId.get(session.clientId)
        if (!shrimp || !client || !isCleanerShrimpSpecies(shrimp.speciesId) || !isCleaningStationClientSpecies(client.speciesId)) {
          releaseSession(shrimpId, 'preempted', 'removed', releasedActorIds, endedSessions, callbacks)
          continue
        }
        if (shrimp.startled || client.startled) {
          releaseSession(shrimpId, 'preempted', 'startle', releasedActorIds, endedSessions, callbacks)
          continue
        }
        if (shrimp.stopped || client.stopped) {
          releaseSession(shrimpId, 'preempted', 'focus', releasedActorIds, endedSessions, callbacks)
          continue
        }
      }

      // 2. Register/refresh collision-checked cleaningStation anchors for every stocked cleaner shrimp.
      const stations: CleaningStationRecord[] = []
      const stationByShrimpId = new Map<string, CleaningStationRecord>()
      const stockedShrimpIds = new Set<string>()

      for (const actor of actors) {
        if (!isCleanerShrimpSpecies(actor.speciesId)) continue
        stockedShrimpIds.add(actor.id)
        if (!stationCooldowns.has(actor.id)) {
          stationCooldowns.set(
            actor.id,
            fastCadence
              ? CLEANING_STATION_TIMING.FAST_INITIAL_COOLDOWN_S
              : CLEANING_STATION_TIMING.INITIAL_COOLDOWN_S,
          )
        }
        if (actor.stopped || actor.startled) continue
        const resolved = resolveCleaningStationAnchor({ shrimp: actor, bounds, callbacks })
        if (!resolved) {
          // If the station's space became obstructed, release any active session cleanly.
          if (activeSessions.has(actor.id)) {
            releaseSession(actor.id, 'preempted', 'blocked', releasedActorIds, endedSessions, callbacks)
          }
          continue
        }
        const active = activeSessions.get(actor.id)
        const record: CleaningStationRecord = Object.freeze({
          shrimpId: actor.id,
          anchor: resolved.anchor,
          shrimpPerchPosition: resolved.shrimpPerchPosition,
          occupiedByClientId: active?.clientId,
          phase: active?.phase,
        })
        stations.push(record)
        stationByShrimpId.set(actor.id, record)
      }

      // Prune cooldown maps for removed animals.
      for (const id of [...stationCooldowns.keys()]) {
        if (!stockedShrimpIds.has(id)) stationCooldowns.delete(id)
      }
      for (const id of [...clientCooldowns.keys()]) {
        if (!byId.has(id)) clientCooldowns.delete(id)
      }

      if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
        latestStations = stations
        return { overrides, stations, releasedActorIds, endedSessions }
      }

      // 3. Tick cooldowns.
      for (const [id, remaining] of [...stationCooldowns.entries()]) {
        if (!activeSessions.has(id)) {
          stationCooldowns.set(id, Math.max(0, remaining - dtSeconds))
        }
      }
      for (const [id, remaining] of [...clientCooldowns.entries()]) {
        if (remaining <= dtSeconds) clientCooldowns.delete(id)
        else clientCooldowns.set(id, remaining - dtSeconds)
      }

      // 4. Advance active cleaning sessions.
      for (const [shrimpId, session] of [...activeSessions.entries()]) {
        const shrimp = byId.get(shrimpId)
        const client = byId.get(session.clientId)
        const station = stationByShrimpId.get(shrimpId)
        if (!shrimp || !client || !station) {
          releaseSession(shrimpId, 'preempted', 'removed', releasedActorIds, endedSessions, callbacks)
          continue
        }

        // Verify the active hover position still clears solid rock/coral geometry.
        if (
          session.phase !== 'departing' &&
          callbacks?.isPointClear &&
          !callbacks.isPointClear(session.hoverPosition, MESH_NAVIGATION_COLLISION_RADIUS_M)
        ) {
          releaseSession(shrimpId, 'preempted', 'blocked', releasedActorIds, endedSessions, callbacks)
          continue
        }

        session.phaseElapsedSeconds += dtSeconds

        if (session.phase === 'approach') {
          const approachResult = stepClientApproach(client, session, dtSeconds, bounds, callbacks)
          if (approachResult === 'blocked') {
            releaseSession(shrimpId, 'preempted', 'blocked', releasedActorIds, endedSessions, callbacks)
            continue
          }
          if (approachResult === 'arrived') {
            session.phase = 'cleaning'
            session.phaseElapsedSeconds = 0
            const cleanOverride = stepClientCleaning(client, session, dtSeconds, bounds, callbacks)
            overrides.set(client.id, cleanOverride)
          } else {
            overrides.set(client.id, approachResult)
          }
          overrides.set(shrimp.id, stepShrimpOverride(shrimp, client, session, dtSeconds))
          continue
        }

        if (session.phase === 'cleaning') {
          if (session.phaseElapsedSeconds >= session.plannedCleaningSeconds) {
            session.phase = 'departing'
            session.phaseElapsedSeconds = 0
            const departure = chooseDepartureHeading(client, session.plannedEnding, session.joltSign, bounds, callbacks)
            session.departYaw = departure.yaw
            session.departPitch = departure.pitch
            const departResult = stepClientDeparting(client, session, dtSeconds, bounds, callbacks)
            if (departResult === 'blocked') {
              releaseSession(shrimpId, 'natural', session.plannedEnding, releasedActorIds, endedSessions, callbacks)
              continue
            }
            overrides.set(client.id, departResult)
            overrides.set(shrimp.id, stepShrimpOverride(shrimp, client, session, dtSeconds))
            continue
          }
          overrides.set(client.id, stepClientCleaning(client, session, dtSeconds, bounds, callbacks))
          overrides.set(shrimp.id, stepShrimpOverride(shrimp, client, session, dtSeconds))
          continue
        }

        // Phase: 'departing'
        const departDuration = departDurationFor(session.plannedEnding)
        if (session.phaseElapsedSeconds >= departDuration) {
          releaseSession(shrimpId, 'natural', session.plannedEnding, releasedActorIds, endedSessions, callbacks)
          continue
        }
        const departResult = stepClientDeparting(client, session, dtSeconds, bounds, callbacks)
        if (departResult === 'blocked') {
          releaseSession(shrimpId, 'natural', session.plannedEnding, releasedActorIds, endedSessions, callbacks)
          continue
        }
        overrides.set(client.id, departResult)
        overrides.set(shrimp.id, stepShrimpOverride(shrimp, client, session, dtSeconds))
      }

      // 5. Try to initiate new visits on unoccupied, cooled-down stations.
      for (const station of stations) {
        if (activeSessions.has(station.shrimpId)) continue
        const shrimp = byId.get(station.shrimpId)
        if (!shrimp || shrimp.stopped || shrimp.startled) continue

        const immediate = pendingImmediateVisit.requested
        const cooldown = stationCooldowns.get(station.shrimpId) ?? 0
        if (!immediate && cooldown > 1e-9) continue

        if (!immediate && !fastCadence && !(rand() < CLEANING_STATION_TIMING.VISIT_CHANCE)) {
          stationCooldowns.set(
            station.shrimpId,
            randRange(
              CLEANING_STATION_TIMING.BETWEEN_VISITS_COOLDOWN_MIN_S * 0.65,
              CLEANING_STATION_TIMING.BETWEEN_VISITS_COOLDOWN_MAX_S * 0.75,
            ),
          )
          continue
        }

        const started = tryStartSession(
          station,
          shrimp,
          actors,
          bounds,
          callbacks,
          immediate ? pendingImmediateVisit.preferredClientId : undefined,
        )
        if (started) {
          if (immediate) pendingImmediateVisit = { requested: false }
          const client = byId.get(started.clientId)!
          overrides.set(shrimp.id, stepShrimpOverride(shrimp, client, started, dtSeconds))
          if (started.phase === 'cleaning') {
            overrides.set(client.id, stepClientCleaning(client, started, dtSeconds, bounds, callbacks))
          } else {
            const firstStep = stepClientApproach(client, started, dtSeconds, bounds, callbacks)
            if (firstStep !== 'arrived' && firstStep !== 'blocked') {
              overrides.set(client.id, firstStep)
            }
          }
        } else if (!immediate) {
          // Retry after a short wait if no compatible client was in range or clear.
          stationCooldowns.set(station.shrimpId, fastCadence ? 1.0 : 4.0)
        }
      }
      if (pendingImmediateVisit.requested && stations.length > 0) {
        // Clear pending manual trigger even if requested client wasn't compatible/available
        // so it doesn't silently latch forever.
        pendingImmediateVisit = { requested: false }
      }

      // Refresh occupancy metadata on returned station records.
      const updatedStations = stations.map(station => {
        const active = activeSessions.get(station.shrimpId)
        if (active?.clientId === station.occupiedByClientId && active?.phase === station.phase) {
          return station
        }
        return Object.freeze({
          ...station,
          occupiedByClientId: active?.clientId,
          phase: active?.phase,
        })
      })
      latestStations = updatedStations

      return {
        overrides,
        stations: updatedStations,
        releasedActorIds,
        endedSessions,
      }
    },

    reconcileServices(
      validIds: ReadonlySet<string>,
      callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>,
    ): readonly string[] {
      const released: string[] = []
      const ended: CleaningSessionEndEvent[] = []
      for (const [shrimpId, session] of [...activeSessions.entries()]) {
        // Schoolmates carry `<leadServiceId>::schoolmate-<n>` IDs.
        const clientLeadId = session.clientId.includes('::schoolmate-')
          ? session.clientId.slice(0, session.clientId.indexOf('::schoolmate-'))
          : session.clientId
        if (!validIds.has(shrimpId) || !validIds.has(clientLeadId)) {
          releaseSession(shrimpId, 'preempted', 'removed', released, ended, callbacks)
        }
      }
      latestStations = latestStations.filter(station => validIds.has(station.shrimpId))
      for (const id of [...stationCooldowns.keys()]) {
        if (!validIds.has(id)) stationCooldowns.delete(id)
      }
      for (const id of [...clientCooldowns.keys()]) {
        const leadId = id.includes('::schoolmate-') ? id.slice(0, id.indexOf('::schoolmate-')) : id
        if (!validIds.has(leadId)) clientCooldowns.delete(id)
      }
      return released
    },

    preemptActor(
      actorId: string,
      reason: CleaningPreemptReason,
      callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>,
    ): readonly string[] {
      const released: string[] = []
      const ended: CleaningSessionEndEvent[] = []
      for (const [shrimpId, session] of [...activeSessions.entries()]) {
        if (shrimpId === actorId || session.clientId === actorId) {
          releaseSession(shrimpId, 'preempted', reason, released, ended, callbacks)
        }
      }
      return released
    },

    preemptAll(
      reason: CleaningPreemptReason,
      callbacks?: Pick<CleaningStationCallbacks, 'onSessionEnd'>,
    ): readonly string[] {
      const released: string[] = []
      const ended: CleaningSessionEndEvent[] = []
      pendingImmediateVisit = { requested: false }
      for (const shrimpId of [...activeSessions.keys()]) {
        releaseSession(shrimpId, 'preempted', reason, released, ended, callbacks)
      }
      return released
    },

    requestImmediateVisit(preferredClientId?: string): void {
      pendingImmediateVisit = { requested: true, preferredClientId }
      for (const shrimpId of stationCooldowns.keys()) {
        stationCooldowns.set(shrimpId, 0)
      }
      if (preferredClientId) {
        clientCooldowns.delete(preferredClientId)
      } else {
        clientCooldowns.clear()
      }
    },

    isParticipating(actorId: string): boolean {
      if (activeSessions.has(actorId)) return true
      for (const session of activeSessions.values()) {
        if (session.clientId === actorId) return true
      }
      return false
    },

    getActiveStations(): readonly CleaningStationRecord[] {
      return latestStations
    },

    getSnapshot(): CleaningStationSnapshot {
      return Object.freeze({
        stations: latestStations,
        activeSessions: [...activeSessions.values()].map(session => Object.freeze({
          shrimpId: session.shrimpId,
          clientId: session.clientId,
          clientSpeciesId: session.clientSpeciesId,
          phase: session.phase,
          phaseElapsedSeconds: session.phaseElapsedSeconds,
          plannedCleaningSeconds: session.plannedCleaningSeconds,
          plannedEnding: session.plannedEnding,
          stationPosition: { ...session.stationPosition },
          hoverPosition: { ...session.hoverPosition },
        })),
        lastEnding,
        totalCompletedVisits,
        totalPreemptedVisits,
      })
    },

    reset(): void {
      activeSessions.clear()
      stationCooldowns.clear()
      clientCooldowns.clear()
      latestStations = []
      pendingImmediateVisit = { requested: false }
    },
  })
}

export { fishRenderLength }
