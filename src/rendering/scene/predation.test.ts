import { describe, expect, it, vi } from 'vitest'
import { FLAGTAIL_GROUPER_ID } from '../../lib/fish'
import type { ServiceConfig } from '../../lib/services'
import type { AxisAlignedBox } from '../../simulation/habitat-navigation'
import { GROUPER_STRIKE_TIMING } from './grouper-strike-clip'
import { fishRenderLength } from './fish-scale'
import {
  INITIAL_HUNT_COOLDOWN_S,
  MIN_SUCTION_SCALE,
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

function makeActors(predPos = { x: 0, y: 0, z: 0 }, preyPos = { x: 0.7, y: 0, z: 0 }): PredationActor[] {
  return [
    { service: grouperService, position: predPos, yaw: Math.PI / 2, pitch: 0, bank: 0, speed: 0.5 },
    { service: preyService, position: preyPos, yaw: 0, pitch: 0, bank: 0, speed: 0.2 },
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

    // Next step within trigger distance initiates the premade strike clip.
    res = controller.step(0.1, actors, bounds, callbacks)
    expect(res.phase).toBe('strike')
    expect(onStartStrike).toHaveBeenCalledWith('svc-grouper')
    expect(controller.isPredatorStriking('svc-grouper')).toBe(true)
    expect(controller.isPreyBeingCaptured('svc-gramma')).toBe(true)

    // Mid-suction shrinks the prey toward MIN_SUCTION_SCALE.
    const midSuctionDt = (GROUPER_STRIKE_TIMING.suctionStartS + GROUPER_STRIKE_TIMING.gulpMomentS) * 0.5
    res = controller.step(midSuctionDt, actors, bounds, callbacks)
    const preyOverride = res.overrides.get('svc-gramma')
    expect(preyOverride).toBeDefined()
    expect(preyOverride!.scale).toBeLessThan(1)
    expect(preyOverride!.scale).toBeGreaterThan(MIN_SUCTION_SCALE)
    expect(controller.isEaten('svc-gramma')).toBe(false)

    // Crossing gulpMomentS marks the prey eaten and emits the record.
    res = controller.step(GROUPER_STRIKE_TIMING.gulpMomentS - midSuctionDt + 0.02, actors, bounds, callbacks)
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

  it('draws prey below the snout into the tilted open jaw before the gulp', () => {
    const controller = createPredationController()
    const actors = makeActors(undefined, { x: -0.48, y: 0.18, z: 0.5 })
    controller.setEnabled(true)
    controller.step(INITIAL_HUNT_COOLDOWN_S, actors, bounds)
    const { overrides } = controller.step(GROUPER_STRIKE_TIMING.gulpMomentS - 0.001, actors, bounds)
    const head = overrides.get(grouperService.id)!
    const prey = overrides.get(preyService.id)!.position
    const forward = (prey.x - head.position.x) * Math.sin(head.yaw) + (prey.z - head.position.z) * Math.cos(head.yaw)
    const up = prey.y - head.position.y
    const length = fishRenderLength(FLAGTAIL_GROUPER_ID)
    // Undo the head pitch to check the capture point in the mesh's frame.
    expect((forward * Math.cos(head.pitch) - up * Math.sin(head.pitch)) / length).toBeCloseTo(0.43, 3)
    expect((forward * Math.sin(head.pitch) + up * Math.cos(head.pitch)) / length).toBeCloseTo(-0.084, 3)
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
