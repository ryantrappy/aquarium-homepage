import { describe, expect, it, vi } from 'vitest'
import { FLAGTAIL_GROUPER_ID } from '../../lib/fish'
import type { ServiceConfig } from '../../lib/services'
import type { AxisAlignedBox } from '../../simulation/habitat-navigation'
import { GROUPER_STRIKE_TIMING } from './grouper-strike-clip'
import { fishRenderLength } from './fish-scale'
import {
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

describe('predation choreography controller (AQ-151)', () => {
  it('stays inert when disabled and never targets non-prey species', () => {
    const controller = createPredationController()
    const onStartStrike = vi.fn()
    const actors = [
      { service: grouperService, position: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, bank: 0, speed: 0 },
      { service: tangService, position: { x: 0.3, y: 0, z: 0 }, yaw: 0, pitch: 0, bank: 0, speed: 0 },
    ]
    const disabledStep = controller.step(10, actors, bounds, { onStartStrike })
    expect(disabledStep.phase).toBe('disabled')
    expect(onStartStrike).not.toHaveBeenCalled()

    controller.setEnabled(true)
    const noPreyStep = controller.step(10, actors, bounds, { onStartStrike })
    expect(noPreyStep.phase).toBe('cooldown')
    expect(onStartStrike).not.toHaveBeenCalled()
    expect(controller.getEatenRecords()).toHaveLength(0)
  })

  it('completes cooldown -> stalk -> strike -> suction -> gulp and restores on disable/restock', () => {
    const controller = createPredationController()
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
    const controller = createPredationController()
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
    const controller = createPredationController()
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
    const controller = createPredationController()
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
    const controller = createPredationController()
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
