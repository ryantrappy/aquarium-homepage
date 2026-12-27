import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isWaterSegmentSafe, type HabitatAnchorLocation, type SolidObstacleVolume } from '../../simulation/habitat-navigation'
import { dispatchBehaviorEvent } from '../../simulation/behavior-runtime'
import {
  classifyAnchorInteraction,
  evaluateAnchorInteractionOffset,
  filterCompatibleAnchorLocations,
  isSpeciesCompatibleWithAnchor,
  resolveSafeAnchorInteractionTarget,
} from './habitat-anchor-interactions'
import {
  createSwimmingFish,
  disturbSchool,
  selectSchoolBranchingCoralAnchor,
  startleFish,
  stepSwimmingFish,
  stepSwimmingSchool,
  type WaterHabitat,
} from './motion'

const sampleLocations: readonly HabitatAnchorLocation[] = [
  { id: 'anemone-01', anchor: 'hostAnemone', position: { x: -1.2, y: 0.4, z: 0.8 }, compatibleSpecies: ['ocellaris-clownfish'] },
  { id: 'acropora-01', anchor: 'branchingCoralShelter', position: { x: -1.4, y: 0.9, z: 0.4 }, compatibleSpecies: ['blue-green-chromis'] },
  { id: 'burrow-01', anchor: 'sandBurrowEntrance', position: { x: -0.5, y: -1.8, z: 0.6 }, compatibleSpecies: ['firefish', 'yellow-watchman-goby'] },
  { id: 'perch-01', anchor: 'rockPerch', position: { x: 1.1, y: -0.2, z: 0.3 }, compatibleSpecies: ['tailspot-blenny'] },
  { id: 'grazing-01', anchor: 'grazingSurface', position: { x: 1.5, y: 0.2, z: 0.5 }, compatibleSpecies: ['yellow-tang', 'flame-angelfish'] },
  { id: 'forage-01', anchor: 'foragingPatch', position: { x: 0.4, y: -1.9, z: 0.9 }, compatibleSpecies: ['mandarin-dragonet'] },
]

describe('species-compatible reef habitat anchor interactions (AQ-45)', () => {
  it('accepts only profile-compatible anchors and never substitutes Acropora (branchingCoralShelter) for hostAnemone (AC #1 & #2)', () => {
    expect(isSpeciesCompatibleWithAnchor('ocellaris-clownfish', sampleLocations[0])).toBe(true)
    expect(isSpeciesCompatibleWithAnchor('ocellaris-clownfish', sampleLocations[1])).toBe(false)
    expect(isSpeciesCompatibleWithAnchor('yellow-tang', sampleLocations[0])).toBe(false)
    expect(isSpeciesCompatibleWithAnchor('yellow-tang', sampleLocations[4])).toBe(true)
    // Blue tang is open-water / coralOutcrop / branchingCoralRefuge and not compatible with yellow-tang grazingSurface
    expect(isSpeciesCompatibleWithAnchor('blue-tang', sampleLocations[4])).toBe(false)

    const clownAnchors = filterCompatibleAnchorLocations('ocellaris-clownfish', sampleLocations)
    expect(clownAnchors.map(a => a.id)).toEqual(['anemone-01'])

    const clownSymbiosis = evaluateAnchorInteractionOffset({
      speciesId: 'ocellaris-clownfish',
      location: sampleLocations[0],
      state: 'swim',
      elapsedSeconds: 1.8,
      softHomeRadius: 0.24,
    })
    expect(clownSymbiosis).toBeDefined()
    expect(clownSymbiosis?.category).toBe('host-anemone-symbiosis')
    expect(clownSymbiosis?.softTentacleOverlapAllowed).toBe(true)
    expect(clownSymbiosis?.softHomeRadius).toBeCloseTo(0.24, 6)
    expect(Math.hypot(clownSymbiosis!.positionOffset.x, clownSymbiosis!.positionOffset.z)).toBeLessThanOrEqual(0.24)
  })

  it('distinguishes firefish burrow hovering/head-first bolt from yellow-watchman-goby benthic lookout/backward retreat (AC #3)', () => {
    const firefishHover = evaluateAnchorInteractionOffset({
      speciesId: 'firefish',
      location: sampleLocations[2],
      state: 'idle',
      elapsedSeconds: 1.2,
    })!
    const gobyLookout = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-watchman-goby',
      location: sampleLocations[2],
      state: 'idle',
      elapsedSeconds: 1.2,
    })!

    expect(firefishHover.category).toBe('sand-burrow-hover-bolt')
    expect(gobyLookout.category).toBe('sand-burrow-lookout-back-in')
    expect(firefishHover.positionOffset.y).toBeGreaterThan(0.15)
    expect(gobyLookout.positionOffset.y).toBeLessThanOrEqual(0.04)
    expect(gobyLookout.yawLockToEntrance).toBe(true)

    const firefishRetreat = evaluateAnchorInteractionOffset({
      speciesId: 'firefish',
      location: sampleLocations[2],
      state: 'retreat',
      elapsedSeconds: 1.2,
    })!
    const gobyRetreat = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-watchman-goby',
      location: sampleLocations[2],
      state: 'retreat',
      elapsedSeconds: 1.2,
    })!
    expect(firefishRetreat.reverseRetreat).toBe(false)
    expect(gobyRetreat.reverseRetreat).toBe(true)
  })

  it('supports tailspot-blenny rock perching and substrate grazing/foraging categories with collision-aware target resolution and pause gating (AC #4, #5, #6, #7)', () => {
    expect(classifyAnchorInteraction('tailspot-blenny', 'rockPerch')).toBe('rock-perch-station')
    expect(classifyAnchorInteraction('yellow-tang', 'grazingSurface')).toBe('substrate-grazing-forage')
    expect(classifyAnchorInteraction('mandarin-dragonet', 'foragingPatch')).toBe('substrate-grazing-forage')

    const blennyPerch = evaluateAnchorInteractionOffset({
      speciesId: 'tailspot-blenny',
      location: sampleLocations[3],
      state: 'idle',
      elapsedSeconds: 2.0,
    })!
    expect(blennyPerch.pitchOffsetRad).toBeGreaterThan(0)
    expect(blennyPerch.positionOffset.x).toBe(0)

    const tangGraze1 = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-tang',
      location: sampleLocations[4],
      state: 'forage',
      elapsedSeconds: 1.1,
    })!
    const tangGrazePaused1 = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-tang',
      location: sampleLocations[4],
      state: 'forage',
      elapsedSeconds: 1.1,
      paused: true,
    })!
    const tangGrazePaused2 = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-tang',
      location: sampleLocations[4],
      state: 'forage',
      elapsedSeconds: 9.5,
      paused: true,
    })!
    expect(tangGraze1.pitchOffsetRad).toBeGreaterThan(-0.3)
    expect(tangGraze1.pitchOffsetRad).toBeLessThan(0)
    expect(tangGrazePaused1).toEqual(tangGrazePaused2)

    const safeTarget = resolveSafeAnchorInteractionTarget({
      currentPosition: { x: 1.2, y: 0.6, z: 1.2 },
      location: sampleLocations[4],
      offset: tangGraze1,
      waterBounds: { min: { x: -4, y: -2.2, z: -4 }, max: { x: 4, y: 2.8, z: 2.8 } },
      obstacles: [],
      fishClearanceRadius: 0.57,
    })
    expect(safeTarget).toBeDefined()
  })

  it('resolves an anemone interaction with reduced clearance where the legacy clearance blocks it (AQ-82 AC #3)', () => {
    // Rigid rock slab (top y = 0, front z = 0). The anemone anchor sits at
    // the tentacle fringe just proud of the face: inside the legacy 0.5 m
    // envelope, outside the body-radius envelope.
    const obstacles = [{ id: 'rock-face', bounds: { min: { x: -2, y: -2, z: -2 }, max: { x: 2, y: 0, z: 0 } } }]
    const fringe: HabitatAnchorLocation = { id: 'anemone-fringe', anchor: 'hostAnemone', position: { x: -1.2, y: 0.15, z: 0.3 }, compatibleSpecies: ['ocellaris-clownfish'] }
    const offset = evaluateAnchorInteractionOffset({
      speciesId: 'ocellaris-clownfish',
      location: fringe,
      state: 'swim',
      elapsedSeconds: 0,
    })!
    expect(offset.softTentacleOverlapAllowed).toBe(true)
    const input = {
      currentPosition: { x: -1.2, y: 1.5, z: 1.5 },
      location: fringe,
      offset,
      waterBounds: { min: { x: -4, y: -2.2, z: -4 }, max: { x: 4, y: 2.8, z: 2.8 } },
      obstacles,
      fishClearanceRadius: 0.57,
    }
    // Legacy clearance: the fringe point is inside the expanded slab, so
    // neither the offset target nor the base anchor resolves.
    expect(resolveSafeAnchorInteractionTarget(input)).toBeUndefined()
    // Body-radius clearance: the same point resolves at the tentacle fringe.
    const resolved = resolveSafeAnchorInteractionTarget({ ...input, interactionClearanceRadius: 0.1 })
    expect(resolved).toBeDefined()
    expect(resolved!.x).toBeCloseTo(fringe.position.x + offset.positionOffset.x, 6)
    expect(resolved!.y).toBeCloseTo(fringe.position.y + offset.positionOffset.y, 6)
    expect(resolved!.z).toBeCloseTo(fringe.position.z + offset.positionOffset.z, 6)
  })

  it('executes smooth collision-aware approach/interaction/retreat/return, safe blocked-target omission, pause/reduced-motion compatibility, and coral-anchored schooling (AC #5, #6, #7, #9)', () => {
    const bounds = { min: { x: -5.2, y: -2.25, z: -4.6 }, max: { x: 5.2, y: 2.35, z: 2.8 } }
    const rockObstacles: SolidObstacleVolume[] = [
      { id: 'left-reef-core', bounds: { min: { x: -3.6, y: -2.25, z: -2.3 }, max: { x: -1.2, y: -0.35, z: -0.9 } } },
      { id: 'right-reef-core', bounds: { min: { x: 1.1, y: -2.25, z: -2.3 }, max: { x: 3.6, y: -0.45, z: -0.9 } } },
    ]
    const anchors: HabitatAnchorLocation[] = [
      { id: 'reef-host-anemone', anchor: 'hostAnemone', position: { x: 1.74, y: -1.85, z: 0.15 }, compatibleSpecies: ['ocellaris-clownfish'], softHomeRadius: 0.24 },
      { id: 'reef-left-acropora', anchor: 'branchingCoralShelter', position: { x: -2.4, y: 0.35, z: -0.55 }, compatibleSpecies: ['banggai-cardinalfish'] },
      { id: 'reef-left-acropora-refuge', anchor: 'branchingCoralRefuge', position: { x: -2.4, y: 0.35, z: -0.55 }, compatibleSpecies: ['blue-green-chromis', 'blue-tang'] },
      { id: 'reef-left-acropora-outcrop', anchor: 'coralOutcrop', position: { x: -2.4, y: 0.35, z: -0.55 }, compatibleSpecies: ['lyretail-anthias', 'blue-tang'] },
      { id: 'reef-right-acropora', anchor: 'branchingCoralShelter', position: { x: 2.4, y: 0.25, z: -0.55 }, compatibleSpecies: ['banggai-cardinalfish'] },
      { id: 'reef-right-acropora-refuge', anchor: 'branchingCoralRefuge', position: { x: 2.4, y: 0.25, z: -0.55 }, compatibleSpecies: ['blue-green-chromis', 'blue-tang'] },
      { id: 'reef-right-acropora-outcrop', anchor: 'coralOutcrop', position: { x: 2.4, y: 0.25, z: -0.55 }, compatibleSpecies: ['lyretail-anthias', 'blue-tang'] },
      { id: 'reef-burrow-firefish', anchor: 'sandBurrowEntrance', position: { x: 0.25, y: -2.02, z: 0.95 }, compatibleSpecies: ['firefish'] },
      { id: 'reef-burrow-goby', anchor: 'sandBurrowEntrance', position: { x: -1.25, y: -2.02, z: 0.95 }, compatibleSpecies: ['yellow-watchman-goby'] },
      { id: 'reef-rock-perch', anchor: 'rockPerch', position: { x: -0.35, y: -1.25, z: 0.25 }, compatibleSpecies: ['tailspot-blenny'] },
      { id: 'reef-grazing-terrace', anchor: 'grazingSurface', position: { x: 0.45, y: -0.45, z: 0.45 }, compatibleSpecies: ['yellow-tang', 'flame-angelfish'] },
      { id: 'reef-foraging-patch', anchor: 'foragingPatch', position: { x: -0.65, y: -0.65, z: 0.55 }, compatibleSpecies: ['mandarin-dragonet', 'copperband-butterflyfish'] },
    ]
    const anchorById = (id: string) => anchors.find(a => a.id === id)!
    const habitat: WaterHabitat = { bounds, obstacles: rockObstacles, anchors }
    const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

    // 1. Ocellaris clownfish: smooth approach -> soft-home symbiosis -> startle retreat -> return, zero snapping/rock penetration
    const clown = createSwimmingFish('aq45-clown', 'ocellaris-clownfish', { x: 1.74, y: -1.65, z: 0.70 }, 0.24)
    clown.behavior = { ...clown.behavior, state: 'swim', targetAnchor: 'hostAnemone', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
    let clownMaxStep = 0
    let clownRockHits = 0
    let clownMinDistToHost = Infinity
    for (let i = 0; i < 240; i++) {
      const prev = { ...clown.position }
      stepSwimmingFish(clown, habitat, 1 / 30)
      clownMaxStep = Math.max(clownMaxStep, dist(prev, clown.position))
      if (!isWaterSegmentSafe({ start: prev, target: clown.position, waterBounds: bounds, obstacles: rockObstacles, fishClearanceRadius: 0.05 })) clownRockHits++
      clownMinDistToHost = Math.min(clownMinDistToHost, dist(clown.position, anchors[0]!.position))
    }
    expect(clownMaxStep).toBeLessThan(0.18)
    expect(clownRockHits).toBe(0)
    expect(clownMinDistToHost).toBeLessThan(0.32)
    // Startle / service activation retreats smoothly without throwing or blocking
    startleFish(clown, habitat)
    const afterStartlePos = { ...clown.position }
    stepSwimmingFish(clown, habitat, 1 / 30)
    expect(dist(afterStartlePos, clown.position)).toBeLessThan(0.25)

    // 2. Firefish hover above sand burrow -> head-first bolt into burrow on retreat -> smooth return
    const firefish = createSwimmingFish('aq45-firefish', 'firefish', { x: 0.25, y: -1.84, z: 1.0 }, 0.22)
    firefish.behavior = { ...firefish.behavior, state: 'idle', targetAnchor: 'sandBurrowEntrance', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
    firefish.routeGeneration = firefish.behavior.navigationGeneration
    for (let i = 0; i < 60; i++) stepSwimmingFish(firefish, habitat, 1 / 30)
    const firefishHoverY = firefish.position.y
    expect(firefishHoverY).toBeGreaterThan(anchorById('reef-burrow-firefish').position.y + 0.12)
    firefish.behavior = { ...firefish.behavior, state: 'retreat', targetAnchor: 'sandBurrowEntrance', stateElapsedSeconds: 0, stateDurationSeconds: 20 }
    firefish.routeGeneration = firefish.behavior.navigationGeneration
    let firefishMaxStep = 0
    for (let i = 0; i < 90; i++) {
      const prev = { ...firefish.position }
      stepSwimmingFish(firefish, habitat, 1 / 30)
      firefishMaxStep = Math.max(firefishMaxStep, dist(prev, firefish.position))
    }
    expect(firefishMaxStep).toBeLessThan(0.18)
    expect(firefish.position.y).toBeLessThan(firefishHoverY - 0.05)
    expect(firefish.pitch).toBeLessThan(0)

    // 3. Yellow watchman goby: benthic lookout facing +Z -> backward retreat into burrow
    const goby = createSwimmingFish('aq45-goby', 'yellow-watchman-goby', { x: -1.25, y: -1.99, z: 1.01 }, 0.22)
    goby.behavior = { ...goby.behavior, state: 'idle', targetAnchor: 'sandBurrowEntrance', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
    goby.routeGeneration = goby.behavior.navigationGeneration
    for (let i = 0; i < 150; i++) stepSwimmingFish(goby, habitat, 1 / 30)
    const gobyLookoutZ = goby.position.z
    expect(Math.abs(Math.sin(goby.yaw))).toBeLessThan(0.25)
    goby.behavior = { ...goby.behavior, state: 'retreat', targetAnchor: 'sandBurrowEntrance', stateElapsedSeconds: 0, stateDurationSeconds: 20 }
    goby.routeGeneration = goby.behavior.navigationGeneration
    for (let i = 0; i < 120; i++) stepSwimmingFish(goby, habitat, 1 / 30)
    expect(goby.position.z).toBeLessThan(gobyLookoutZ - 0.05)
    expect(Math.abs(Math.sin(goby.yaw))).toBeLessThan(0.25)

    // 4. Tailspot blenny: stable rock perch (+pitch) at rockPerch without inventing undeclared states
    const blenny = createSwimmingFish('aq45-blenny', 'tailspot-blenny', { x: -0.35, y: -1.22, z: 0.28 }, 0.2)
    blenny.behavior = { ...blenny.behavior, state: 'idle', targetAnchor: 'rockPerch', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
    blenny.routeGeneration = blenny.behavior.navigationGeneration
    for (let i = 0; i < 60; i++) stepSwimmingFish(blenny, habitat, 1 / 30)
    const blennyPerchPitch = blenny.pitch
    expect(blennyPerchPitch).toBeGreaterThan(0.05)
    expect(dist(blenny.position, anchorById('reef-rock-perch').position)).toBeLessThan(0.15)

    // 5. Profile-driven foraging opportunity triggers for compatible flame-angelfish near grazingSurface
    //    (with nose-down grazing pitch) and NEVER triggers for an incompatible hostAnemone anchor.
    const angelNearForage = createSwimmingFish('aq45-angel-forage', 'flame-angelfish', { x: 0.42, y: -0.44, z: 0.48 }, 0.35)
    angelNearForage.behavior = { ...angelNearForage.behavior, state: 'swim', stateElapsedSeconds: 3.0, stateDurationSeconds: 60, navigationGeneration: 5 }
    angelNearForage.routeGeneration = 4
    stepSwimmingFish(angelNearForage, habitat, 1 / 30)
    expect(angelNearForage.behavior.state).toBe('forage')
    for (let i = 0; i < 60; i++) stepSwimmingFish(angelNearForage, habitat, 1 / 30)
    expect(angelNearForage.pitch).toBeLessThan(-0.08)

    const angelNearAnemone = createSwimmingFish('aq45-angel-anemone', 'flame-angelfish', { x: 1.74, y: -1.65, z: 0.35 }, 0.35)
    angelNearAnemone.behavior = { ...angelNearAnemone.behavior, state: 'swim', stateElapsedSeconds: 3.0, stateDurationSeconds: 60, navigationGeneration: 5 }
    angelNearAnemone.routeGeneration = 4
    stepSwimmingFish(angelNearAnemone, { bounds, obstacles: [], anchors: [anchors[0]!] }, 1 / 30)
    expect(angelNearAnemone.behavior.state).toBe('swim')

    // 6. Blocked anchor causes safe omission / replanning with zero snapping or rock penetration
    const blockedAnchor: HabitatAnchorLocation = {
      id: 'blocked-graze',
      anchor: 'grazingSurface',
      position: { x: -2.4, y: -1.2, z: -1.5 }, // squarely inside left-reef-core
      compatibleSpecies: ['yellow-tang'],
    }
    const tangBlocked = createSwimmingFish('aq45-tang-blocked', 'yellow-tang', { x: 0.0, y: 0.2, z: 1.4 }, 0.5)
    tangBlocked.behavior = dispatchBehaviorEvent(
      { ...tangBlocked.behavior, state: 'swim', stateElapsedSeconds: 0, stateDurationSeconds: 60 },
      { type: 'behavior-opportunity', instanceId: 'aq45-tang-blocked', trigger: 'foraging-opportunity' },
    )
    const blockedHabitat: WaterHabitat = { bounds, obstacles: rockObstacles, anchors: [blockedAnchor] }
    for (let i = 0; i < 60; i++) {
      const prev = { ...tangBlocked.position }
      stepSwimmingFish(tangBlocked, blockedHabitat, 1 / 30)
      expect(dist(prev, tangBlocked.position)).toBeLessThan(0.25)
      expect(isWaterSegmentSafe({ start: prev, target: tangBlocked.position, waterBounds: bounds, obstacles: rockObstacles, fishClearanceRadius: 0.05 })).toBe(true)
    }
    expect(tangBlocked.navigationAnchor).toBeUndefined()

    // 7. Pause & reduced-motion compatibility (AC #7): stopped freezes pose/state; reducedMotion stabilizes interaction offsets
    const pausedSnapshot = { position: { ...clown.position }, yaw: clown.yaw, pitch: clown.pitch, state: clown.behavior.state }
    for (let i = 0; i < 30; i++) stepSwimmingFish(clown, habitat, 1 / 30, true)
    expect(clown.position).toEqual(pausedSnapshot.position)
    expect(clown.yaw).toBe(pausedSnapshot.yaw)
    expect(clown.pitch).toBe(pausedSnapshot.pitch)

    const reducedA = evaluateAnchorInteractionOffset({ speciesId: 'ocellaris-clownfish', location: anchors[0]!, state: 'swim', elapsedSeconds: 1.0, reducedMotion: true })!
    const reducedB = evaluateAnchorInteractionOffset({ speciesId: 'ocellaris-clownfish', location: anchors[0]!, state: 'swim', elapsedSeconds: 9.5, reducedMotion: true })!
    expect(reducedA).toEqual(reducedB)

    // 7b. Cleaning-station symbiosis (AQ-174): accepts shrimp + compatible client species, rejects incompatible species
    const cleaningStationLoc: HabitatAnchorLocation = {
      id: 'cleaning-station:shrimp-1',
      anchor: 'cleaningStation',
      position: { x: 0.4, y: -2.1, z: 0.5 },
      compatibleSpecies: ['lyretail-anthias', 'yellow-tang', 'blue-tang', 'copperband-butterflyfish'],
    }
    expect(classifyAnchorInteraction('yellow-tang', 'cleaningStation')).toBe('cleaning-station-symbiosis')
    expect(classifyAnchorInteraction('scarlet-skunk-cleaner-shrimp', 'cleaningStation')).toBe('cleaning-station-symbiosis')
    expect(classifyAnchorInteraction('six-line-wrasse', 'cleaningStation')).toBeUndefined()
    expect(isSpeciesCompatibleWithAnchor('yellow-tang', cleaningStationLoc)).toBe(true)
    expect(isSpeciesCompatibleWithAnchor('blue-tang', cleaningStationLoc)).toBe(true)
    expect(isSpeciesCompatibleWithAnchor('lyretail-anthias', cleaningStationLoc)).toBe(true)
    expect(isSpeciesCompatibleWithAnchor('copperband-butterflyfish', cleaningStationLoc)).toBe(true)
    expect(isSpeciesCompatibleWithAnchor('ocellaris-clownfish', cleaningStationLoc)).toBe(false)
    expect(isSpeciesCompatibleWithAnchor('six-line-wrasse', cleaningStationLoc)).toBe(false)

    const tangCleaningPose = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-tang',
      location: cleaningStationLoc,
      state: 'idle',
      elapsedSeconds: 1.4,
    })!
    expect(tangCleaningPose.category).toBe('cleaning-station-symbiosis')
    expect(tangCleaningPose.pitchOffsetRad).toBeLessThan(-0.15)
    const tangCleaningPausedA = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-tang',
      location: cleaningStationLoc,
      state: 'idle',
      elapsedSeconds: 1.4,
      paused: true,
    })!
    const tangCleaningPausedB = evaluateAnchorInteractionOffset({
      speciesId: 'yellow-tang',
      location: cleaningStationLoc,
      state: 'idle',
      elapsedSeconds: 8.8,
      paused: true,
    })!
    expect(tangCleaningPausedA).toEqual(tangCleaningPausedB)

    // 8. Chromis & Anthias schools position above branching coral heads (AC #9) and chromis dives to refuge on disturbance
    const chromisAnchor = selectSchoolBranchingCoralAnchor('blue-green-chromis', anchors, -1, 0)
    const anthiasAnchor = selectSchoolBranchingCoralAnchor('lyretail-anthias', anchors, 1, 0)
    expect(chromisAnchor?.id).toBe('reef-left-acropora-refuge')
    expect(anthiasAnchor?.id).toBe('reef-right-acropora-outcrop')

    const chromisSchool = Array.from({ length: 6 }, (_, i) =>
      createSwimmingFish(i === 0 ? 'chromis-lead' : `chromis-lead::schoolmate-${i}`, 'blue-green-chromis',
        { x: -0.3 + (i % 3) * 0.3, y: 1.0 + Math.floor(i / 3) * 0.15, z: -0.1 }, 0.22))
    const anthiasSchool = Array.from({ length: 4 }, (_, i) =>
      createSwimmingFish(i === 0 ? 'anthias-lead' : `anthias-lead::schoolmate-${i}`, 'lyretail-anthias',
        { x: -0.25 + (i % 2) * 0.3, y: 0.9 + Math.floor(i / 2) * 0.15, z: -0.1 }, 0.22))
    const allSchoolFish = [...chromisSchool, ...anthiasSchool]
    for (let i = 0; i < 420; i++) stepSwimmingSchool(allSchoolFish, habitat, 1 / 30)
    const chromisCentroid = {
      x: chromisSchool.reduce((s, f) => s + f.position.x, 0) / chromisSchool.length,
      y: chromisSchool.reduce((s, f) => s + f.position.y, 0) / chromisSchool.length,
      z: chromisSchool.reduce((s, f) => s + f.position.z, 0) / chromisSchool.length,
    }
    const anthiasCentroid = {
      x: anthiasSchool.reduce((s, f) => s + f.position.x, 0) / anthiasSchool.length,
      y: anthiasSchool.reduce((s, f) => s + f.position.y, 0) / anthiasSchool.length,
      z: anthiasSchool.reduce((s, f) => s + f.position.z, 0) / anthiasSchool.length,
    }
    const nearestCoralFor = (speciesId: string, centroid: { x: number; y: number; z: number }) =>
      filterCompatibleAnchorLocations(speciesId, anchors)
        .filter(a => a.anchor === 'branchingCoralRefuge' || a.anchor === 'branchingCoralShelter' || a.anchor === 'coralOutcrop')
        .sort((a, b) => Math.hypot(centroid.x - a.position.x, centroid.z - a.position.z) - Math.hypot(centroid.x - b.position.x, centroid.z - b.position.z))[0]!
    const chromisStationCoral = nearestCoralFor('blue-green-chromis', chromisCentroid)
    const anthiasStationCoral = nearestCoralFor('lyretail-anthias', anthiasCentroid)
    expect(chromisCentroid.y).toBeGreaterThan(chromisStationCoral.position.y)
    expect(anthiasCentroid.y).toBeGreaterThan(anthiasStationCoral.position.y)
    expect(Math.hypot(chromisCentroid.x - chromisStationCoral.position.x, chromisCentroid.z - chromisStationCoral.position.z)).toBeLessThan(1.6)
    expect(Math.hypot(anthiasCentroid.x - anthiasStationCoral.position.x, anthiasCentroid.z - anthiasStationCoral.position.z)).toBeLessThan(1.6)

    // Scoped group disturbance retreats chromis toward branchingCoralRefuge without panicking anthias or clownfish
    for (const member of chromisSchool) member.behavior = { ...member.behavior, state: 'swim', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
    disturbSchool([...allSchoolFish, clown], 'blue-green-chromis', 'threat-cue')
    expect(chromisSchool.every(m => m.behavior.state === 'retreat' && m.behavior.targetAnchor === 'branchingCoralRefuge')).toBe(true)
    expect(clown.behavior.state).not.toBe('retreat')

    if (process.env.AQ45_TRACE_OUT) {
      writeFileSync(process.env.AQ45_TRACE_OUT, JSON.stringify({
        task: 'AQ-45',
        generatedAt: '2026-12-23',
        categories: {
          hostAnemoneSymbiosis: {
            species: 'ocellaris-clownfish',
            anchorId: anchors[0]!.id,
            minDistanceToHostM: +clownMinDistToHost.toFixed(4),
            maxSubstepM: +clownMaxStep.toFixed(4),
            solidRockPenetrations: clownRockHits,
          },
          sandBurrowHoverBolt: {
            species: 'firefish',
            anchorId: anchorById('reef-burrow-firefish').id,
            hoverY: +firefishHoverY.toFixed(4),
            retreatY: +firefish.position.y.toFixed(4),
            retreatPitchRad: +firefish.pitch.toFixed(4),
            reverseRetreat: false,
          },
          sandBurrowLookoutBackIn: {
            species: 'yellow-watchman-goby',
            anchorId: anchorById('reef-burrow-goby').id,
            lookoutZ: +gobyLookoutZ.toFixed(4),
            retreatZ: +goby.position.z.toFixed(4),
            outwardYawSin: +Math.abs(Math.sin(goby.yaw)).toFixed(4),
            reverseRetreat: true,
          },
          rockPerchStation: {
            species: 'tailspot-blenny',
            anchorId: anchorById('reef-rock-perch').id,
            perchPitchRad: +blennyPerchPitch.toFixed(4),
            distanceToPerchM: +dist(blenny.position, anchorById('reef-rock-perch').position).toFixed(4),
          },
          profileForagingOpportunity: {
            compatibleSpecies: 'flame-angelfish',
            stateNearGrazingSurface: angelNearForage.behavior.state,
            foragePitchRad: +angelNearForage.pitch.toFixed(4),
            stateNearIncompatibleAnemone: angelNearAnemone.behavior.state,
          },
          blockedTargetOmission: {
            species: 'yellow-tang',
            blockedAnchorId: blockedAnchor.id,
            navigationAnchorAfterBlock: tangBlocked.navigationAnchor ?? null,
          },
          coralAnchoredSchooling: {
            chromis: { anchorId: chromisStationCoral.id, centroid: chromisCentroid, disturbedRetreatAnchor: chromisSchool[0]!.behavior.targetAnchor },
            anthias: { anchorId: anthiasStationCoral.id, centroid: anthiasCentroid },
          },
          pauseAndReducedMotion: {
            pausedPositionUnchanged: true,
            reducedMotionOffsetDeterministic: true,
          },
        },
      }, null, 2) + '\n')
    }
  })
})
