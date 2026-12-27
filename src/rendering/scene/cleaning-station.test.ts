import { describe, expect, it } from 'vitest'
import {
  CLEANING_STATION_CLEANER_SPECIES_ID,
  CLEANING_STATION_CLIENT_SPECIES_IDS,
  SPECIES_BEHAVIOR_IDS,
  isCleaningStationClientSpecies,
} from '../../lib/fish-behavior'
import {
  findWaterRoute,
  isWaterSegmentSafe,
  type AxisAlignedBox,
  type HabitatAnchorLocation,
  type SolidObstacleVolume,
  type Vec3,
} from '../../simulation/habitat-navigation'
import { INVERTEBRATE_MAX_SAND_Z } from './aragonite-sand'
import {
  CLEANING_STATION_ANCHOR_PREFIX,
  CLEANING_STATION_TIMING,
  createCleaningStationController,
  isCleanerDemoEnabled,
  resolveCleaningStationAnchor,
  syncCleaningStationAnchors,
  type CleaningSessionEndEvent,
  type CleaningStationActor,
  type CleaningStationCallbacks,
  type CleaningStationControllerOptions,
} from './cleaning-station'
import { createSwimmingFish, stepSwimmingSchool, type SwimmingFish, type WaterHabitat } from './motion'

const WIDE_BOUNDS: AxisAlignedBox = {
  min: { x: -4.8, y: -2.25, z: -4.6 },
  max: { x: 4.8, y: 2.35, z: 2.8 },
}

const NARROW_BOUNDS: AxisAlignedBox = {
  min: { x: -2.4, y: -2.25, z: -4.6 },
  max: { x: 2.4, y: 2.35, z: 1.15 },
}

type MutableActor = {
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
  stopped: boolean
  startled: boolean
  schoolmate?: boolean
}

function makeActor(
  id: string,
  speciesId: string,
  position: Vec3,
  overrides: Partial<MutableActor> = {},
): MutableActor {
  return {
    id,
    speciesId,
    position: { ...position },
    yaw: Math.PI * 0.25,
    pitch: 0,
    bank: 0,
    speed: 0.25,
    yawVelocityRadPerSec: 0,
    pitchVelocityRadPerSec: 0,
    cruiseSpeed: speciesId === CLEANING_STATION_CLEANER_SPECIES_ID ? 0.14 : 0.65,
    turnDegreesPerSecond: speciesId === CLEANING_STATION_CLEANER_SPECIES_ID ? 52 : 68,
    stopped: false,
    startled: false,
    ...overrides,
  }
}

function applyOverrides(
  actors: MutableActor[],
  overrides: ReadonlyMap<string, {
    position: Vec3
    yaw: number
    pitch: number
    bank: number
    speed: number
    yawVelocityRadPerSec: number
    pitchVelocityRadPerSec: number
  }>,
): void {
  for (const actor of actors) {
    const ov = overrides.get(actor.id)
    if (!ov) continue
    actor.position = { ...ov.position }
    actor.yaw = ov.yaw
    actor.pitch = ov.pitch
    actor.bank = ov.bank
    actor.speed = ov.speed
    actor.yawVelocityRadPerSec = ov.yawVelocityRadPerSec
    actor.pitchVelocityRadPerSec = ov.pitchVelocityRadPerSec
  }
}

function makeObstacleCallbacks(
  actors: () => readonly CleaningStationActor[],
  bounds: AxisAlignedBox,
  obstacles: readonly SolidObstacleVolume[],
  sandY = -2.62,
): CleaningStationCallbacks {
  return {
    sandHeightAt: () => sandY,
    isPointClear: (pos, radiusM) =>
      isWaterSegmentSafe({
        start: pos,
        target: pos,
        waterBounds: bounds,
        obstacles,
        fishClearanceRadius: radiusM,
      }),
    isSegmentClear: (start, end, radiusM) =>
      isWaterSegmentSafe({
        start,
        target: end,
        waterBounds: bounds,
        obstacles,
        fishClearanceRadius: radiusM,
      }),
    canSwim: (actorId, end) => {
      const actor = actors().find(a => a.id === actorId)
      if (!actor) return false
      return isWaterSegmentSafe({
        start: actor.position,
        target: end,
        waterBounds: bounds,
        obstacles,
        fishClearanceRadius: 0.08,
      })
    },
    findRoute: (actorId, target) => {
      const actor = actors().find(a => a.id === actorId)
      if (!actor) return undefined
      return findWaterRoute({
        start: actor.position,
        target,
        waterBounds: bounds,
        obstacles,
        fishClearanceRadius: 0.08,
      })
    },
  }
}

function runVisitWithEnding(
  ending: 'calm-complete' | 'early-departure' | 'client-jolt',
  speciesId: (typeof CLEANING_STATION_CLIENT_SPECIES_IDS)[number] = 'yellow-tang',
  options: Partial<CleaningStationControllerOptions> = {},
) {
  const controller = createCleaningStationController({
    seed: 42,
    fastCadence: true,
    forcedEnding: ending,
    ...options,
  })
  const shrimp = makeActor('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.4, y: -2.0, z: 0.2 }, { yaw: 0 })
  const client = makeActor('client-1', speciesId, { x: -0.9, y: -0.9, z: 0.9 }, { yaw: Math.PI * 0.5 })
  const actors = [shrimp, client]
  const events: CleaningSessionEndEvent[] = []
  const callbacks: CleaningStationCallbacks = {
    ...makeObstacleCallbacks(() => actors, WIDE_BOUNDS, []),
    onSessionEnd: e => events.push(e),
  }

  let sawApproach = false
  let sawCleaning = false
  let sawDeparting = false
  let sawJolt = false
  let minClientCleaningPitch = 0
  let maxShrimpCleaningEffort = 0
  let minShrimpInspectionPitch = 0
  let maxClientCleaningSpeed = 0
  let cleaningSteps = 0

  const dt = 1 / 30
  for (let i = 0; i < 600; i++) {
    const res = controller.step(dt, actors, WIDE_BOUNDS, callbacks)
    applyOverrides(actors, res.overrides)
    const clientOv = res.overrides.get(client.id)
    const shrimpOv = res.overrides.get(shrimp.id)
    if (clientOv?.phase === 'approach') sawApproach = true
    if (clientOv?.phase === 'cleaning') {
      sawCleaning = true
      cleaningSteps++
      minClientCleaningPitch = Math.min(minClientCleaningPitch, clientOv.pitch)
      maxClientCleaningSpeed = Math.max(maxClientCleaningSpeed, clientOv.speed)
    }
    if (clientOv?.phase === 'departing') {
      sawDeparting = true
      if (clientOv.joltActive) sawJolt = true
    }
    if (shrimpOv?.phase === 'cleaning') {
      maxShrimpCleaningEffort = Math.max(maxShrimpCleaningEffort, shrimpOv.effortMultiplier)
      minShrimpInspectionPitch = Math.min(minShrimpInspectionPitch, shrimpOv.shrimpInspectionPitchRad ?? 0)
    }
    if (events.length > 0) break
  }

  return {
    controller,
    shrimp,
    client,
    events,
    sawApproach,
    sawCleaning,
    sawDeparting,
    sawJolt,
    minClientCleaningPitch,
    maxShrimpCleaningEffort,
    minShrimpInspectionPitch,
    maxClientCleaningSpeed,
    cleaningDurationSeconds: cleaningSteps * dt,
  }
}

describe('Scarlet skunk cleaner shrimp cleaning-station interactions (AQ-174)', () => {
  it('registers a collision-checked cleaningStation anchor when cleaner shrimp is stocked, syncs habitat anchors, and removes it when unstocked (AC #1)', () => {
    const controller = createCleaningStationController({ seed: 101 })
    const staticAnchors: HabitatAnchorLocation[] = [
      { id: 'anemone-01', anchor: 'hostAnemone', position: { x: -1.5, y: -0.6, z: 0.4 }, compatibleSpecies: ['ocellaris-clownfish'] },
    ]
    const shrimp = makeActor('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.5, y: -2.0, z: 0.3 }, { yaw: 0 })
    const tang = makeActor('tang-1', 'yellow-tang', { x: -1.2, y: 0.1, z: 0.8 })

    // No shrimp stocked -> zero stations registered
    const noShrimp = controller.step(1 / 30, [tang], WIDE_BOUNDS, { sandHeightAt: () => -2.62 })
    expect(noShrimp.stations).toHaveLength(0)
    syncCleaningStationAnchors(staticAnchors, noShrimp.stations)
    expect(staticAnchors).toHaveLength(1)

    // Shrimp stocked -> valid cleaningStation anchor registered near perched shrimp
    const withShrimp = controller.step(1 / 30, [shrimp, tang], WIDE_BOUNDS, { sandHeightAt: () => -2.62 })
    expect(withShrimp.stations).toHaveLength(1)
    const station = withShrimp.stations[0]!
    expect(station.shrimpId).toBe('shrimp-1')
    expect(station.anchor.id).toBe(`${CLEANING_STATION_ANCHOR_PREFIX}shrimp-1`)
    expect(station.anchor.anchor).toBe('cleaningStation')
    expect(station.anchor.compatibleSpecies).toEqual(CLEANING_STATION_CLIENT_SPECIES_IDS)
    // Station sits cleanly inside swimming bounds above the sand floor
    expect(station.anchor.position.y).toBeGreaterThanOrEqual(WIDE_BOUNDS.min.y + 0.12 - 1e-6)
    expect(station.anchor.position.y).toBeLessThan(WIDE_BOUNDS.min.y + 0.5)
    expect(Math.hypot(station.anchor.position.x - shrimp.position.x, station.anchor.position.z - shrimp.position.z)).toBeLessThan(0.5)

    // Syncing preserves static anchors and adds the dynamic cleaningStation anchor
    syncCleaningStationAnchors(staticAnchors, withShrimp.stations)
    expect(staticAnchors.map(a => a.id)).toEqual(['anemone-01', `${CLEANING_STATION_ANCHOR_PREFIX}shrimp-1`])

    // Removing shrimp immediately removes its cleaningStation anchor
    const afterRemoval = controller.step(1 / 30, [tang], WIDE_BOUNDS, { sandHeightAt: () => -2.62 })
    expect(afterRemoval.stations).toHaveLength(0)
    syncCleaningStationAnchors(staticAnchors, afterRemoval.stations)
    expect(staticAnchors.map(a => a.id)).toEqual(['anemone-01'])
  })

  it('verifies rock/coral clearance when placing the station, shifts around obstructions, fails closed when surrounded, and works in narrow viewports (AC #1)', () => {
    const shrimp = makeActor('shrimp-rock', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.0, y: -2.0, z: 0.0 }, { yaw: 0 })

    // Place a solid rock directly in front (+Z) of the shrimp blocking the primary forward slot
    const frontRock: SolidObstacleVolume = {
      id: 'front-rock',
      bounds: { min: { x: -0.20, y: -2.4, z: 0.12 }, max: { x: 0.20, y: -1.4, z: 0.50 } },
    }
    const shifted = resolveCleaningStationAnchor({
      shrimp,
      bounds: WIDE_BOUNDS,
      callbacks: makeObstacleCallbacks(() => [shrimp], WIDE_BOUNDS, [frontRock]),
    })
    expect(shifted).toBeDefined()
    expect(
      isWaterSegmentSafe({
        start: shifted!.anchor.position,
        target: shifted!.anchor.position,
        waterBounds: WIDE_BOUNDS,
        obstacles: [frontRock],
        fishClearanceRadius: 0.08,
      }),
    ).toBe(true)

    // Surround the shrimp completely with solid rock -> fail closed (no station registered)
    const enclosingRock: SolidObstacleVolume = {
      id: 'enclosing-rock',
      bounds: { min: { x: -0.8, y: -2.5, z: -0.8 }, max: { x: 0.8, y: -1.0, z: 0.8 } },
    }
    const blocked = resolveCleaningStationAnchor({
      shrimp,
      bounds: WIDE_BOUNDS,
      callbacks: makeObstacleCallbacks(() => [shrimp], WIDE_BOUNDS, [enclosingRock]),
    })
    expect(blocked).toBeUndefined()

    // Narrow viewport (maxFishZ = 1.15) with shrimp perched right at INVERTEBRATE_MAX_SAND_Z = 1.08
    const narrowShrimp = makeActor('shrimp-narrow', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.2, y: -2.0, z: INVERTEBRATE_MAX_SAND_Z }, { yaw: 0 })
    const narrowStation = resolveCleaningStationAnchor({
      shrimp: narrowShrimp,
      bounds: NARROW_BOUNDS,
      callbacks: { sandHeightAt: () => -2.65 },
    })
    expect(narrowStation).toBeDefined()
    expect(narrowStation!.anchor.position.z).toBeLessThanOrEqual(NARROW_BOUNDS.max.z - 0.14 + 1e-6)
  })

  it('enforces strictly single-client occupancy per station even when all four compatible species are nearby (AC #2 & #4)', () => {
    const controller = createCleaningStationController({ seed: 7, fastCadence: true, forcedEnding: 'calm-complete' })
    const shrimp = makeActor('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.0, y: -2.0, z: 0.2 }, { yaw: 0 })
    const clients = [
      makeActor('anthias-1', 'lyretail-anthias', { x: 0.15, y: -1.8, z: 0.45 }),
      makeActor('yellow-1', 'yellow-tang', { x: -0.25, y: -1.7, z: 0.55 }),
      makeActor('blue-1', 'blue-tang', { x: 0.45, y: -1.6, z: 0.65 }),
      makeActor('copper-1', 'copperband-butterflyfish', { x: -0.55, y: -1.7, z: 0.40 }),
    ]
    const actors = [shrimp, ...clients]
    const callbacks = makeObstacleCallbacks(() => actors, WIDE_BOUNDS, [])

    controller.requestImmediateVisit()
    let sawActiveVisit = false
    for (let i = 0; i < 180; i++) {
      const res = controller.step(1 / 30, actors, WIDE_BOUNDS, callbacks)
      applyOverrides(actors, res.overrides)
      const clientOverrides = [...res.overrides.values()].filter(ov => ov.role === 'client')
      expect(clientOverrides.length).toBeLessThanOrEqual(1)
      const snap = controller.getSnapshot()
      expect(snap.activeSessions.length).toBeLessThanOrEqual(1)
      if (snap.activeSessions.length === 1) {
        sawActiveVisit = true
        const activeClientId = snap.activeSessions[0]!.clientId
        for (const other of clients) {
          if (other.id !== activeClientId) {
            expect(controller.isParticipating(other.id)).toBe(false)
          }
        }
      }
    }
    expect(sawActiveVisit).toBe(true)
  })

  it('rejects every incompatible species and accepts all four compatible client species (AC #2)', () => {
    const incompatibleSpecies = SPECIES_BEHAVIOR_IDS.filter(
      id => id !== CLEANING_STATION_CLEANER_SPECIES_ID && !isCleaningStationClientSpecies(id),
    )
    expect(incompatibleSpecies).toContain('six-line-wrasse')
    expect(incompatibleSpecies).toContain('blue-green-chromis')
    expect(incompatibleSpecies).toContain('ocellaris-clownfish')
    expect(incompatibleSpecies).toContain('flagtail-grouper')

    const controller = createCleaningStationController({ seed: 13, fastCadence: true })
    const shrimp = makeActor('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0, y: -2.0, z: 0.2 }, { yaw: 0 })
    const incompatibleActors = incompatibleSpecies.map((speciesId, idx) =>
      makeActor(`incompat-${idx}`, speciesId, { x: -0.2 + (idx % 4) * 0.15, y: -1.8, z: 0.45 }),
    )
    const actors = [shrimp, ...incompatibleActors]
    const callbacks = makeObstacleCallbacks(() => actors, WIDE_BOUNDS, [])

    controller.requestImmediateVisit()
    for (let i = 0; i < 120; i++) {
      const res = controller.step(1 / 30, actors, WIDE_BOUNDS, callbacks)
      expect(res.overrides.size).toBe(0)
      expect(controller.getSnapshot().activeSessions).toHaveLength(0)
    }

    // Verify each of the 4 compatible client species successfully completes a cleaning visit
    for (const speciesId of CLEANING_STATION_CLIENT_SPECIES_IDS) {
      const run = runVisitWithEnding('calm-complete', speciesId)
      expect(run.sawCleaning).toBe(true)
      expect(run.events[0]).toMatchObject({ kind: 'natural', reason: 'calm-complete', clientSpeciesId: speciesId })
      // Client holds a calm head-up solicitation pose (negative pitch tilts snout UP in YXZ)
      expect(run.minClientCleaningPitch).toBeLessThan(-0.14)
      expect(run.maxClientCleaningSpeed).toBeLessThan(0.18)
      // Shrimp performs heightened rocking & antenna-waving inspection facing client
      expect(run.maxShrimpCleaningEffort).toBeGreaterThan(2.0)
      expect(run.minShrimpInspectionPitch).toBeLessThan(-0.08)
    }
  })

  it('executes all three natural ending paths (calm-complete, early-departure, client-jolt) and rotates shrimp toward client (AC #2)', () => {
    const calm = runVisitWithEnding('calm-complete', 'yellow-tang')
    const early = runVisitWithEnding('early-departure', 'lyretail-anthias')
    const jolt = runVisitWithEnding('client-jolt', 'blue-tang')

    expect(calm.sawApproach).toBe(true)
    expect(calm.sawCleaning).toBe(true)
    expect(calm.sawDeparting).toBe(true)
    expect(calm.sawJolt).toBe(false)
    expect(calm.events[0]).toMatchObject({ kind: 'natural', reason: 'calm-complete' })
    expect(calm.controller.isParticipating('shrimp-1')).toBe(false)
    expect(calm.controller.isParticipating('client-1')).toBe(false)

    expect(early.sawCleaning).toBe(true)
    expect(early.sawDeparting).toBe(true)
    expect(early.cleaningDurationSeconds).toBeLessThan(CLEANING_STATION_TIMING.EARLY_CLEANING_DURATION_MAX_S + 0.25)
    expect(early.events[0]).toMatchObject({ kind: 'natural', reason: 'early-departure' })

    expect(jolt.sawCleaning).toBe(true)
    expect(jolt.sawDeparting).toBe(true)
    expect(jolt.sawJolt).toBe(true)
    expect(jolt.events[0]).toMatchObject({ kind: 'natural', reason: 'client-jolt' })
    expect(jolt.controller.getSnapshot().totalCompletedVisits).toBe(1)

    // Verify shrimp turned from initial yaw (0) toward the client placed to its side (-X/+Z)
    const shrimpStart = makeActor('shrimp-turn', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.6, y: -2.0, z: 0.0 }, { yaw: 0 })
    const sideClient = makeActor('client-side', 'copperband-butterflyfish', { x: 0.35, y: -2.05, z: 0.2 }, { yaw: Math.PI * 0.4 })
    const turnCtrl = createCleaningStationController({ seed: 19, fastCadence: true, forcedEnding: 'calm-complete' })
    const turnActors = [shrimpStart, sideClient]
    const turnCb = makeObstacleCallbacks(() => turnActors, WIDE_BOUNDS, [])
    turnCtrl.requestImmediateVisit('client-side')
    for (let i = 0; i < 45; i++) {
      const res = turnCtrl.step(1 / 30, turnActors, WIDE_BOUNDS, turnCb)
      applyOverrides(turnActors, res.overrides)
    }
    const expectedBearing = Math.atan2(sideClient.position.x - shrimpStart.position.x, sideClient.position.z - shrimpStart.position.z)
    const yawDiff = Math.abs(Math.atan2(Math.sin(expectedBearing - shrimpStart.yaw), Math.cos(expectedBearing - shrimpStart.yaw)))
    expect(yawDiff).toBeLessThan(0.35)
  })

  it('routes cleanly around solid rock obstacles during approach, cleaning, and departure with zero rock penetration (AC #2 & #3)', () => {
    const centralRock: SolidObstacleVolume = {
      id: 'central-rock',
      bounds: { min: { x: -0.35, y: -2.25, z: -0.35 }, max: { x: 0.35, y: -0.8, z: 0.35 } },
    }
    const shrimp = makeActor('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.85, y: -2.0, z: 0.1 }, { yaw: 0 })
    // Place client on the opposite side of centralRock so direct line-of-sight is blocked
    const client = makeActor('client-1', 'yellow-tang', { x: -0.95, y: -1.4, z: 0.1 }, { yaw: Math.PI * 0.5 })
    const actors = [shrimp, client]
    const callbacks = makeObstacleCallbacks(() => actors, WIDE_BOUNDS, [centralRock])
    const controller = createCleaningStationController({ seed: 31, fastCadence: true, forcedEnding: 'calm-complete' })
    controller.requestImmediateVisit('client-1')

    let rockPenetrations = 0
    let reachedCleaning = false
    for (let i = 0; i < 480; i++) {
      const prevClient = { ...client.position }
      const res = controller.step(1 / 30, actors, WIDE_BOUNDS, callbacks)
      applyOverrides(actors, res.overrides)
      if (!isWaterSegmentSafe({
        start: prevClient,
        target: client.position,
        waterBounds: WIDE_BOUNDS,
        obstacles: [centralRock],
        fishClearanceRadius: 0.06,
      })) {
        rockPenetrations++
      }
      if (res.overrides.get('client-1')?.phase === 'cleaning') reachedCleaning = true
      if (res.endedSessions.length > 0) break
    }
    expect(rockPenetrations).toBe(0)
    expect(reachedCleaning).toBe(true)
  })

  it('preempts immediately on link click, startle, feeding, predation, Pause, focus, obstruction, and removal — and returns both animals to roaming (AC #3 & #4)', () => {
    function setupActiveCleaning() {
      const controller = createCleaningStationController({ seed: 99, fastCadence: true, forcedEnding: 'calm-complete' })
      const shrimp = makeActor('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.2, y: -2.0, z: 0.2 }, { yaw: 0 })
      const client = makeActor('client-1', 'yellow-tang', { x: 0.2, y: -2.08, z: 0.44 }, { yaw: Math.PI * 0.4 })
      const actors = [shrimp, client]
      const ended: CleaningSessionEndEvent[] = []
      const callbacks: CleaningStationCallbacks = {
        ...makeObstacleCallbacks(() => actors, WIDE_BOUNDS, []),
        onSessionEnd: e => ended.push(e),
      }
      controller.requestImmediateVisit('client-1')
      for (let i = 0; i < 15; i++) {
        const res = controller.step(1 / 30, actors, WIDE_BOUNDS, callbacks)
        applyOverrides(actors, res.overrides)
      }
      expect(controller.isParticipating('shrimp-1')).toBe(true)
      expect(controller.isParticipating('client-1')).toBe(true)
      expect(controller.getSnapshot().activeSessions[0]?.phase).toBe('cleaning')
      return { controller, shrimp, client, actors, ended, callbacks }
    }

    // 1. Fish link click / activation on client
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.preemptActor('client-1', 'activation', callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.isParticipating('shrimp-1')).toBe(false)
      expect(controller.isParticipating('client-1')).toBe(false)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'activation' })
    }

    // 2. Link click on shrimp itself
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.preemptActor('shrimp-1', 'activation', callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.getSnapshot().activeSessions).toHaveLength(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'activation' })
    }

    // 3. External startle flag
    {
      const { controller, client, actors, ended, callbacks } = setupActiveCleaning()
      client.startled = true
      const res = controller.step(1 / 30, actors, WIDE_BOUNDS, callbacks)
      expect(res.releasedActorIds).toEqual(['shrimp-1', 'client-1'])
      expect(res.overrides.size).toBe(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'startle' })
    }

    // 4. Feeding drop
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.preemptAll('feeding', callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.getSnapshot().activeSessions).toHaveLength(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'feeding' })
    }

    // 5. Predation hunt
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.preemptAll('predation', callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.getSnapshot().activeSessions).toHaveLength(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'predation' })
    }

    // 6. Pause
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.preemptAll('pause', callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.getSnapshot().activeSessions).toHaveLength(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'pause' })
    }

    // 7. Keyboard focus (`stopped: true`)
    {
      const { controller, client, actors, ended, callbacks } = setupActiveCleaning()
      client.stopped = true
      const res = controller.step(1 / 30, actors, WIDE_BOUNDS, callbacks)
      expect(res.releasedActorIds).toEqual(['shrimp-1', 'client-1'])
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'focus' })
    }

    // 8. Removal of client or shrimp via reconcileServices
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.reconcileServices(new Set(['shrimp-1']), callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.isParticipating('shrimp-1')).toBe(false)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'removed' })
    }
    {
      const { controller, ended, callbacks } = setupActiveCleaning()
      const released = controller.reconcileServices(new Set(['client-1']), callbacks)
      expect(released).toEqual(['shrimp-1', 'client-1'])
      expect(controller.getActiveStations()).toHaveLength(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'removed' })
    }

    // 9. Mid-visit rock/coral clearance loss
    {
      const { controller, actors, ended, callbacks } = setupActiveCleaning()
      const res = controller.step(1 / 30, actors, WIDE_BOUNDS, {
        ...callbacks,
        isPointClear: () => false,
      })
      expect(res.releasedActorIds).toEqual(['shrimp-1', 'client-1'])
      expect(res.stations).toHaveLength(0)
      expect(ended[0]).toMatchObject({ kind: 'preempted', reason: 'blocked' })
    }

    // 10. Clean return to normal roaming with stepSwimmingSchool after preemption
    {
      const habitat: WaterHabitat = { bounds: WIDE_BOUNDS, obstacles: [], anchors: [] }
      const shrimpMotion: SwimmingFish = createSwimmingFish('shrimp-1', CLEANING_STATION_CLEANER_SPECIES_ID, { x: 0.2, y: -2.0, z: 0.2 }, 0.3)
      const tangMotion: SwimmingFish = createSwimmingFish('client-1', 'yellow-tang', { x: 0.2, y: -2.08, z: 0.44 }, 0.45)
      const controller = createCleaningStationController({ seed: 55, fastCadence: true, forcedEnding: 'calm-complete' })
      controller.requestImmediateVisit('client-1')

      const toActors = (): CleaningStationActor[] => [shrimpMotion, tangMotion].map(m => ({
        id: m.id,
        speciesId: m.speciesId,
        position: m.position,
        yaw: m.yaw,
        pitch: m.pitch,
        bank: m.bank,
        speed: m.speed,
        yawVelocityRadPerSec: m.yawVelocityRadPerSec ?? 0,
        pitchVelocityRadPerSec: m.pitchVelocityRadPerSec ?? 0,
        cruiseSpeed: m.behavior.variation.cruiseSpeedTankWidthsPerSecond * (WIDE_BOUNDS.max.x - WIDE_BOUNDS.min.x),
        turnDegreesPerSecond: m.behavior.variation.turnDegreesPerSecond,
        stopped: false,
        startled: m.startleSeconds > 0,
      }))
      const cb = makeObstacleCallbacks(toActors, WIDE_BOUNDS, [])
      for (let i = 0; i < 20; i++) {
        const step = controller.step(1 / 30, toActors(), WIDE_BOUNDS, cb)
        for (const m of [shrimpMotion, tangMotion]) {
          const ov = step.overrides.get(m.id)
          if (ov) {
            m.position = { ...ov.position }
            m.yaw = ov.yaw
            m.pitch = ov.pitch
            m.bank = ov.bank
            m.speed = ov.speed
          }
        }
      }
      expect(controller.isParticipating('client-1')).toBe(true)
      controller.preemptAll('feeding')
      expect(controller.isParticipating('client-1')).toBe(false)
      expect(controller.isParticipating('shrimp-1')).toBe(false)

      const startPosAfterPreempt = { ...tangMotion.position }
      tangMotion.route = []
      tangMotion.targetWait = 0
      for (let i = 0; i < 120; i++) {
        stepSwimmingSchool([shrimpMotion, tangMotion], habitat, 1 / 30, false)
      }
      const movedDist = Math.hypot(
        tangMotion.position.x - startPosAfterPreempt.x,
        tangMotion.position.y - startPosAfterPreempt.y,
        tangMotion.position.z - startPosAfterPreempt.z,
      )
      expect(movedDist).toBeGreaterThan(0.5)
      expect(Number.isFinite(tangMotion.position.x)).toBe(true)
      expect(Number.isFinite(shrimpMotion.position.x)).toBe(true)
    }
  })

  it('replays deterministically for the same seed and parses ?cleanerDemo query flag cleanly (AC #4)', () => {
    const runA = runVisitWithEnding('calm-complete', 'copperband-butterflyfish', { seed: 2026 })
    const runB = runVisitWithEnding('calm-complete', 'copperband-butterflyfish', { seed: 2026 })

    expect(runA.client.position).toEqual(runB.client.position)
    expect(runA.client.yaw).toBe(runB.client.yaw)
    expect(runA.client.pitch).toBe(runB.client.pitch)
    expect(runA.shrimp.yaw).toBe(runB.shrimp.yaw)
    expect(runA.events).toEqual(runB.events)

    expect(isCleanerDemoEnabled('?cleanerDemo=1')).toBe(true)
    expect(isCleanerDemoEnabled('?reefQuality=max&cleanerDemo=true')).toBe(true)
    expect(isCleanerDemoEnabled('cleanerDemo=yes')).toBe(true)
    expect(isCleanerDemoEnabled('')).toBe(false)
    expect(isCleanerDemoEnabled('?cleanerDemo=0')).toBe(false)
    expect(isCleanerDemoEnabled('?reefQuality=max')).toBe(false)
  })
})
