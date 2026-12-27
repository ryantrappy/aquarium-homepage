import { getSpeciesBehaviorProfile, type BehaviorState, type HabitatAnchor } from '../../lib/fish-behavior'
import type { StagePoint } from '../../lib/viewport-orientation'
import type { AxisAlignedBox, HabitatAnchorLocation, MaxAbsXAtDepth, Vec3 } from '../../simulation/habitat-navigation'
import { evaluateTieredVerticalDepthRange } from './fish-spawn'
import { isSpeciesCompatibleWithAnchor } from './habitat-anchor-interactions'

/**
 * Inquisitive mid-water reef species that gently orient or drift closer to a
 * calm resting pointer over open mid-tank water (AQ-175 AC #1).
 */
export const CURIOUS_SPECIES_IDS = [
  'yellow-tang',
  'blue-tang',
  'desjardins-sailfin-tang',
  'ocellaris-clownfish',
  'flagtail-grouper',
  'copperband-butterflyfish',
  'flame-angelfish',
] as const

export type CuriousSpeciesId = typeof CURIOUS_SPECIES_IDS[number]

const CURIOUS_SPECIES_SET: ReadonlySet<string> = new Set(CURIOUS_SPECIES_IDS)

/**
 * Shy reef dwellers that briefly dart toward cover / away from an intentional
 * glass double-tap within a localized world radius (AQ-175 AC #2).
 */
export const SHY_GLASS_TAP_SPECIES_IDS = [
  'firefish',
  'yellow-watchman-goby',
  'royal-gramma',
  'tailspot-blenny',
  'mandarin-dragonet',
  'banggai-cardinalfish',
] as const

export type ShyGlassTapSpeciesId = typeof SHY_GLASS_TAP_SPECIES_IDS[number]

const SHY_GLASS_TAP_SPECIES_SET: ReadonlySet<string> = new Set(SHY_GLASS_TAP_SPECIES_IDS)

/** Upper water feeding tap strip (`<= 0.20`) takes strict priority over glass taps. */
export const UPPER_FEEDING_ZONE_MAX_Y_FRACTION = 0.20

/** Open mid-tank water band for calm pointer curiosity. */
export const CURIOUS_OPEN_WATER_MIN_Y_FRACTION = 0.16
export const CURIOUS_OPEN_WATER_MAX_Y_FRACTION = 0.90
export const CURIOUS_OPEN_WATER_EDGE_X_FRACTION = 0.03

/** Open mid/lower glass band for intentional glass double-taps. */
export const GLASS_TAP_MIN_Y_FRACTION = 0.22
export const GLASS_TAP_MAX_Y_FRACTION = 0.96

/** Double-tap timing, spatial tolerance, drag exclusion, and cooldown. */
export const GLASS_TAP_MAX_INTERVAL_MS = 420
export const GLASS_TAP_MAX_DISTANCE_PX = 44
export const GLASS_TAP_COOLDOWN_MS = 550
export const GLASS_TAP_MAX_DRAG_PX = 10

/** Calm pointer presence dwell/ramp/decay timing and awareness radius. */
export const POINTER_CALM_DWELL_SECONDS = 0.45
export const POINTER_CALM_RAMP_SECONDS = 0.90
export const POINTER_CALM_DECAY_SECONDS = 0.55
export const POINTER_CALM_MAX_SPEED_MPS = 1.40
export const POINTER_CURIOSITY_AWARENESS_RADIUS_M = 4.60
export const POINTER_CURIOSITY_STANDOFF_Z_M = 0.52
export const POINTER_CURIOSITY_HOLD_RADIUS_M = 0.34

/** Clownfish host-anemone deep-nesting gates. */
export const CLOWNFISH_DEEP_HOST_NEST_MULTIPLIER = 0.95
export const CLOWNFISH_IDLE_HOST_NEST_MULTIPLIER = 1.25
export const CLOWNFISH_MAX_HOST_EXCURSION_MULTIPLIER = 2.50

/** Localized glass-tap startle radius and duration bounds for shy species. */
export const GLASS_TAP_STARTLE_RADIUS_M = 3.20
export const GLASS_TAP_STARTLE_MIN_SECONDS = 0.65
export const GLASS_TAP_STARTLE_MAX_SECONDS = 1.35
export const SHY_COVER_ANCHOR_MAX_DISTANCE_M = 2.60

export type PointerCuriosityCue = Readonly<{
  position: Vec3
  strength: number
}>

export type CuriousFishGoal = Readonly<{
  target: Vec3
  lookTarget: Vec3
  weight: number
  atStandoff: boolean
}>

export type GlassTapCoverCandidate = Readonly<{
  target: Vec3
  anchor?: HabitatAnchor
}>

const SHY_COVER_ANCHOR_PRIORITY: Readonly<Record<ShyGlassTapSpeciesId, readonly HabitatAnchor[]>> = Object.freeze({
  firefish: ['sandBurrowEntrance'],
  'yellow-watchman-goby': ['sandBurrowEntrance'],
  'royal-gramma': ['rockCrevice', 'foragingPatch'],
  'tailspot-blenny': ['rockCrevice', 'rockPerch'],
  'mandarin-dragonet': ['rockCrevice', 'foragingPatch'],
  'banggai-cardinalfish': ['branchingCoralShelter', 'seagrassEdge', 'foragingPatch'],
})

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const dist3 = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

function hashId(id: string): number {
  let seed = 2166136261
  for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  return seed >>> 0
}

function safeLateralBounds(
  bounds: AxisAlignedBox,
  z: number,
  lateralClearance: number,
  maxAbsXAtDepth?: MaxAbsXAtDepth,
): readonly [number, number] | undefined {
  let maxAbsX = Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x))
  if (maxAbsXAtDepth) {
    try {
      maxAbsX = maxAbsXAtDepth(z)
    } catch {
      return undefined
    }
  }
  if (!Number.isFinite(maxAbsX) || maxAbsX < lateralClearance) return undefined
  const minX = Math.max(bounds.min.x + lateralClearance, -maxAbsX + lateralClearance)
  const maxX = Math.min(bounds.max.x - lateralClearance, maxAbsX - lateralClearance)
  return minX <= maxX ? [minX, maxX] : undefined
}

function clampToSpeciesDepthY(
  speciesId: string,
  y: number,
  bounds: AxisAlignedBox,
  clearance: number,
): number {
  const safeMinY = bounds.min.y + Math.max(0, clearance)
  const safeMaxY = bounds.max.y - Math.max(0, clearance)
  const band = evaluateTieredVerticalDepthRange(speciesId, bounds, clearance)?.worldYRange
  if (band) {
    const low = Math.max(safeMinY, band[0])
    const high = Math.min(safeMaxY, band[1])
    if (low <= high) return clamp(y, low, high)
  }
  return safeMinY <= safeMaxY ? clamp(y, safeMinY, safeMaxY) : (bounds.min.y + bounds.max.y) * 0.5
}

export function isCuriousSpecies(speciesId: string): speciesId is CuriousSpeciesId {
  return CURIOUS_SPECIES_SET.has(speciesId)
}

export function isShyGlassTapSpecies(speciesId: string): speciesId is ShyGlassTapSpeciesId {
  return SHY_GLASS_TAP_SPECIES_SET.has(speciesId)
}

export function nearestCompatibleHostAnemone(
  speciesId: string,
  position: Vec3,
  anchors: readonly HabitatAnchorLocation[],
): { location: HabitatAnchorLocation; distance: number; softHomeRadius: number } | undefined {
  if (speciesId !== 'ocellaris-clownfish') return undefined
  let best: HabitatAnchorLocation | undefined
  let bestDistance = Infinity
  for (const location of anchors) {
    if (location.anchor !== 'hostAnemone' || !isSpeciesCompatibleWithAnchor(speciesId, location)) continue
    const d = dist3(position, location.position)
    if (d < bestDistance) {
      best = location
      bestDistance = d
    }
  }
  if (!best) return undefined
  return {
    location: best,
    distance: bestDistance,
    softHomeRadius: clamp(best.softHomeRadius ?? 0.22, 0.08, 0.45),
  }
}

/**
 * Returns true when an ocellaris clownfish is deeply nested inside its host
 * anemone (retreating into tentacles, deep inside the tentacle pocket, or
 * idling right inside the host radius) so calm pointer presence never lures a
 * deeply nestled clownfish out of its refuge.
 */
export function isClownfishDeeplyNestedInHost(input: {
  speciesId: string
  position: Vec3
  state: BehaviorState
  anchors: readonly HabitatAnchorLocation[]
}): boolean {
  if (input.speciesId !== 'ocellaris-clownfish') return false
  if (input.state === 'retreat') return true
  const host = nearestCompatibleHostAnemone(input.speciesId, input.position, input.anchors)
  if (!host) return false
  const deepPocketRadius = Math.max(0.18, host.softHomeRadius * CLOWNFISH_DEEP_HOST_NEST_MULTIPLIER)
  if (host.distance <= deepPocketRadius) return true
  if (input.state === 'idle' && host.distance <= host.softHomeRadius * CLOWNFISH_IDLE_HOST_NEST_MULTIPLIER) {
    return true
  }
  return false
}

export function canFishRespondCuriously(input: {
  speciesId: string
  position: Vec3
  state: BehaviorState
  startleSeconds: number
  anchors: readonly HabitatAnchorLocation[]
}): boolean {
  if (!isCuriousSpecies(input.speciesId)) return false
  if (input.startleSeconds > 0) return false
  if (input.state === 'retreat' || input.state === 'burst') return false
  if (isClownfishDeeplyNestedInHost(input)) return false
  return true
}

/**
 * Computes a species-clamped, front-glass-standoff viewing goal for an
 * inquisitive mid-water fish noticing a calmly resting pointer.
 */
export function computeCuriousFishGoal(input: {
  id: string
  speciesId: string
  position: Vec3
  state: BehaviorState
  startleSeconds: number
  clearance: number
  lateralClearance: number
  bounds: AxisAlignedBox
  anchors: readonly HabitatAnchorLocation[]
  maxAbsXAtDepth?: MaxAbsXAtDepth
  cue: PointerCuriosityCue
}): CuriousFishGoal | undefined {
  const { id, speciesId, position, state, startleSeconds, clearance, lateralClearance, bounds, anchors, maxAbsXAtDepth, cue } = input
  if (!(cue.strength > 0.01) || !Number.isFinite(cue.strength)) return undefined
  if (![cue.position.x, cue.position.y, cue.position.z].every(Number.isFinite)) return undefined
  if (!canFishRespondCuriously({ speciesId, position, state, startleSeconds, anchors })) return undefined

  const distToPointer = dist3(position, cue.position)
  if (distToPointer > POINTER_CURIOSITY_AWARENESS_RADIUS_M) return undefined

  const seed = hashId(id)
  const unitX = ((seed & 0xff) / 255) * 2 - 1
  const unitY = (((seed >>> 8) & 0xff) / 255) * 2 - 1
  const unitZ = ((seed >>> 16) & 0xff) / 255

  const minZ = bounds.min.z + clearance
  const maxFrontZ = bounds.max.z - Math.max(clearance, 0.36)
  if (minZ > maxFrontZ) return undefined

  const personalStandoffZ = POINTER_CURIOSITY_STANDOFF_Z_M - 0.10 + unitZ * 0.28
  let targetZ = clamp(cue.position.z - personalStandoffZ, minZ, maxFrontZ)
  let targetY = clampToSpeciesDepthY(speciesId, cue.position.y + unitY * 0.16, bounds, clearance)
  const lateral = safeLateralBounds(bounds, targetZ, lateralClearance, maxAbsXAtDepth)
  if (!lateral) return undefined
  let targetX = clamp(cue.position.x + unitX * 0.40, lateral[0], lateral[1])

  // Keep host-associated clownfish loyal to their anemone while still letting
  // them peek curiously toward the glass when already venturing outside the nest.
  const host = nearestCompatibleHostAnemone(speciesId, position, anchors)
  if (host && host.distance <= 1.4) {
    const maxExcursion = Math.min(0.75, host.softHomeRadius * CLOWNFISH_MAX_HOST_EXCURSION_MULTIPLIER)
    const dx = targetX - host.location.position.x
    const dy = targetY - host.location.position.y
    const dz = targetZ - host.location.position.z
    const excursion = Math.hypot(dx, dy, dz)
    if (excursion > maxExcursion && excursion > 1e-6) {
      const scale = maxExcursion / excursion
      targetZ = clamp(host.location.position.z + dz * scale, minZ, maxFrontZ)
      targetY = clampToSpeciesDepthY(speciesId, host.location.position.y + dy * scale, bounds, clearance)
      const clampedLateral = safeLateralBounds(bounds, targetZ, lateralClearance, maxAbsXAtDepth)
      if (!clampedLateral) return undefined
      targetX = clamp(host.location.position.x + dx * scale, clampedLateral[0], clampedLateral[1])
    }
  }

  const target: Vec3 = { x: targetX, y: targetY, z: targetZ }
  const normalizedDist = clamp(
    (distToPointer - 0.85) / Math.max(0.1, POINTER_CURIOSITY_AWARENESS_RADIUS_M - 0.85),
    0,
    1,
  )
  const smoothProximity = 1 - normalizedDist * normalizedDist * (3 - 2 * normalizedDist)
  const weight = clamp(smoothProximity * cue.strength, 0, 1)
  if (weight <= 0.02) return undefined

  return {
    target,
    lookTarget: { ...cue.position },
    weight,
    atStandoff: dist3(position, target) <= POINTER_CURIOSITY_HOLD_RADIUS_M,
  }
}

export type PointerPresenceTracker = Readonly<{
  setTarget(position: Vec3 | null): void
  clear(): void
  step(dtSeconds: number, enabled: boolean): PointerCuriosityCue | undefined
  getCue(): PointerCuriosityCue | undefined
}>

/**
 * Tracks whether the viewer's pointer is resting calmly over open mid-tank
 * water. Rapid pointer sweeps reset dwell time so fish never twitch or chase
 * the cursor; calm presence ramps smoothly in and decays cleanly on leave.
 */
export function createPointerPresenceTracker(): PointerPresenceTracker {
  let hasTarget = false
  let target: Vec3 | undefined
  let calmSeconds = 0
  let strength = 0
  let pendingMoveM = 0

  function clear() {
    hasTarget = false
    target = undefined
    calmSeconds = 0
    strength = 0
    pendingMoveM = 0
  }

  function setTarget(position: Vec3 | null) {
    if (!position || ![position.x, position.y, position.z].every(Number.isFinite)) {
      hasTarget = false
      calmSeconds = 0
      pendingMoveM = 0
      return
    }
    if (target) {
      const moved = dist3(target, position)
      pendingMoveM += moved
      if (moved > 0.35) {
        calmSeconds = 0
      }
    }
    target = { ...position }
    hasTarget = true
  }

  function step(dtSeconds: number, enabled: boolean): PointerCuriosityCue | undefined {
    if (!enabled) {
      clear()
      return undefined
    }
    if (!(dtSeconds > 0) || !Number.isFinite(dtSeconds)) {
      return getCue()
    }
    if (!target) {
      pendingMoveM = 0
      strength = 0
      return undefined
    }
    if (!hasTarget) {
      pendingMoveM = 0
      strength = Math.max(0, strength - dtSeconds / POINTER_CALM_DECAY_SECONDS)
      if (strength <= 0.001) {
        target = undefined
        strength = 0
        return undefined
      }
      return { position: { ...target }, strength }
    }
    const speedMps = pendingMoveM / dtSeconds
    pendingMoveM = 0
    if (speedMps > POINTER_CALM_MAX_SPEED_MPS) {
      calmSeconds = Math.max(0, calmSeconds - dtSeconds * 2.5)
      strength = Math.max(0, strength - dtSeconds / POINTER_CALM_DECAY_SECONDS)
    } else {
      calmSeconds += dtSeconds
      if (calmSeconds >= POINTER_CALM_DWELL_SECONDS) {
        strength = Math.min(1, strength + dtSeconds / POINTER_CALM_RAMP_SECONDS)
      }
    }
    return getCue()
  }

  function getCue(): PointerCuriosityCue | undefined {
    if (!target || strength <= 0.01) return undefined
    return { position: { ...target }, strength }
  }

  return { setTarget, clear, step, getCue }
}

/** True when a local stage coordinate lies in open mid-tank water suitable for calm curiosity. */
export function isPointInCuriousWaterZone(point: Pick<StagePoint, 'localX' | 'localY' | 'stageWidth' | 'stageHeight'>): boolean {
  if (!(point.stageWidth > 0) || !(point.stageHeight > 0)) return false
  if (!Number.isFinite(point.localX) || !Number.isFinite(point.localY)) return false
  const xFrac = point.localX / point.stageWidth
  const yFrac = point.localY / point.stageHeight
  return xFrac >= CURIOUS_OPEN_WATER_EDGE_X_FRACTION
    && xFrac <= 1 - CURIOUS_OPEN_WATER_EDGE_X_FRACTION
    && yFrac >= CURIOUS_OPEN_WATER_MIN_Y_FRACTION
    && yFrac <= CURIOUS_OPEN_WATER_MAX_Y_FRACTION
}

/** True when a local stage coordinate lies in open mid/lower glass, strictly below the upper feeding strip. */
export function isPointInGlassTapZone(point: Pick<StagePoint, 'localX' | 'localY' | 'stageWidth' | 'stageHeight'>): boolean {
  if (!(point.stageWidth > 0) || !(point.stageHeight > 0)) return false
  if (!Number.isFinite(point.localX) || !Number.isFinite(point.localY)) return false
  const xFrac = point.localX / point.stageWidth
  const yFrac = point.localY / point.stageHeight
  return xFrac >= 0.02
    && xFrac <= 0.98
    && yFrac >= GLASS_TAP_MIN_Y_FRACTION
    && yFrac <= GLASS_TAP_MAX_Y_FRACTION
}

export type GlassTapGestureDetector = Readonly<{
  recordTap(input: {
    localX: number
    localY: number
    stageWidth: number
    stageHeight: number
    timeMs: number
    eligible: boolean
  }): boolean
  reset(): void
  clearAll(): void
}>

/**
 * Recognizes an intentional double-tap / knock on open mid/lower glass while
 * staying strictly distinct from single clicks, upper-water feeding, fish
 * clicks, HUD/powerhead taps, drags, and triple-click spam.
 */
export function createGlassTapGestureDetector(options: {
  maxIntervalMs?: number
  maxDistancePx?: number
  cooldownMs?: number
} = {}): GlassTapGestureDetector {
  const maxIntervalMs = options.maxIntervalMs ?? GLASS_TAP_MAX_INTERVAL_MS
  const maxDistancePx = options.maxDistancePx ?? GLASS_TAP_MAX_DISTANCE_PX
  const cooldownMs = options.cooldownMs ?? GLASS_TAP_COOLDOWN_MS

  let lastTap: { localX: number; localY: number; timeMs: number } | undefined
  let cooldownUntilMs = -Infinity

  return {
    recordTap(input) {
      if (!input.eligible || !Number.isFinite(input.timeMs)) {
        lastTap = undefined
        return false
      }
      if (!isPointInGlassTapZone(input)) {
        lastTap = undefined
        return false
      }
      if (input.timeMs < cooldownUntilMs) {
        lastTap = undefined
        return false
      }
      if (lastTap) {
        const dt = input.timeMs - lastTap.timeMs
        const dist = Math.hypot(input.localX - lastTap.localX, input.localY - lastTap.localY)
        if (dt >= 0 && dt <= maxIntervalMs && dist <= maxDistancePx) {
          lastTap = undefined
          cooldownUntilMs = input.timeMs + cooldownMs
          return true
        }
      }
      lastTap = { localX: input.localX, localY: input.localY, timeMs: input.timeMs }
      return false
    },
    reset() {
      lastTap = undefined
    },
    clearAll() {
      lastTap = undefined
      cooldownUntilMs = -Infinity
    },
  }
}

/**
 * Evaluates the brief localized startle duration (seconds) for a shy fish at
 * `distanceM` from a glass tap point. Returns 0 outside `radiusM`.
 */
export function evaluateGlassTapStartleDuration(
  distanceM: number,
  radiusM = GLASS_TAP_STARTLE_RADIUS_M,
): number {
  if (!Number.isFinite(distanceM) || !(radiusM > 0) || distanceM > radiusM) return 0
  const proximity = clamp(1 - distanceM / radiusM, 0, 1)
  return GLASS_TAP_STARTLE_MIN_SECONDS + (GLASS_TAP_STARTLE_MAX_SECONDS - GLASS_TAP_STARTLE_MIN_SECONDS) * proximity
}

/**
 * Ranks safe cover-dart destinations for a startled shy reef species:
 * 1. Nearby compatible refuge/cover anchors (burrow, crevice, coral shelter, perch)
 *    that sit inside the fish's depth band and water bounds.
 * 2. Fanned evasive destinations directed away from `tapPosition` and back
 *    from the front glass, strictly clamped to species depth band and bounds.
 */
export function rankShyCoverCandidates(input: {
  speciesId: string
  position: Vec3
  tapPosition: Vec3
  clearance: number
  lateralClearance: number
  bounds: AxisAlignedBox
  anchors: readonly HabitatAnchorLocation[]
  maxAbsXAtDepth?: MaxAbsXAtDepth
}): GlassTapCoverCandidate[] {
  const { speciesId, position, tapPosition, clearance, lateralClearance, bounds, anchors, maxAbsXAtDepth } = input
  if (!isShyGlassTapSpecies(speciesId)) return []
  const profile = getSpeciesBehaviorProfile(speciesId)
  if (!profile) return []

  const priorityOrder = SHY_COVER_ANCHOR_PRIORITY[speciesId]
  const depthBand = evaluateTieredVerticalDepthRange(speciesId, bounds, clearance)?.worldYRange
  const minZ = bounds.min.z + clearance
  const maxZ = bounds.max.z - clearance

  const rankedAnchors: Array<{ candidate: GlassTapCoverCandidate; score: number }> = []
  for (const location of anchors) {
    const priorityIdx = priorityOrder.indexOf(location.anchor)
    if (priorityIdx < 0 || !isSpeciesCompatibleWithAnchor(speciesId, location)) continue
    const distFromFish = dist3(position, location.position)
    if (distFromFish > SHY_COVER_ANCHOR_MAX_DISTANCE_M) continue
    if (depthBand && (location.position.y < depthBand[0] - 0.12 || location.position.y > depthBand[1] + 0.12)) {
      continue
    }
    const anchorZ = clamp(location.position.z, minZ, maxZ)
    const lateral = safeLateralBounds(bounds, anchorZ, lateralClearance, maxAbsXAtDepth)
    if (!lateral) continue
    const target: Vec3 = {
      x: clamp(location.position.x, lateral[0], lateral[1]),
      y: clampToSpeciesDepthY(speciesId, location.position.y, bounds, clearance),
      z: anchorZ,
    }
    const distFromTap = dist3(target, tapPosition)
    const fishDistFromTap = dist3(position, tapPosition)
    const movesAwayBonus = distFromTap >= fishDistFromTap - 0.15 ? -0.45 : 0.35
    // Prefer higher-priority refuge types, nearby cover, and shelter away from the tap.
    const score = priorityIdx * 0.55 + distFromFish * 0.65 + movesAwayBonus
    rankedAnchors.push({ candidate: { target, anchor: location.anchor }, score })
  }
  rankedAnchors.sort((a, b) => a.score - b.score)

  const candidates: GlassTapCoverCandidate[] = rankedAnchors.map(entry => entry.candidate)

  // Compute away-from-tap horizontal direction biased back from the front glass (-z).
  const awayX = position.x - tapPosition.x
  const awayZ = position.z - tapPosition.z - 0.55
  const baseYaw = Math.hypot(awayX, awayZ) > 1e-4 ? Math.atan2(awayX, awayZ) : Math.PI
  const fanAngles = [0, 0.45, -0.45, 1.0, -1.0, 1.55, -1.55]
  const distances = [1.15, 0.72]

  for (const d of distances) {
    for (const angleOffset of fanAngles) {
      const yaw = baseYaw + angleOffset
      const z = clamp(position.z + Math.cos(yaw) * d, minZ, maxZ)
      const lateral = safeLateralBounds(bounds, z, lateralClearance, maxAbsXAtDepth)
      if (!lateral) continue
      const target: Vec3 = {
        x: clamp(position.x + Math.sin(yaw) * d, lateral[0], lateral[1]),
        y: clampToSpeciesDepthY(speciesId, position.y - 0.08, bounds, clearance),
        z,
      }
      if (dist3(position, target) >= 0.28) {
        candidates.push({ target })
      }
    }
  }

  return candidates
}
