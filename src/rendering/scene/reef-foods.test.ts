import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../../simulation/habitat-navigation'
import { createFeedingController, type FeedingActor, type FeedingCallbacks, type FeedingController } from './feeding'
import { createGardenEelState, evaluateGardenEelPose, stepGardenEelColony } from './garden-eel-colony'
import { reefFoodPreference } from './reef-food-physics'

const bounds = { min: { x: -4.5, y: -2.25, z: -4.6 }, max: { x: 4.5, y: 2.35, z: 2.8 } }
const dt = 1 / 60
const sandHeightAt = () => -2.10

function advance(food: FeedingController, seconds: number, callbacks: FeedingCallbacks = { sandHeightAt }) {
  for (let i = 0; i < seconds / dt; i++) food.step(dt, [], bounds, callbacks)
}

function actor(id: string, speciesId: string, position: Vec3): FeedingActor {
  return { id, speciesId, position, yaw: Math.PI / 2, pitch: 0, bank: 0, speed: 0.35, yawVelocityRadPerSec: 0,
    pitchVelocityRadPerSec: 0, cruiseSpeed: 0.55, turnDegreesPerSecond: 72, stopped: false }
}

describe('selectable reef food (AQ-202)', () => {
  it('holds pellets at the waterline and sinks them only after they become waterlogged', () => {
    const food = createFeedingController(21)
    const crossings: Vec3[] = []
    expect(food.dropFood(bounds, { mode: 'floating-pellets', surfaceY: 2.8 }, {
      onPelletEntry: point => crossings.push(point),
    })).toBe(12)
    expect(crossings.map(p => [p.x, p.z])).toEqual(food.getSnapshot().morsels.map(m => [m.position.x, m.position.z]))
    expect(crossings.every(point => point.y === 2.8)).toBe(true)
    advance(food, 2)
    expect(food.getSnapshot().morsels.every(m => m.kind === 'floating-pellet' && m.position.y > 2.7)).toBe(true)
    advance(food, 7)
    expect(food.getSnapshot().morsels.every(m => m.position.y < 1.85)).toBe(true)
  })

  it('settles wafers on sand and an intervening rock without crossing the rock', () => {
    const food = createFeedingController(21)
    food.dropFood(bounds, { mode: 'algae-wafers', x: 0, z: 0.1 })
    let rockContacts = 0
    const ledgeY = -0.72
    const callbacks: FeedingCallbacks = {
      sandHeightAt,
      canFoodMove(start, end) {
        const clear = !(end.x < 0 && start.y >= ledgeY && end.y < ledgeY)
        if (!clear) rockContacts++
        return clear
      },
    }
    advance(food, 6, callbacks)
    const wafers = food.getSnapshot().morsels
    expect(rockContacts).toBeGreaterThan(0)
    expect(wafers.every(m => m.kind === 'wafer' && m.phase === 'settled' && m.rotation.x === 0)).toBe(true)
    expect(wafers.filter(m => m.position.x < 0).every(m => m.position.y >= ledgeY && m.position.y < ledgeY + 0.03)).toBe(true)
    expect(wafers.some(m => m.position.y < -2.07)).toBe(true)
    food.step(0, [], bounds, callbacks)
    expect(food.getSnapshot().morsels).toEqual(wafers)
  })

  it('keeps a fine plankton cloud suspended, carries it with current, and expires it', () => {
    const still = createFeedingController(21)
    const current = createFeedingController(21)
    const options = { mode: 'plankton' } as const
    for (const food of [still, current]) expect(food.dropFood(bounds, options)).toBe(44)
    advance(still, 3)
    advance(current, 3, { sandHeightAt, waterCurrentAt: () => ({ x: -0.20, z: 0.08 }) })
    const near = still.getSnapshot().morsels
    const downstream = current.getSnapshot().morsels
    expect(downstream.every((m, i) => m.kind === 'plankton' && m.phase === 'falling' && m.position.x < near[i]!.position.x - 0.65)).toBe(true)
    expect(downstream.every(m => m.position.y > -1 && m.position.y < 1.2)).toBe(true)
    advance(current, 14)
    expect(current.getActiveFoodCount()).toBe(0)
  })

  it('steers the right feeding guild and respects blocked fish travel and bite paths', () => {
    expect(reefFoodPreference('yellow-tang', 'wafer')).toBeGreaterThan(reefFoodPreference('lyretail-anthias', 'wafer'))
    expect(reefFoodPreference('tailspot-blenny', 'wafer')).toBe(1)
    expect(reefFoodPreference('scarlet-reef-hermit-crab', 'wafer')).toBe(1)
    expect(reefFoodPreference('blue-green-chromis', 'plankton')).toBeGreaterThan(reefFoodPreference('yellow-tang', 'plankton'))
    expect(reefFoodPreference('ocellaris-clownfish', 'floating-pellet')).toBeGreaterThan(reefFoodPreference('banded-trochus-snail', 'floating-pellet'))

    const food = createFeedingController(50)
    food.dropFood(bounds, { mode: 'algae-wafers', x: 0.7, z: 0.4 })
    advance(food, 6)
    const actors = [
      actor('tang', 'yellow-tang', { x: -1.0, y: -1.4, z: 0.4 }),
      actor('anthias', 'lyretail-anthias', { x: -1.0, y: -1.4, z: 0.5 }),
      actor('crab', 'scarlet-reef-hermit-crab', { x: -0.7, y: -2.08, z: 0.4 }),
    ]
    const guided = new Set<string>()
    for (let i = 0; i < 120; i++) {
      const result = food.step(dt, actors, bounds, { sandHeightAt, canSwim: id => id !== 'tang', canFoodMove: () => false })
      for (const id of result.overrides.keys()) guided.add(id)
      expect(result.bites).toHaveLength(0)
    }
    expect(guided).toEqual(new Set(['crab']))

    const cloud = createFeedingController(27)
    cloud.dropFood(bounds, { mode: 'plankton', x: 0.9 })
    const pair = [actor('chromis', 'blue-green-chromis', { x: -0.8, y: 0.2, z: 0.1 }), actors[0]!]
    let follows = false
    for (let i = 0; i < 90; i++) {
      const result = cloud.step(dt, pair, bounds, { sandHeightAt, canSwim: () => true })
      follows ||= result.overrides.has('chromis')
      expect(result.overrides.has('tang')).toBe(false)
    }
    expect(follows).toBe(true)
  })

  it.each([
    ['algae-wafers', 'yellow-tang', 6, -1.88],
    ['algae-wafers', 'scarlet-reef-hermit-crab', 6, -2.08],
    ['floating-pellets', 'ocellaris-clownfish', 7, 1.75],
    ['plankton', 'lyretail-anthias', 1, 0.42],
  ] as const)('allows %s to reach and be eaten by %s through clear water', (mode, speciesId, foodAge, y) => {
    const food = createFeedingController(31)
    food.dropFood(bounds, { mode, x: 0.8, z: 0.35 })
    advance(food, foodAge)
    let fish = actor('fish', speciesId, { x: mode === 'plankton' ? -1.25 : -0.5, y, z: 0.35 })
    let movementSteps = 0
    let bites = 0
    for (let i = 0; i < 450 && bites === 0; i++) {
      const result = food.step(dt, [fish], bounds, { sandHeightAt, canSwim: () => true, canFoodMove: () => true })
      const pose = result.overrides.get(fish.id)
      if (pose) {
        movementSteps++
        fish = { ...fish, ...pose }
      }
      bites += result.bites.length
    }
    expect(movementSteps).toBeGreaterThan(1)
    expect(bites).toBe(1)
  })

  it('lets a garden eel reach and catch plankton from its burrow while alarms and Pause take precedence', () => {
    const eel = createGardenEelState('eel', { x: 0, z: 0.45, sandY: -2.1, facingYaw: Math.PI / 2, emergedHeightFraction: 0.72 })
    const resting = evaluateGardenEelPose(eel)
    const food = createFeedingController(8)
    food.dropFood(bounds, { mode: 'plankton', planktonLanes: [resting.headPosition] })
    let bites = 0
    const input = {
      dtSeconds: dt, paused: false, reducedMotion: false, swimmers: [],
      findPlankton: (_id: string, head: Vec3, reach: number) => food.findPlankton(head, reach),
      eatPlankton: (id: number, head: Vec3, reach: number) => {
        const eaten = food.eatPlankton(id, head, reach)
        if (eaten) bites++
        return eaten
      },
    }
    for (let i = 0; i < 70; i++) {
      stepGardenEelColony([eel], input)
      food.step(dt, [], bounds, { sandHeightAt })
    }
    expect(bites).toBeGreaterThan(0)
    expect(evaluateGardenEelPose(eel).visibleHeightM).toBeGreaterThan(resting.visibleHeightM)
    expect(evaluateGardenEelPose(eel).rootPosition.x).toBe(resting.rootPosition.x)
    const beforePause = { ...eel }
    stepGardenEelColony([eel], { ...input, paused: true })
    stepGardenEelColony([eel], { ...input, reducedMotion: true })
    expect(eel).toEqual(beforePause)
    const beforeAlarm = bites
    for (let i = 0; i < 30; i++) stepGardenEelColony([eel], { ...input, pointerWorld: resting.headPosition })
    expect(eel.emergence).toBeLessThan(0.78)
    expect(bites).toBe(beforeAlarm)
  })
})
