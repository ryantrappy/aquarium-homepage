import { describe, expect, it } from 'vitest'
import {
  CURIOUS_SPECIES_IDS,
  GLASS_TAP_STARTLE_RADIUS_M,
  POINTER_CALM_DWELL_SECONDS,
  SHY_GLASS_TAP_SPECIES_IDS,
  canFishRespondCuriously,
  computeCuriousFishGoal,
  createGlassTapGestureDetector,
  createPointerPresenceTracker,
  evaluateGlassTapStartleDuration,
  isClownfishDeeplyNestedInHost,
  isCuriousSpecies,
  isPointInCuriousWaterZone,
  isPointInGlassTapZone,
  isShyGlassTapSpecies,
} from './pointer-reactions'
import {
  createSwimmingFish,
  distance,
  movementSafety,
  stepSwimmingSchool,
  triggerGlassTapStartle,
  type WaterHabitat,
} from './motion'
import { evaluateTieredVerticalDepthRange } from './fish-spawn'
import { dispatchBehaviorEvent } from '../../simulation/behavior-runtime'
import type { AxisAlignedBox, HabitatAnchorLocation, SolidObstacleVolume, Vec3 } from '../../simulation/habitat-navigation'
import type { CapsuleClearanceQuery } from '../../simulation/mesh-navigation'

const WIDE_BOUNDS: AxisAlignedBox = {
  min: { x: -4.5, y: -2.25, z: -4.6 },
  max: { x: 4.5, y: 2.35, z: 2.8 },
}

function openHabitat(
  obstacles: SolidObstacleVolume[] = [],
  anchors: HabitatAnchorLocation[] = [],
): WaterHabitat {
  return {
    bounds: WIDE_BOUNDS,
    obstacles,
    anchors,
  }
}

function sphereBlockedCapsuleQuery(center: Vec3, radius: number): CapsuleClearanceQuery {
  return (start, end, capsuleRadius) => {
    const abx = end.x - start.x
    const aby = end.y - start.y
    const abz = end.z - start.z
    const abLenSq = abx * abx + aby * aby + abz * abz
    let t = 0
    if (abLenSq > 1e-9) {
      t = Math.max(0, Math.min(1, ((center.x - start.x) * abx + (center.y - start.y) * aby + (center.z - start.z) * abz) / abLenSq))
    }
    const cx = start.x + abx * t
    const cy = start.y + aby * t
    const cz = start.z + abz * t
    const dist = Math.hypot(cx - center.x, cy - center.y, cz - center.z)
    const hit = dist < radius + capsuleRadius
    return {
      status: hit ? 'blocked' : 'clear',
      work: { nodeVisits: 2, triangleTests: 4 },
    }
  }
}

describe('AQ-175 species classification and clownfish host gating', () => {
  it('classifies the inquisitive mid-water species and excludes benthic/shy/cave/invertebrate species', () => {
    for (const speciesId of CURIOUS_SPECIES_IDS) {
      expect(isCuriousSpecies(speciesId)).toBe(true)
    }
    for (const excluded of [
      'firefish',
      'yellow-watchman-goby',
      'royal-gramma',
      'tailspot-blenny',
      'mandarin-dragonet',
      'banggai-cardinalfish',
      'blue-green-chromis',
      'lyretail-anthias',
      'snowflake-moray-eel',
      'banded-trochus-snail',
      'scarlet-skunk-cleaner-shrimp',
    ]) {
      expect(isCuriousSpecies(excluded)).toBe(false)
    }
  })

  it('classifies the shy reef species for glass-tap startle and excludes cruisers, moray, and invertebrates', () => {
    for (const speciesId of SHY_GLASS_TAP_SPECIES_IDS) {
      expect(isShyGlassTapSpecies(speciesId)).toBe(true)
    }
    for (const excluded of [
      'yellow-tang',
      'blue-tang',
      'desjardins-sailfin-tang',
      'ocellaris-clownfish',
      'flagtail-grouper',
      'copperband-butterflyfish',
      'flame-angelfish',
      'snowflake-moray-eel',
      'scarlet-reef-hermit-crab',
    ]) {
      expect(isShyGlassTapSpecies(excluded)).toBe(false)
    }
  })

  it('blocks clownfish curiosity when deeply nested inside hostAnemone, but allows peeking outside the nest', () => {
    const hostAnchor: HabitatAnchorLocation = {
      id: 'host-1',
      anchor: 'hostAnemone',
      position: { x: -1.0, y: 0.4, z: 0.2 },
      compatibleSpecies: ['ocellaris-clownfish'],
      softHomeRadius: 0.22,
    }
    // Deeply nested right in the tentacle heart -> blocked.
    expect(isClownfishDeeplyNestedInHost({
      speciesId: 'ocellaris-clownfish',
      position: { x: -1.04, y: 0.42, z: 0.26 },
      state: 'swim',
      anchors: [hostAnchor],
    })).toBe(true)
    expect(canFishRespondCuriously({
      speciesId: 'ocellaris-clownfish',
      position: { x: -1.04, y: 0.42, z: 0.26 },
      state: 'swim',
      startleSeconds: 0,
      anchors: [hostAnchor],
    })).toBe(false)

    // Idling inside host radius -> blocked.
    expect(isClownfishDeeplyNestedInHost({
      speciesId: 'ocellaris-clownfish',
      position: { x: -1.0, y: 0.4, z: 0.44 },
      state: 'idle',
      anchors: [hostAnchor],
    })).toBe(true)

    // Retreating into host -> blocked.
    expect(isClownfishDeeplyNestedInHost({
      speciesId: 'ocellaris-clownfish',
      position: { x: -0.4, y: 0.4, z: 0.8 },
      state: 'retreat',
      anchors: [hostAnchor],
    })).toBe(true)

    // Venturing out on a swim patrol beyond the inner tentacle nest -> eligible, and clamped near host.
    const outsidePos: Vec3 = { x: -0.62, y: 0.48, z: 0.56 }
    expect(isClownfishDeeplyNestedInHost({
      speciesId: 'ocellaris-clownfish',
      position: outsidePos,
      state: 'swim',
      anchors: [hostAnchor],
    })).toBe(false)

    const goal = computeCuriousFishGoal({
      id: 'clown-1',
      speciesId: 'ocellaris-clownfish',
      position: outsidePos,
      state: 'swim',
      startleSeconds: 0,
      clearance: 0.25,
      lateralClearance: 0.25,
      bounds: WIDE_BOUNDS,
      anchors: [hostAnchor],
      cue: { position: { x: 1.2, y: 0.5, z: 1.85 }, strength: 1 },
    })
    expect(goal).toBeDefined()
    // Clamped to stay loyal within max host excursion radius (~0.55 m).
    expect(distance(goal!.target, hostAnchor.position)).toBeLessThanOrEqual(0.58)
  })
})

describe('AQ-175 calm pointer presence tracker and glass-tap gesture separation', () => {
  it('ramps curiosity only after calm dwell, rejects rapid pointer sweeps, and clears immediately when disabled', () => {
    const tracker = createPointerPresenceTracker()
    const restPoint: Vec3 = { x: 0.5, y: 0.3, z: 1.8 }
    tracker.setTarget(restPoint)

    // Before calm dwell threshold -> no cue yet.
    expect(tracker.step(POINTER_CALM_DWELL_SECONDS * 0.5, true)).toBeUndefined()
    // After calm dwell + ramp -> cue grows smoothly into (0, 1].
    let cue = tracker.step(POINTER_CALM_DWELL_SECONDS, true)
    cue = tracker.step(0.5, true)
    expect(cue).toBeDefined()
    expect(cue!.strength).toBeGreaterThan(0.3)

    // Rapid sweep across the tank drops calm dwell and weakens curiosity.
    const priorStrength = cue!.strength
    tracker.setTarget({ x: 2.8, y: 0.3, z: 1.8 })
    const afterSweep = tracker.step(0.1, true)
    expect(afterSweep?.strength ?? 0).toBeLessThan(priorStrength)

    // Disabling (Pause / reduced-motion / dialog / toggle off) clears immediately.
    expect(tracker.step(0.016, false)).toBeUndefined()
    expect(tracker.getCue()).toBeUndefined()
  })

  it('strictly separates mid/lower open-glass double-taps from single clicks, upper feeding, spatial drift, and triple-click spam', () => {
    const detector = createGlassTapGestureDetector()
    const stage = { stageWidth: 1440, stageHeight: 900 }

    // Upper 20% feeding strip never triggers glass tap even on rapid double-click.
    expect(isPointInGlassTapZone({ ...stage, localX: 700, localY: 140 })).toBe(false)
    expect(detector.recordTap({ ...stage, localX: 700, localY: 140, timeMs: 1000, eligible: true })).toBe(false)
    expect(detector.recordTap({ ...stage, localX: 700, localY: 140, timeMs: 1120, eligible: true })).toBe(false)

    // Mid-tank open water: single click does not trigger.
    expect(isPointInGlassTapZone({ ...stage, localX: 700, localY: 500 })).toBe(true)
    expect(isPointInCuriousWaterZone({ ...stage, localX: 700, localY: 500 })).toBe(true)
    expect(detector.recordTap({ ...stage, localX: 700, localY: 500, timeMs: 2000, eligible: true })).toBe(false)

    // Second tap too slow (> 420 ms) does not trigger, but starts a new candidate tap.
    expect(detector.recordTap({ ...stage, localX: 705, localY: 504, timeMs: 2600, eligible: true })).toBe(false)
    // Second tap too far away (> 44 px) does not trigger.
    expect(detector.recordTap({ ...stage, localX: 820, localY: 504, timeMs: 2720, eligible: true })).toBe(false)

    // Quick double-tap within distance tolerance triggers once!
    expect(detector.recordTap({ ...stage, localX: 830, localY: 510, timeMs: 2900, eligible: true })).toBe(true)
    // Immediate third click inside cooldown does NOT double-fire.
    expect(detector.recordTap({ ...stage, localX: 830, localY: 510, timeMs: 3050, eligible: true })).toBe(false)

    // Ineligible tap (fish/HUD/drag/paused) resets pending tap.
    expect(detector.recordTap({ ...stage, localX: 600, localY: 520, timeMs: 4000, eligible: true })).toBe(false)
    expect(detector.recordTap({ ...stage, localX: 600, localY: 520, timeMs: 4100, eligible: false })).toBe(false)
    expect(detector.recordTap({ ...stage, localX: 600, localY: 520, timeMs: 4200, eligible: true })).toBe(false)
  })
})

describe('AQ-175 curious pointer motion, collision safety, and suspension', () => {
  it('draws an inquisitive yellow tang nearer a calm front-glass pointer within its depth band while leaving shy fish unaffected', () => {
    const habitat = openHabitat()
    const tang = createSwimmingFish('tang-1', 'yellow-tang', { x: -0.4, y: 0.1, z: -0.6 }, 0.32, undefined, { initialYaw: Math.PI / 2 })
    const firefish = createSwimmingFish('fire-1', 'firefish', { x: -0.4, y: -1.1, z: -0.6 }, 0.25, undefined, { initialYaw: Math.PI / 2 })
    tang.route = []
    tang.targetWait = 4
    firefish.route = []
    firefish.targetWait = 4

    const pointerCue = { position: { x: 0.4, y: 1.9, z: 1.85 }, strength: 1.0 }
    const startDistTang = distance(tang.position, pointerCue.position)
    const startPosFirefish = { ...firefish.position }
    const tangRange = evaluateTieredVerticalDepthRange('yellow-tang', WIDE_BOUNDS, tang.clearance)!.worldYRange

    for (let i = 0; i < 90; i++) {
      stepSwimmingSchool([tang, firefish], habitat, 1 / 30, false, { pointerCuriosity: pointerCue })
      expect(tang.position.y).toBeGreaterThanOrEqual(tangRange[0] - 0.01)
      expect(tang.position.y).toBeLessThanOrEqual(tangRange[1] + 0.01)
      expect(tang.position.z).toBeLessThanOrEqual(WIDE_BOUNDS.max.z - tang.clearance)
    }

    // Yellow tang oriented and drifted meaningfully closer toward the pointer plane.
    expect(distance(tang.position, pointerCue.position)).toBeLessThan(startDistTang - 0.2)
    expect(tang.position.z).toBeGreaterThan(-0.6)
    // Shy firefish ignored pointer curiosity.
    expect(distance(firefish.position, startPosFirefish)).toBeLessThan(0.05)
  })

  it('respects rock/coral obstacles (both AABB and mesh capsule clearance) when drifting curiously toward a pointer', () => {
    const rockCenter: Vec3 = { x: 0, y: 0.2, z: 0.3 }
    const rockRadius = 0.55
    const aabbObstacle: SolidObstacleVolume = {
      id: 'center-rock',
      bounds: {
        min: { x: -0.55, y: -0.8, z: -0.25 },
        max: { x: 0.55, y: 1.0, z: 0.85 },
      },
    }
    const aabbHabitat = openHabitat([aabbObstacle])
    const tangAabb = createSwimmingFish('tang-aabb', 'yellow-tang', { x: 0, y: 0.2, z: -1.1 }, 0.30, undefined, { initialYaw: 0 })
    tangAabb.route = []
    tangAabb.targetWait = 0

    const pointerCue = { position: { x: 0, y: 0.2, z: 1.85 }, strength: 1.0 }
    for (let i = 0; i < 120; i++) {
      stepSwimmingSchool([tangAabb], aabbHabitat, 1 / 30, false, { pointerCuriosity: pointerCue })
      expect(movementSafety(tangAabb, aabbHabitat, tangAabb.position)).toBe('clear')
    }

    // Mesh-navigation mode with a solid rock sphere directly between fish and pointer.
    const meshHabitat: WaterHabitat = {
      bounds: WIDE_BOUNDS,
      obstacles: [],
      anchors: [],
      meshNavigation: {
        units: 'meter',
        spacingM: 0.25,
        budget: { maxLatticeNodes: 8000, maxExpandedNodes: 2500, maxCollisionQueries: 4000, maxNodeVisits: 20000, maxTriangleTests: 40000 },
        movementBudget: { maxNodeVisits: 500, maxTriangleTests: 1000 },
        queryCapsule: sphereBlockedCapsuleQuery(rockCenter, rockRadius),
      },
    }
    const tangMesh = createSwimmingFish('tang-mesh', 'blue-tang', { x: 0, y: 0.2, z: -1.1 }, 0.20, undefined, { collisionRadiusM: 0.16, initialYaw: 0 })
    tangMesh.route = []
    tangMesh.targetWait = 0

    for (let i = 0; i < 120; i++) {
      stepSwimmingSchool([tangMesh], meshHabitat, 1 / 30, false, { pointerCuriosity: pointerCue })
      expect(movementSafety(tangMesh, meshHabitat, tangMesh.position)).toBe('clear')
      expect(distance(tangMesh.position, rockCenter)).toBeGreaterThanOrEqual(rockRadius + 0.15)
    }
  })

  it('suspends pointer curiosity completely under paused or reducedMotion', () => {
    const habitat = openHabitat()
    const pointerCue = { position: { x: 0.3, y: 0.2, z: 1.85 }, strength: 1.0 }

    const pausedTang = createSwimmingFish('tang-paused', 'yellow-tang', { x: -0.4, y: 0.2, z: -0.5 }, 0.30, undefined, { initialYaw: Math.PI / 2 })
    pausedTang.route = []
    pausedTang.targetWait = 5
    const pausedStart = { ...pausedTang.position, yaw: pausedTang.yaw }
    stepSwimmingSchool([pausedTang], habitat, 0.5, false, { paused: true, pointerCuriosity: pointerCue })
    expect(pausedTang.position).toEqual({ x: pausedStart.x, y: pausedStart.y, z: pausedStart.z })
    expect(pausedTang.yaw).toBeCloseTo(pausedStart.yaw, 5)

    const reducedTang = createSwimmingFish('tang-rm', 'yellow-tang', { x: -0.4, y: 0.2, z: -0.5 }, 0.30, undefined, { initialYaw: Math.PI / 2 })
    reducedTang.route = []
    reducedTang.targetWait = 5
    const rmStart = { ...reducedTang.position, yaw: reducedTang.yaw }
    stepSwimmingSchool([reducedTang], habitat, 0.5, false, { reducedMotion: true, pointerCuriosity: pointerCue })
    expect(reducedTang.position).toEqual({ x: rmStart.x, y: rmStart.y, z: rmStart.z })
    expect(reducedTang.yaw).toBeCloseTo(rmStart.yaw, 5)
  })
})

describe('AQ-175 localized glass-tap cover-dart startle and smooth recovery', () => {
  it('startles only nearby shy species within localized radius and leaves distant shy fish and non-shy cruisers calm', () => {
    const burrow: HabitatAnchorLocation = {
      id: 'burrow-left',
      anchor: 'sandBurrowEntrance',
      position: { x: -2.2, y: -1.6, z: -0.9 },
      compatibleSpecies: ['firefish', 'yellow-watchman-goby'],
    }
    const crevice: HabitatAnchorLocation = {
      id: 'crevice-left',
      anchor: 'rockCrevice',
      position: { x: -1.8, y: -1.2, z: -1.1 },
      compatibleSpecies: ['royal-gramma', 'tailspot-blenny', 'mandarin-dragonet'],
    }
    const habitat = openHabitat([], [burrow, crevice])

    const nearFirefish = createSwimmingFish('fire-near', 'firefish', { x: -1.5, y: -1.35, z: 0.6 }, 0.24)
    const farFirefish = createSwimmingFish('fire-far', 'firefish', { x: 3.4, y: -1.35, z: 0.4 }, 0.24)
    const nearGramma = createSwimmingFish('gramma-near', 'royal-gramma', { x: -1.3, y: -1.0, z: 0.5 }, 0.24)
    const nearBlenny = createSwimmingFish('blenny-near', 'tailspot-blenny', { x: -1.1, y: -1.1, z: 0.4 }, 0.24)
    const nearTang = createSwimmingFish('tang-near', 'yellow-tang', { x: -1.3, y: 0.0, z: 0.6 }, 0.30)
    const nearMoray = createSwimmingFish('moray-near', 'snowflake-moray-eel', { x: -1.4, y: -1.6, z: 0.4 }, 0.24)

    const tapPos: Vec3 = { x: -1.4, y: -1.1, z: 1.8 }
    expect(evaluateGlassTapStartleDuration(0.5)).toBeGreaterThan(0.9)
    expect(evaluateGlassTapStartleDuration(GLASS_TAP_STARTLE_RADIUS_M + 0.1)).toBe(0)

    const result = triggerGlassTapStartle(
      [nearFirefish, farFirefish, nearGramma, nearBlenny, nearTang, nearMoray],
      habitat,
      tapPos,
    )

    expect(result.startledIds).toEqual(expect.arrayContaining(['fire-near', 'gramma-near', 'blenny-near']))
    expect(result.startledIds).not.toContain('fire-far')
    expect(result.startledIds).not.toContain('tang-near')
    expect(result.startledIds).not.toContain('moray-near')

    expect(nearFirefish.startleSeconds).toBeGreaterThan(0.6)
    expect(nearFirefish.route.length).toBeGreaterThanOrEqual(2)
    expect(farFirefish.startleSeconds).toBe(0)
    expect(nearTang.startleSeconds).toBe(0)
    expect(nearMoray.startleSeconds).toBe(0)
  })

  it('darts nearby shy fish around rock/coral obstacles without collision and recovers smoothly to calm swimming', () => {
    const rockCenter: Vec3 = { x: -1.5, y: -1.1, z: -0.25 }
    const rockRadius = 0.48
    const burrow: HabitatAnchorLocation = {
      id: 'burrow-cover',
      anchor: 'sandBurrowEntrance',
      position: { x: -2.1, y: -1.45, z: -1.3 },
      compatibleSpecies: ['firefish', 'yellow-watchman-goby'],
    }
    const habitat: WaterHabitat = {
      bounds: WIDE_BOUNDS,
      obstacles: [],
      anchors: [burrow],
      meshNavigation: {
        units: 'meter',
        spacingM: 0.22,
        budget: { maxLatticeNodes: 10000, maxExpandedNodes: 3000, maxCollisionQueries: 5000, maxNodeVisits: 25000, maxTriangleTests: 50000 },
        movementBudget: { maxNodeVisits: 600, maxTriangleTests: 1200 },
        queryCapsule: sphereBlockedCapsuleQuery(rockCenter, rockRadius),
      },
    }

    const firefish = createSwimmingFish('fire-cover', 'firefish', { x: -1.2, y: -1.2, z: 0.8 }, 0.18, undefined, { collisionRadiusM: 0.12 })
    // Ensure firefish starts in swim so threat-cue can engage its burrow retreat cleanly.
    if (firefish.behavior.state !== 'swim') {
      firefish.behavior = dispatchBehaviorEvent(firefish.behavior, { type: 'fish-activation', instanceId: firefish.id, trigger: 'threat-cue' })
    }
    const blenny = createSwimmingFish('blenny-cover', 'tailspot-blenny', { x: -0.8, y: -1.0, z: 0.85 }, 0.18, undefined, { collisionRadiusM: 0.12 })
    const tapPos: Vec3 = { x: -1.1, y: -1.0, z: 1.85 }
    const firefishInitialDistToCover = distance(firefish.position, burrow.position)

    const { startledIds } = triggerGlassTapStartle([firefish, blenny], habitat, tapPos)
    expect(startledIds).toEqual(['fire-cover', 'blenny-cover'])

    let minDistToCover = firefishInitialDistToCover
    for (let i = 0; i < 240; i++) {
      stepSwimmingSchool([firefish, blenny], habitat, 1 / 30)
      expect(movementSafety(firefish, habitat, firefish.position)).toBe('clear')
      expect(movementSafety(blenny, habitat, blenny.position)).toBe('clear')
      expect(distance(firefish.position, rockCenter)).toBeGreaterThanOrEqual(rockRadius + 0.11)
      expect(distance(blenny.position, rockCenter)).toBeGreaterThanOrEqual(rockRadius + 0.11)
      minDistToCover = Math.min(minDistToCover, distance(firefish.position, burrow.position))
    }

    // Firefish darted significantly closer to its safe cover burrow around the rock.
    expect(minDistToCover).toBeLessThan(firefishInitialDistToCover - 0.5)
    // Both fish recovered smoothly: startle expired, startleOrigin cleared, neither stranded in retreat.
    expect(firefish.startleSeconds).toBe(0)
    expect(firefish.startleOrigin).toBeUndefined()
    expect(firefish.behavior.state).not.toBe('retreat')
    expect(blenny.startleSeconds).toBe(0)
    expect(blenny.startleOrigin).toBeUndefined()
    expect(['idle', 'swim']).toContain(blenny.behavior.state)
  })
})
