import { describe, expect, it, vi } from 'vitest'
import { REEF_FISH, SNOWFLAKE_MORAY_EEL_ID } from '../../lib/fish'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { INVERTEBRATE_MAX_SAND_Z } from './aragonite-sand'
import {
  FEEDING_LIMITS,
  createFeedingController,
  fishMouthPosition,
  getSpeciesFeedingProfile,
  type FeedingActor,
} from './feeding'

const bounds: AxisAlignedBox = {
  min: { x: -4.5, y: -2.25, z: -4.6 },
  max: { x: 4.5, y: 2.35, z: 2.8 },
}

function makeActor(overrides: Partial<FeedingActor> = {}): FeedingActor {
  return {
    id: 'fish-1',
    speciesId: 'blue-tang',
    position: { x: 0, y: 0.4, z: 0.7 },
    yaw: Math.PI / 2,
    pitch: 0,
    bank: 0,
    speed: 0.35,
    yawVelocityRadPerSec: 0,
    pitchVelocityRadPerSec: 0,
    cruiseSpeed: 0.55,
    turnDegreesPerSecond: 72,
    stopped: false,
    ...overrides,
  }
}

function applyOverride(actor: FeedingActor, next: ReturnType<ReturnType<typeof createFeedingController>['step']>['overrides']): FeedingActor {
  const override = next.get(actor.id)
  if (!override) return actor
  return {
    ...actor,
    position: { ...override.position },
    yaw: override.yaw,
    pitch: override.pitch,
    bank: override.bank,
    speed: override.speed,
    yawVelocityRadPerSec: override.yawVelocityRadPerSec,
    pitchVelocityRadPerSec: override.pitchVelocityRadPerSec,
  }
}

describe('fish feeding simulation (AQ-154)', () => {
  it('provides a valid feeding profile for every species in the reef roster', () => {
    for (const species of REEF_FISH) {
      const profile = getSpeciesFeedingProfile(species.id)
      expect(profile.reactionDelayS[0]).toBeGreaterThanOrEqual(0)
      expect(profile.reactionDelayS[1]).toBeGreaterThanOrEqual(profile.reactionDelayS[0])
      expect(profile.speedBoost).toBeGreaterThanOrEqual(1)
      expect(profile.maxFeedingPitchRad).toBeGreaterThan(0)
    }
    expect(getSpeciesFeedingProfile(SNOWFLAKE_MORAY_EEL_ID).mode).toBe('cave-resident')
    expect(getSpeciesFeedingProfile('scarlet-reef-hermit-crab').mode).toBe('benthic-crawler')
    expect(getSpeciesFeedingProfile('yellow-watchman-goby').mode).toBe('demersal')
    expect(getSpeciesFeedingProfile('blue-tang').mode).toBe('pelagic')
  })

  it('drops pellets and flakes with surface ripples and entrained micro-bubbles within caps', () => {
    const controller = createFeedingController(42)
    expect(controller.hasActiveEffects()).toBe(false)

    const spawned = controller.dropFood(bounds, { x: 0.5, z: 0.8 })
    expect(spawned).toBe(FEEDING_LIMITS.PINCH_PELLET_COUNT + FEEDING_LIMITS.PINCH_FLAKE_COUNT)
    expect(controller.getActiveFoodCount()).toBe(spawned)
    expect(controller.hasActiveEffects()).toBe(true)

    const snap = controller.getSnapshot()
    expect(snap.morsels.filter(m => m.kind === 'pellet')).toHaveLength(FEEDING_LIMITS.PINCH_PELLET_COUNT)
    expect(snap.morsels.filter(m => m.kind === 'flake')).toHaveLength(FEEDING_LIMITS.PINCH_FLAKE_COUNT)
    expect(snap.ripples.length).toBeGreaterThanOrEqual(3)
    expect(snap.bubbles.length).toBeGreaterThanOrEqual(8)

    // Repeated drops respect strict caps and never allocate unbounded entities.
    for (let i = 0; i < 12; i++) {
      controller.dropFood(bounds)
    }
    const capped = controller.getSnapshot()
    expect(capped.morsels.length).toBeLessThanOrEqual(FEEDING_LIMITS.MAX_ACTIVE_MORSELS)
    expect(capped.ripples.length).toBeLessThanOrEqual(FEEDING_LIMITS.MAX_SURFACE_RIPPLES)
    expect(capped.bubbles.length).toBeLessThanOrEqual(FEEDING_LIMITS.MAX_FEED_BUBBLES)
  })

  it('sinks pellets faster than fluttering flakes, settles on sand, and dissolves uneaten food cleanly', () => {
    const controller = createFeedingController(101)
    controller.dropFood(bounds, { x: 0, z: 0.7, pelletCount: 4, flakeCount: 4 })

    const dt = 1 / 60
    const sandY = -2.1
    // Step 2 seconds with no fish.
    for (let i = 0; i < 120; i++) {
      controller.step(dt, [], bounds, { sandHeightAt: () => sandY })
    }
    const mid = controller.getSnapshot()
    const pellets = mid.morsels.filter(m => m.kind === 'pellet')
    const flakes = mid.morsels.filter(m => m.kind === 'flake')
    const meanPelletY = pellets.reduce((sum, m) => sum + m.position.y, 0) / pellets.length
    const meanFlakeY = flakes.reduce((sum, m) => sum + m.position.y, 0) / flakes.length
    expect(meanPelletY).toBeLessThan(meanFlakeY - 0.35)

    // Advance until every pellet & flake settles and then dissolves completely.
    for (let i = 0; i < 60 * 65; i++) {
      controller.step(dt, [], bounds, { sandHeightAt: () => sandY })
    }
    expect(controller.getActiveFoodCount()).toBe(0)
    expect(controller.hasActiveEffects()).toBe(false)
  })

  it('guides swimming fish smoothly to intercept and eat morsels with bite crumbs and coasting', () => {
    const controller = createFeedingController(77)
    const onMorselEaten = vi.fn()
    controller.dropFood(bounds, { x: 0.3, z: 0.7, pelletCount: 5, flakeCount: 4 })

    let tang = makeActor({ id: 'svc-tang', speciesId: 'blue-tang', position: { x: -0.9, y: 0.9, z: 0.7 }, yaw: Math.PI / 2 })
    let chromis = makeActor({ id: 'svc-chromis', speciesId: 'blue-green-chromis', position: { x: 1.2, y: 1.2, z: 0.7 }, yaw: -Math.PI / 2, cruiseSpeed: 0.48, turnDegreesPerSecond: 95 })

    const dt = 1 / 60
    let maxYawStep = 0
    let sawCrumbs = false
    for (let step = 0; step < 60 * 10; step++) {
      const prevTangYaw = tang.yaw
      const res = controller.step(dt, [tang, chromis], bounds, { onMorselEaten })
      if (res.snapshot.crumbs.length > 0) sawCrumbs = true
      tang = applyOverride(tang, res.overrides)
      chromis = applyOverride(chromis, res.overrides)
      const dyaw = Math.abs(Math.atan2(Math.sin(tang.yaw - prevTangYaw), Math.cos(tang.yaw - prevTangYaw)))
      if (dyaw > maxYawStep) maxYawStep = dyaw
    }

    expect(onMorselEaten).toHaveBeenCalled()
    expect(onMorselEaten.mock.calls.length).toBeGreaterThanOrEqual(3)
    expect(sawCrumbs).toBe(true)
    // Smooth biomechanical turning: never an instantaneous snap in one 1/60s step.
    expect(maxYawStep).toBeLessThan(0.15)
  })

  it('reports a full jaw pulse at pellet interception and decays it during the final coast', () => {
    const controller = createFeedingController(77)
    controller.dropFood(bounds, { x: 0.3, z: 0.7, surfaceY: 1.4, pelletCount: 1, flakeCount: 0 })
    const actor = makeActor({ speciesId: 'six-line-wrasse' })
    const dt = 1 / 60
    let hit = false
    for (let step = 0; step < 60; step++) {
      const [pellet] = controller.getSnapshot().morsels
      const result = controller.step(dt, [{ ...actor, position: pellet.position }], bounds)
      const [bite] = result.bites
      if (!bite) {
        expect(result.overrides.get(actor.id)?.nipPulse ?? 0).toBe(0)
        continue
      }
      expect(bite.kind).toBe('pellet')
      expect(result.overrides.get(actor.id)?.nipPulse).toBe(1)
      hit = true
      break
    }
    expect(hit).toBe(true)
    expect(controller.step(dt, [actor], bounds).overrides.get(actor.id)?.nipPulse).toBeCloseTo(1 - dt / 0.24)
    for (let step = 0; step < 14; step++) controller.step(dt, [actor], bounds)
    expect(controller.step(dt, [actor], bounds).overrides.get(actor.id)?.nipPulse).toBe(0)
  })

  it('keeps fixed cave residents anchored and respects stopped actors (paused, focused, predation)', () => {
    const controller = createFeedingController(9)
    controller.dropFood(bounds, { x: 0, z: 0.7 })

    const moray = makeActor({ id: 'svc-moray', speciesId: SNOWFLAKE_MORAY_EEL_ID, position: { x: 0.1, y: -1.6, z: 0.7 } })
    const stoppedFish = makeActor({ id: 'svc-focused', speciesId: 'yellow-tang', position: { x: 0, y: 1.0, z: 0.7 }, stopped: true })

    for (let i = 0; i < 180; i++) {
      const res = controller.step(1 / 60, [moray, stoppedFish], bounds)
      expect(res.overrides.has(moray.id)).toBe(false)
      expect(res.overrides.has(stoppedFish.id)).toBe(false)
    }
  })

  it('keeps benthic invertebrates strictly on the sand bed while scavenging settled food', () => {
    const controller = createFeedingController(313)
    const sandY = -2.15
    controller.dropFood(bounds, { x: 0.2, z: 0.65, pelletCount: 4, flakeCount: 0 })

    // Let pellets fall to the sand bed first.
    for (let i = 0; i < 60 * 14; i++) {
      controller.step(1 / 60, [], bounds, { sandHeightAt: () => sandY })
    }
    expect(controller.getSnapshot().morsels.every(m => m.phase === 'settled')).toBe(true)

    let crab = makeActor({
      id: 'svc-crab',
      speciesId: 'scarlet-reef-hermit-crab',
      position: { x: -0.45, y: sandY, z: 0.65 },
      cruiseSpeed: 0.22,
      turnDegreesPerSecond: 45,
    })
    const onMorselEaten = vi.fn()

    for (let i = 0; i < 60 * 8; i++) {
      const res = controller.step(1 / 60, [crab], bounds, {
        sandHeightAt: () => sandY,
        onMorselEaten,
      })
      crab = applyOverride(crab, res.overrides)
      expect(crab.position.y).toBeCloseTo(sandY, 5)
      expect(crab.position.z).toBeLessThanOrEqual(INVERTEBRATE_MAX_SAND_Z)
    }
    expect(onMorselEaten).toHaveBeenCalled()
  })

  it('never pushes a feeding fish through solid reef obstacles reported blocked by canSwim', () => {
    const controller = createFeedingController(888)
    controller.dropFood(bounds, { x: 1.2, z: 0.7, pelletCount: 3, flakeCount: 2 })

    // Solid rock wall between x = 0.2 and x = 0.8.
    const isBlockedRock = (p: Vec3) => p.x >= 0.2 && p.x <= 0.8 && p.y <= 1.8 && p.z >= 0.0 && p.z <= 1.4
    let fish = makeActor({ id: 'svc-wrasse', speciesId: 'six-line-wrasse', position: { x: -0.4, y: 0.8, z: 0.7 } })

    for (let i = 0; i < 240; i++) {
      const res = controller.step(1 / 60, [fish], bounds, {
        canSwim: (_id, end) => !isBlockedRock(end),
        isFoodClear: p => !isBlockedRock(p),
      })
      fish = applyOverride(fish, res.overrides)
      expect(isBlockedRock(fish.position)).toBe(false)
    }
  })

  it('freezes completely when dtSeconds is 0 (pause / reduced-motion contract)', () => {
    const controller = createFeedingController(19)
    controller.dropFood(bounds, { x: 0, z: 0.7 })
    const before = controller.getSnapshot()
    const res = controller.step(0, [makeActor()], bounds)
    expect(res.overrides.size).toBe(0)
    expect(res.snapshot.morsels).toEqual(before.morsels)
    expect(res.snapshot.ripples).toEqual(before.ripples)
    expect(res.snapshot.bubbles).toEqual(before.bubbles)
  })

  it('projects the fish mouth forward along the current yaw and pitch heading', () => {
    const mouth = fishMouthPosition({
      speciesId: 'blue-tang',
      position: { x: 0, y: 0, z: 0 },
      yaw: Math.PI / 2,
      pitch: 0,
    })
    expect(mouth.x).toBeGreaterThan(0.4)
    expect(Math.abs(mouth.y)).toBeLessThan(1e-6)
    expect(Math.abs(mouth.z)).toBeLessThan(1e-6)
  })

  it('biases feeding fish apart when converging near the same food column and caps disc-tang pitch gracefully', () => {
    const controller = createFeedingController(2026)
    controller.dropFood(bounds, { x: 0, z: 0, pelletCount: 4, flakeCount: 4 })

    let yellow = makeActor({ id: 'svc-yt', speciesId: 'yellow-tang', position: { x: -0.25, y: 0.4, z: 0 }, yaw: Math.PI / 2 })
    let blue = makeActor({ id: 'svc-bt', speciesId: 'blue-tang', position: { x: 0.25, y: 0.4, z: 0 }, yaw: -Math.PI / 2 })

    const dt = 1 / 60
    let maxYellowPitch = 0
    for (let i = 0; i < 180; i++) {
      const res = controller.step(dt, [yellow, blue], bounds)
      yellow = applyOverride(yellow, res.overrides)
      blue = applyOverride(blue, res.overrides)
      maxYellowPitch = Math.max(maxYellowPitch, Math.abs(yellow.pitch))
    }
    expect(maxYellowPitch).toBeLessThanOrEqual(0.46)
    const finalSep = Math.hypot(yellow.position.x - blue.position.x, yellow.position.y - blue.position.y, yellow.position.z - blue.position.z)
    expect(finalSep).toBeGreaterThan(0.18)
  })

  it('keeps a sailfin tang within its feeding pitch while intercepting food overhead', () => {
    // The predicted intercept passes almost directly above the fish during this climb.
    const controller = createFeedingController(17)
    controller.dropFood(bounds, { x: 0, z: 0, pelletCount: 2, flakeCount: 2 })
    let sailfin = makeActor({ speciesId: 'desjardins-sailfin-tang', position: { x: 0, y: 0.2, z: 0 } })
    const limit = getSpeciesFeedingProfile(sailfin.speciesId).maxFeedingPitchRad
    let maxPitch = 0
    let bites = 0
    for (let frame = 0; frame < 600; frame++) {
      const result = controller.step(1 / 60, [sailfin], bounds)
      sailfin = applyOverride(sailfin, result.overrides)
      maxPitch = Math.max(maxPitch, Math.abs(sailfin.pitch))
      bites += result.bites.length
    }
    expect(bites).toBeGreaterThan(0)
    expect(maxPitch).toBeLessThanOrEqual(limit)
  })

  it('advects falling flakes smoothly leftward under powerhead current while clamping extreme currents and leaving settled food grounded (AQ-172)', () => {
    const calm = createFeedingController(555)
    const flowing = createFeedingController(555)
    const clampedExtreme = createFeedingController(555)

    calm.dropFood(bounds, { x: 1.0, z: 0.4, pelletCount: 4, flakeCount: 6 })
    flowing.dropFood(bounds, { x: 1.0, z: 0.4, pelletCount: 4, flakeCount: 6 })
    clampedExtreme.dropFood(bounds, { x: 1.0, z: 0.4, pelletCount: 4, flakeCount: 6 })

    const dt = 1 / 60
    const sandY = -2.15
    for (let i = 0; i < 150; i++) {
      calm.step(dt, [], bounds, { sandHeightAt: () => sandY })
      flowing.step(dt, [], bounds, {
        sandHeightAt: () => sandY,
        waterCurrentAt: (_pos, kind) => ({ x: kind === 'flake' ? -0.22 : -0.06, z: 0.02 }),
      })
      clampedExtreme.step(dt, [], bounds, {
        sandHeightAt: () => sandY,
        waterCurrentAt: () => ({ x: -999, y: Number.NaN, z: 999 }),
      })
    }

    const meanX = (snap: ReturnType<typeof calm.getSnapshot>, kind: 'flake' | 'pellet') => {
      const items = snap.morsels.filter(m => m.kind === kind)
      return items.reduce((sum, m) => sum + m.position.x, 0) / items.length
    }

    const calmFlakeX = meanX(calm.getSnapshot(), 'flake')
    const flowFlakeX = meanX(flowing.getSnapshot(), 'flake')
    const calmPelletX = meanX(calm.getSnapshot(), 'pellet')
    const flowPelletX = meanX(flowing.getSnapshot(), 'pellet')

    expect(flowFlakeX).toBeLessThan(calmFlakeX - 0.35)
    expect(calmFlakeX - flowFlakeX).toBeGreaterThan(calmPelletX - flowPelletX)

    // Extreme/NaN current callbacks stay finite and bounded inside tank water.
    for (const m of clampedExtreme.getSnapshot().morsels) {
      expect(Number.isFinite(m.position.x)).toBe(true)
      expect(Number.isFinite(m.position.y)).toBe(true)
      expect(Number.isFinite(m.position.z)).toBe(true)
      expect(m.position.x).toBeGreaterThanOrEqual(bounds.min.x)
      expect(m.position.x).toBeLessThanOrEqual(bounds.max.x)
    }

    // Pause freeze (dt = 0) stops advection completely.
    const beforePause = flowing.getSnapshot()
    flowing.step(0, [], bounds, {
      sandHeightAt: () => sandY,
      waterCurrentAt: () => ({ x: -0.22 }),
    })
    expect(flowing.getSnapshot().morsels).toEqual(beforePause.morsels)
  })
})
