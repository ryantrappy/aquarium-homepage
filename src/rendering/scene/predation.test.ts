import { describe, expect, it, vi } from 'vitest'
import { FLAGTAIL_GROUPER_ID } from '../../lib/fish'
import type { ServiceConfig } from '../../lib/services'
import type { AxisAlignedBox } from '../../simulation/habitat-navigation'
import { GROUPER_STRIKE_TIMING } from './grouper-strike-clip'
import { fishRenderLength } from './fish-scale'
import {
  BETWEEN_HUNTS_COOLDOWN_S,
  HUNT_CHECK_INTERVAL_S,
  HUNT_TRIGGER_CHANCE,
  INITIAL_HUNT_COOLDOWN_S,
  createPredationController,
  type PredationActor,
} from './predation'

const bounds: AxisAlignedBox = {
  min: { x: -4, y: -2, z: -2 },
  max: { x: 4, y: 2, z: 2 },
}

const grouperService: ServiceConfig = { id: 'svc-grouper', name: 'Flagtail grouper', url: '', fishId: FLAGTAIL_GROUPER_ID, isExample: false }
const preyService: ServiceConfig = { id: 'svc-gramma', name: 'Royal Router', url: 'https://router.home.arpa', fishId: 'royal-gramma', isExample: false }
const tangService: ServiceConfig = { id: 'svc-tang', name: 'Big Tang', url: 'https://tang.home.arpa', fishId: 'blue-tang', isExample: false }

function makeActors(predPos = { x: 0, y: 0, z: 0 }, preyPos = { x: 0.89, y: 0, z: 0 }): PredationActor[] {
  return [
    { service: grouperService, position: predPos, yaw: Math.PI / 2, pitch: 0, bank: 0, speed: 0.5 },
    { service: preyService, position: preyPos, yaw: Math.PI / 2, pitch: 0, bank: 0, speed: 0.1 },
    { service: tangService, position: { x: 0.4, y: 0, z: 0 }, yaw: 0, pitch: 0, bank: 0, speed: 0.5 },
  ]
}

describe('predation choreography controller (AQ-151 / AQ-155)', () => {
  it('stays inert when disabled and never targets non-prey species', () => {
    const random = vi.fn(() => 0)
    const controller = createPredationController({ random })
    const onStartStrike = vi.fn()
    const actors = [
      { service: grouperService, position: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, bank: 0, speed: 0 },
      { service: tangService, position: { x: 0.3, y: 0, z: 0 }, yaw: 0, pitch: 0, bank: 0, speed: 0 },
    ]
    const disabledStep = controller.step(HUNT_CHECK_INTERVAL_S, actors, bounds, { onStartStrike })
    expect(disabledStep.phase).toBe('disabled')
    expect(onStartStrike).not.toHaveBeenCalled()
    expect(random).not.toHaveBeenCalled()

    controller.setEnabled(true)
    const noPreyStep = controller.step(HUNT_CHECK_INTERVAL_S, actors, bounds, { onStartStrike })
    expect(noPreyStep.phase).toBe('cooldown')
    expect(onStartStrike).not.toHaveBeenCalled()
    expect(random).not.toHaveBeenCalled()
    expect(controller.getEatenRecords()).toHaveLength(0)
  })

  it('checks predation on a 50:50 roll every 45 seconds and resets a full 45 s interval on misses', () => {
    expect(HUNT_CHECK_INTERVAL_S).toBe(45)
    expect(HUNT_TRIGGER_CHANCE).toBe(0.5)
    expect(INITIAL_HUNT_COOLDOWN_S).toBe(45)
    expect(BETWEEN_HUNTS_COOLDOWN_S).toBe(45)

    // Exact 0.5 boundary misses; values strictly below 0.5 trigger a stalk.
    const rolls = [0.5, 0.99, 0.499]
    const random = vi.fn(() => rolls.shift() ?? 0.99)
    const controller = createPredationController({ random })
    const actors = makeActors()
    controller.setEnabled(true)

    // No roll occurs before the full 45 s window elapses.
    expect(controller.step(44.99, actors, bounds).phase).toBe('cooldown')
    expect(random).not.toHaveBeenCalled()

    // First 45 s check rolls 0.5 (miss) -> stays in cooldown and resets to another 45 s.
    expect(controller.step(0.01, actors, bounds).phase).toBe('cooldown')
    expect(random).toHaveBeenCalledTimes(1)
    expect(controller.isHunting(grouperService.id)).toBe(false)

    // Must wait another full 45 s before rolling again.
    expect(controller.step(44.99, actors, bounds).phase).toBe('cooldown')
    expect(random).toHaveBeenCalledTimes(1)

    // Second 45 s check rolls 0.99 (miss).
    expect(controller.step(0.01, actors, bounds).phase).toBe('cooldown')
    expect(random).toHaveBeenCalledTimes(2)

    // Verify 60 Hz fixed-step accumulation hits the third 45 s boundary accurately (2700 * 1/60 s).
    for (let i = 0; i < 2699; i++) {
      expect(controller.step(1 / 60, actors, bounds).phase).toBe('cooldown')
    }
    expect(random).toHaveBeenCalledTimes(2)
    expect(controller.step(1 / 60, actors, bounds).phase).toBe('stalk')
    expect(random).toHaveBeenCalledTimes(3)
    expect(controller.isHunting(grouperService.id)).toBe(true)
  })

  it('waits a full 45 s before rolling again after a completed strike, aborted stalk, or vanished prey', () => {
    const random = vi.fn(() => 0)
    const controller = createPredationController({ random })
    const secondPrey: ServiceConfig = { id: 'svc-firefish', name: 'Firefish DNS', url: 'https://dns.home.arpa', fishId: 'firefish', isExample: false }
    const actors: PredationActor[] = [
      ...makeActors(),
      { service: secondPrey, position: { x: 1.4, y: 0, z: 0 }, yaw: Math.PI / 2, pitch: 0, bank: 0, speed: 0.1 },
    ]
    controller.setEnabled(true)

    // 1. Trigger hunt #1 and abort stalk on blocked water.
    expect(controller.step(HUNT_CHECK_INTERVAL_S, actors, bounds).phase).toBe('stalk')
    expect(random).toHaveBeenCalledTimes(1)
    expect(controller.step(1 / 60, actors, bounds, { canSwim: () => false }).phase).toBe('cooldown')

    // Must wait a full 45 s after aborted stalk before rolling again.
    expect(controller.step(44.99, actors, bounds).phase).toBe('cooldown')
    expect(random).toHaveBeenCalledTimes(1)
    expect(controller.step(0.01, actors, bounds).phase).toBe('stalk')
    expect(random).toHaveBeenCalledTimes(2)

    // 2. Prey disappears mid-stalk -> cancels and waits a full 45 s.
    const withoutPrey = actors.filter(actor => actor.service.id !== preyService.id)
    expect(controller.step(1 / 60, withoutPrey, bounds).phase).toBe('cooldown')
    expect(controller.step(44.99, actors, bounds).phase).toBe('cooldown')
    expect(random).toHaveBeenCalledTimes(2)
    expect(controller.step(0.01, actors, bounds).phase).toBe('stalk')
    expect(random).toHaveBeenCalledTimes(3)

    // 3. Complete full strike and gulp, then confirm full 45 s cooldown before next roll.
    controller.step(0.1, actors, bounds)
    expect(controller.isPredatorStriking(grouperService.id)).toBe(true)
    controller.step(GROUPER_STRIKE_TIMING.gulpMomentS, actors, bounds)
    expect(controller.isEaten(preyService.id)).toBe(true)
    const survivors = actors.filter(actor => !controller.isEaten(actor.service.id))
    expect(controller.step(GROUPER_STRIKE_TIMING.durationS, survivors, bounds).phase).toBe('cooldown')

    expect(controller.step(44.99, survivors, bounds).phase).toBe('cooldown')
    expect(random).toHaveBeenCalledTimes(3)
    expect(controller.step(0.01, survivors, bounds).phase).toBe('stalk')
    expect(random).toHaveBeenCalledTimes(4)
  })

  it('defaults to Math.random and resets the 45 s timer on restock or re-enable', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random').mockReturnValueOnce(0.75).mockReturnValueOnce(0.25)
    try {
      const controller = createPredationController()
      const actors = makeActors()
      controller.setEnabled(true)

      // Advance partway through the 45 s timer, then restock -> resets timer to a full 45 s.
      expect(controller.step(30, actors, bounds).phase).toBe('cooldown')
      controller.restockAll()
      expect(controller.step(44.99, actors, bounds).phase).toBe('cooldown')
      expect(mathRandomSpy).not.toHaveBeenCalled()

      // First check rolls 0.75 (miss) -> resets to 45 s.
      expect(controller.step(0.01, actors, bounds).phase).toBe('cooldown')
      expect(mathRandomSpy).toHaveBeenCalledTimes(1)

      // Advance partway, disable and re-enable -> resets timer to a full 45 s.
      expect(controller.step(20, actors, bounds).phase).toBe('cooldown')
      controller.setEnabled(false)
      controller.setEnabled(true)
      expect(controller.step(44.99, actors, bounds).phase).toBe('cooldown')
      expect(mathRandomSpy).toHaveBeenCalledTimes(1)

      // Second check rolls 0.25 (hit) -> enters stalk.
      expect(controller.step(0.01, actors, bounds).phase).toBe('stalk')
      expect(mathRandomSpy).toHaveBeenCalledTimes(2)
    } finally {
      mathRandomSpy.mockRestore()
    }
  })

  it('completes cooldown -> stalk -> strike -> suction -> gulp and restores on disable/restock', () => {
    const controller = createPredationController({ random: () => 0 })
    const onStartStrike = vi.fn()
    const onStopStrike = vi.fn()
    const onPreyEaten = vi.fn()
    const onEatenChange = vi.fn()
    const callbacks = { onStartStrike, onStopStrike, onPreyEaten, onEatenChange, nowMs: () => 12345 }

    controller.setEnabled(true, callbacks)
    const actors = makeActors()

    // Consume initial cooldown.
    let res = controller.step(INITIAL_HUNT_COOLDOWN_S, actors, bounds, callbacks)
    expect(res.phase).toBe('stalk')

    // The final stalk pose coincides with frame zero of the strike.
    controller.step(0.1, actors, bounds, callbacks)
    expect(onStartStrike).toHaveBeenCalledWith('svc-grouper')
    expect(controller.isPredatorStriking('svc-grouper')).toBe(true)
    expect(controller.isPreyBeingCaptured('svc-gramma')).toBe(true)

    const { lungeStartS, captureS, gulpMomentS } = GROUPER_STRIKE_TIMING
    const preload = controller.step(lungeStartS, actors, bounds, callbacks)
    expect(preload.phase).toBe('strike')
    expect(preload.overrides.get(preyService.id)!.position.x).toBeGreaterThan(actors[1].position.x)
    const intercept = controller.step(captureS - lungeStartS, actors, bounds, callbacks)
    const contact = intercept.overrides.get(grouperService.id)!
    expect(contact.speed).toBeGreaterThan(2)
    expect(intercept.overrides.get(preyService.id)).not.toHaveProperty('scale')
    expect(controller.isEaten('svc-gramma')).toBe(false)
    const intake = controller.step(gulpMomentS - captureS - .001, actors, bounds, callbacks)
    expect(intake.overrides.get(grouperService.id)!.position.x).toBeGreaterThan(contact.position.x)
    expect(intake.overrides.get(preyService.id)!.position.x).toBeLessThan(contact.position.x + .5)
    expect(controller.isEaten('svc-gramma')).toBe(false)
    res = controller.step(.001, actors, bounds, callbacks)
    expect(controller.isEaten('svc-gramma')).toBe(true)
    expect(onPreyEaten).toHaveBeenCalledTimes(1)
    expect(onPreyEaten.mock.calls[0][0]).toMatchObject({
      serviceId: 'svc-gramma',
      serviceName: 'Royal Router',
      domain: 'router.home.arpa',
      predatorServiceId: 'svc-grouper',
      eatenAtMs: 12345,
    })

    // The live scene omits eaten swimmers on the very next simulation step.
    const survivors = actors.filter(actor => !controller.isEaten(actor.service.id))
    const gulpX = res.overrides.get('svc-grouper')!.position.x
    res = controller.step(0.5, survivors, bounds, callbacks)
    expect(res.phase).toBe('strike')
    expect(res.overrides.get('svc-grouper')!.position.x).toBeGreaterThan(gulpX)
    expect(res.overrides.has('svc-gramma')).toBe(false)
    expect(onStopStrike).not.toHaveBeenCalled()
    expect(onPreyEaten).toHaveBeenCalledTimes(1)
    res = controller.step(GROUPER_STRIKE_TIMING.durationS, survivors, bounds, callbacks)
    expect(res.phase).toBe('cooldown')
    expect(controller.isPredatorStriking('svc-grouper')).toBe(false)

    // Disabling predation restores all eaten fish cleanly.
    controller.setEnabled(false, callbacks)
    expect(controller.isEaten('svc-gramma')).toBe(false)
    expect(controller.getEatenRecords()).toHaveLength(0)
    expect(onEatenChange).toHaveBeenLastCalledWith([])
  })

  it('steers towards prey behind the fish before committing and intercepts at the tilted lip plane', () => {
    const controller = createPredationController({ random: () => 0 })
    const actors = makeActors(undefined, { x: -.92, y: .18, z: .68 })
    controller.setEnabled(true)
    controller.step(INITIAL_HUNT_COOLDOWN_S, actors, bounds)
    const dt = 1 / 60
    let steps = 0
    while (steps < 400 && !controller.isPredatorStriking(grouperService.id)) {
      const last = actors[0]
      const pose = controller.step(dt, actors, bounds).overrides.get(grouperService.id)!
      const delta = pose.yaw - last.yaw
      expect(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)))).toBeLessThan(.032)
      const dx = pose.position.x - last.position.x, dz = pose.position.z - last.position.z
      expect(dx * Math.cos(pose.yaw) - dz * Math.sin(pose.yaw)).toBeCloseTo(0, 8)
      actors[0] = { ...last, ...pose }
      steps++
    }
    expect(steps).toBeGreaterThan(60)
    expect(controller.isPredatorStriking(grouperService.id)).toBe(true)
    const { overrides } = controller.step(GROUPER_STRIKE_TIMING.captureS, actors, bounds)
    const head = overrides.get(grouperService.id)!
    const prey = overrides.get(preyService.id)!.position
    const forward = (prey.x - head.position.x) * Math.sin(head.yaw) + (prey.z - head.position.z) * Math.cos(head.yaw)
    const up = prey.y - head.position.y
    const length = fishRenderLength(FLAGTAIL_GROUPER_ID)
    // The Blender lip midpoint at frame 10 in body lengths.
    expect((forward * Math.cos(head.pitch) - up * Math.sin(head.pitch)) / length).toBeCloseTo(.488, 3)
    expect((forward * Math.sin(head.pitch) + up * Math.cos(head.pitch)) / length).toBeCloseTo(-.033, 3)
  })

  it('aborts a blocked approach and checks the entire runout before starting the clip', () => {
    const controller = createPredationController({ random: () => 0 })
    const actors = makeActors()
    const onStartStrike = vi.fn()
    controller.setEnabled(true)
    controller.step(INITIAL_HUNT_COOLDOWN_S, actors, bounds)
    const stalled = controller.step(1 / 60, actors, bounds, { onStartStrike, canSwim: (_, end) => end.x < .2 })
    expect(stalled.phase).toBe('stalk')
    expect(onStartStrike).not.toHaveBeenCalled()
    const blocked = controller.step(1 / 60, actors, bounds, { onStartStrike, canSwim: () => false })
    expect(blocked.overrides.size).toBe(0)
    expect(controller.isHunting(grouperService.id)).toBe(false)
    expect(controller.isEaten(preyService.id)).toBe(false)
  })

  it('backs away on its fins when a crossing prey leaves too little space to open the jaw', () => {
    const controller = createPredationController({ random: () => 0 })
    const actors = makeActors(undefined, { x: .57, y: -.04, z: 0 })
    actors[0] = { ...actors[0], speed: .03 }
    actors[1] = { ...actors[1], speed: 0 }
    controller.setEnabled(true)
    controller.step(INITIAL_HUNT_COOLDOWN_S, actors, bounds)
    let backedUp = false
    for (let i = 0; i < 180 && !controller.isPredatorStriking(grouperService.id); i++) {
      const pose = controller.step(1 / 60, actors, bounds).overrides.get(grouperService.id)!
      expect(pose.yaw).toBeCloseTo(Math.PI / 2)
      expect(Math.abs(pose.position.x - actors[0].position.x)).toBeLessThan(.005)
      if (pose.speed < 0) backedUp = true
      actors[0] = { ...actors[0], ...pose, speed: Math.max(0, pose.speed) }
    }
    expect(backedUp).toBe(true)
    expect(actors[0].position.x).toBeLessThan(-.2)
    expect(controller.isPredatorStriking(grouperService.id)).toBe(true)
  })

  it('prunes eaten records and cancels active hunts when services are removed', () => {
    const controller = createPredationController({ random: () => 0 })
    const onStopStrike = vi.fn()
    controller.setEnabled(true)
    const actors = makeActors()
    controller.step(INITIAL_HUNT_COOLDOWN_S, actors, bounds)
    controller.step(0.1, actors, bounds)
    expect(controller.isPredatorStriking('svc-grouper')).toBe(true)

    controller.reconcileServices([grouperService], { onStopStrike })
    expect(onStopStrike).toHaveBeenCalledWith('svc-grouper')
    expect(controller.isPredatorStriking('svc-grouper')).toBe(false)
  })
})
