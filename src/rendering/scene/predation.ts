import type { ServiceConfig } from '../../lib/services'
import {
  formatEatenDomain,
  isPredationPreySpecies,
  isPredatorSpecies,
  type EatenServiceRecord,
} from '../../lib/predation-settings'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { fishRenderLength } from './fish-scale'
import { GROUPER_STRIKE_TIMING } from './grouper-strike-clip'

export const HUNT_CHECK_INTERVAL_S = 45
export const HUNT_TRIGGER_CHANCE = 0.5
export const INITIAL_HUNT_COOLDOWN_S = HUNT_CHECK_INTERVAL_S
export const BETWEEN_HUNTS_COOLDOWN_S = HUNT_CHECK_INTERVAL_S
export const MAX_STALK_SECONDS = 9

export type PredationActor = Readonly<{
  service: ServiceConfig
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
}>

export type PredationPoseOverride = Omit<PredationActor, 'service'>

export type PredationCallbacks = Readonly<{
  canSwim?: (serviceId: string, end: Vec3) => boolean
  onStartStrike?: (predatorServiceId: string) => void
  onStopStrike?: (predatorServiceId: string) => void
  onPreyEaten?: (record: EatenServiceRecord) => void
  onEatenChange?: (records: readonly EatenServiceRecord[]) => void
  nowMs?: () => number
}>

export type PredationStepResult = Readonly<{
  overrides: ReadonlyMap<string, PredationPoseOverride>
  phase: 'disabled' | 'cooldown' | 'stalk' | 'strike'
}>

type Strike = {
  phase: 'strike'
  predatorId: string
  preyId: string
  elapsed: number
  gulped: boolean
  start: PredationPoseOverride
  preyAtStrike: PredationActor
  yaw: number
  pitch: number
  ramDistance: number
  length: number
}

type ActiveHunt = Strike | {
  phase: 'stalk'
  predatorId: string
  preyId: string
  elapsed: number
  velocity: number
}

export type PredationControllerOptions = Readonly<{
  /** Uniform random source in `[0, 1)`; defaults to `Math.random`. */
  random?: () => number
}>

export type PredationController = Readonly<{
  setEnabled(enabled: boolean, callbacks?: PredationCallbacks): void
  isEnabled(): boolean
  restockAll(callbacks?: PredationCallbacks): readonly string[]
  reconcileServices(services: readonly ServiceConfig[], callbacks?: PredationCallbacks): void
  step(
    dtSeconds: number,
    actors: readonly PredationActor[],
    bounds: AxisAlignedBox,
    callbacks?: PredationCallbacks,
  ): PredationStepResult
  isEaten(serviceId: string): boolean
  isHunting(serviceId: string): boolean
  isPredatorStriking(serviceId: string): boolean
  isPreyBeingCaptured(serviceId: string): boolean
  getEatenRecords(): readonly EatenServiceRecord[]
}>

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function smoothstep01(t: number): number {
  const c = clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

function wrapAngle(angle: number): number {
  let a = angle
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

function lerpAngle(from: number, to: number, alpha: number): number {
  return wrapAngle(from + wrapAngle(to - from) * clamp(alpha, 0, 1))
}

function advance(pos: Vec3, yaw: number, pitch: number, distance: number, drop = 0): Vec3 {
  const horizontal = distance * Math.cos(pitch) - drop * Math.sin(pitch)
  return {
    x: pos.x + Math.sin(yaw) * horizontal,
    y: pos.y - distance * Math.sin(pitch) - drop * Math.cos(pitch),
    z: pos.z + Math.cos(yaw) * horizontal,
  }
}

function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

function inWater(p: Vec3, bounds: AxisAlignedBox): boolean {
  return p.x >= bounds.min.x && p.x <= bounds.max.x && p.y >= bounds.min.y && p.y <= bounds.max.y
    && p.z >= bounds.min.z && p.z <= bounds.max.z
}

// Positions in body lengths measured between the two lip rims of the
// packed rig at frame 10. The skull rises as the lower jaw swings down.
const LIP_OFFSET = .488
const LIP_DROP = .033
const { lungeStartS, suctionStartS, captureS, gulpMomentS, durationS } = GROUPER_STRIKE_TIMING

function aim(from: Vec3, target: Vec3, length: number) {
  const dx = target.x - from.x, dy = target.y - from.y, dz = target.z - from.z
  const range = Math.hypot(dx, dy, dz)
  const drop = length * LIP_DROP
  return {
    range,
    yaw: Math.atan2(dx, dz),
    pitch: -Math.atan2(dy, Math.hypot(dx, dz)) - Math.asin(Math.min(1, drop / Math.max(range, drop))),
    ramDistance: Math.sqrt(Math.max(0, range * range - drop * drop)) - length * LIP_OFFSET,
  }
}

// Predict the short free run of a moving target. Preserve its heading
// through the wind-up, with a last small escape kick as the tail fires.
function preyRun(prey: PredationActor, t: number) {
  const run = clamp(prey.speed, 0, .68) * t
  const kick = .1 * fishRenderLength(prey.service.fishId) * smoothstep01((t - lungeStartS) / (captureS - lungeStartS))
  return advance(prey.position, prey.yaw, prey.pitch, run + kick)
}

function stalk(predator: PredationActor, prey: PredationActor, target: Vec3, velocity: number, length: number, dt: number): PredationPoseOverride {
  const goal = aim(predator.position, target, length)
  // Turn first. Even when the chosen fish starts behind us every metre
  // of travel follows the grouper's actual heading.
  const yawError = wrapAngle(goal.yaw - predator.yaw)
  const turn = clamp(yawError * (1 - Math.exp(-6 * dt)), -1.85 * dt, 1.85 * dt)
  const yaw = predator.yaw + turn
  const pitchError = clamp(goal.pitch, -.98, .98) - predator.pitch
  const pitch = predator.pitch + clamp(pitchError * (1 - Math.exp(-5 * dt)), -1.18 * dt, 1.18 * dt)
  const alignment = Math.max(0, Math.cos(yawError) * Math.cos(pitchError))
  // A crossing fish can end up inside the launch distance. Scull back
  // while facing it, and leave room for both its tail and our follow-through.
  const clearance = Math.min(goal.range / length, distance3(predator.position, prey.position) / length + .09)
  const close = smoothstep01((clearance - .79) / .2)
  const back = smoothstep01((.8 - clearance) / .18)
  const approach = clamp(.3 + (goal.range / length - .8) * .88, .22, 1.15)
  const wanted = length * (approach * close - .245 * back) * alignment * alignment
  const speed = velocity + (wanted - velocity) * (1 - Math.exp(-dt * 5))
  const bank = predator.bank + (clamp(-turn / dt * .11, -.16, .16) - predator.bank) * (1 - Math.exp(-6 * dt))
  return { position: advance(predator.position, yaw, pitch, speed * dt), yaw, pitch, bank, speed }
}

// Integrated velocity, continuous through the preload, ram and braking
// stroke. The centre of the prey crosses the lip plane at captureS. The
// grouper keeps moving after contact instead of braking at the target.
function ram(hunt: Strike, t: number) {
  const { start, length, ramDistance } = hunt
  const creep = Math.min(start.speed, .1 * length)
  const preload = (start.speed + creep) * .5 * lungeStartS
  if (t < lungeStartS) {
    const speed = start.speed + (creep - start.speed) * t / lungeStartS
    return { travel: (start.speed + speed) * .5 * t, speed }
  }
  const interval = captureS - lungeStartS
  const gain = ((ramDistance - preload) / interval - creep) * Math.PI / 2
  if (t < captureS) {
    const u = (t - lungeStartS) / interval
    const phase = Math.PI * .5 * u
    const travel = preload + interval * (creep * u + gain * (1 - Math.cos(phase)) * 2 / Math.PI)
    return { travel, speed: creep + gain * Math.sin(phase) }
  }
  const coast = .068 * length
  const brake = 10
  const elapsed = t - captureS
  const decay = Math.exp(-brake * elapsed)
  const excess = creep + gain - coast
  const travel = ramDistance + coast * elapsed + excess * (1 - decay) / brake
  return { travel, speed: coast + excess * decay }
}

function strikePose(hunt: Strike, t: number): PredationPoseOverride {
  const { start, yaw, pitch } = hunt
  const { travel, speed } = ram(hunt, t)
  const align = smoothstep01(t / lungeStartS)
  const settle = smoothstep01((t - gulpMomentS) / .72)
  return {
    position: advance(start.position, yaw, pitch, travel),
    yaw: lerpAngle(start.yaw, yaw, align),
    pitch: start.pitch + (pitch - start.pitch) * align - pitch * .74 * settle,
    bank: start.bank * (1 - align),
    speed,
  }
}

function preyPose(hunt: Strike, predator: PredationPoseOverride, t: number): PredationPoseOverride {
  const { preyAtStrike: prey, yaw, pitch, length } = hunt
  const backwards = Math.cos(prey.yaw - yaw) < 0
  const lineUp = smoothstep01((t - lungeStartS) / (captureS - lungeStartS))
  const run = preyRun(prey, t)
  const draw = smoothstep01((t - captureS) / (gulpMomentS - captureS))
  // Let the advancing mouth occlude the full-sized prey. Finish inside
  // the throat only after it has crossed the lips, with no scale animation.
  const inside = advance(predator.position, yaw, pitch, length * .275, length * LIP_DROP)
  return {
    position: {
      x: run.x + (inside.x - run.x) * draw,
      y: run.y + (inside.y - run.y) * draw,
      z: run.z + (inside.z - run.z) * draw,
    },
    yaw: lerpAngle(prey.yaw, backwards ? yaw + Math.PI : yaw, lineUp),
    pitch: prey.pitch + ((backwards ? -pitch : pitch) - prey.pitch) * lineUp,
    bank: prey.bank * (1 - lineUp),
    speed: prey.speed + .38 * smoothstep01((t - lungeStartS) / (suctionStartS - lungeStartS)),
  }
}

export function createPredationController(options?: PredationControllerOptions): PredationController {
  const random = options?.random ?? Math.random
  let enabled = false
  let cooldownRemaining = INITIAL_HUNT_COOLDOWN_S
  let activeHunt: ActiveHunt | undefined
  const eatenRecords = new Map<string, EatenServiceRecord>()

  function emitEaten(callbacks?: PredationCallbacks): void {
    callbacks?.onEatenChange?.([...eatenRecords.values()])
  }

  function cancelHunt(callbacks?: PredationCallbacks): void {
    if (!activeHunt) return
    const prev = activeHunt
    activeHunt = undefined
    if (prev.phase === 'strike') {
      callbacks?.onStopStrike?.(prev.predatorId)
    }
  }

  function restockAll(callbacks?: PredationCallbacks): readonly string[] {
    cancelHunt(callbacks)
    cooldownRemaining = INITIAL_HUNT_COOLDOWN_S
    const restoredIds = [...eatenRecords.keys()]
    if (restoredIds.length > 0) {
      eatenRecords.clear()
      emitEaten(callbacks)
    }
    return restoredIds
  }

  return Object.freeze({
    setEnabled(nextEnabled: boolean, callbacks?: PredationCallbacks): void {
      if (nextEnabled === enabled) return
      enabled = nextEnabled
      if (!enabled) {
        restockAll(callbacks)
      } else {
        cancelHunt(callbacks)
        cooldownRemaining = INITIAL_HUNT_COOLDOWN_S
      }
    },

    isEnabled(): boolean {
      return enabled
    },

    restockAll,

    reconcileServices(services: readonly ServiceConfig[], callbacks?: PredationCallbacks): void {
      const validIds = new Set(services.map(service => service.id))
      let removedAny = false
      for (const id of [...eatenRecords.keys()]) {
        if (!validIds.has(id)) {
          eatenRecords.delete(id)
          removedAny = true
        }
      }
      if (activeHunt && (!validIds.has(activeHunt.predatorId) || !validIds.has(activeHunt.preyId))) {
        cancelHunt(callbacks)
        cooldownRemaining = INITIAL_HUNT_COOLDOWN_S
      }
      if (removedAny) emitEaten(callbacks)
    },

    step(
      dtSeconds: number,
      actors: readonly PredationActor[],
      bounds: AxisAlignedBox,
      callbacks?: PredationCallbacks,
    ): PredationStepResult {
      const overrides = new Map<string, PredationPoseOverride>()
      if (!enabled || !Number.isFinite(dtSeconds) || dtSeconds <= 0) {
        return { overrides, phase: enabled ? (activeHunt?.phase ?? 'cooldown') : 'disabled' }
      }

      const byId = new Map(actors.map(actor => [actor.service.id, actor]))

      // Check for a new hunt once each cooldown interval elapses.
      if (!activeHunt) {
        const predators = actors.filter(actor => isPredatorSpecies(actor.service.fishId))
        const preyCandidates = actors.filter(
          actor => isPredationPreySpecies(actor.service.fishId) && !eatenRecords.has(actor.service.id),
        )
        if (predators.length === 0 || preyCandidates.length === 0) {
          return { overrides, phase: 'cooldown' }
        }
        cooldownRemaining = Math.max(0, cooldownRemaining - dtSeconds)
        if (cooldownRemaining > 1e-9) {
          return { overrides, phase: 'cooldown' }
        }
        let bestPair: { predator: PredationActor; prey: PredationActor; dist: number } | undefined
        for (const predator of predators) {
          for (const prey of preyCandidates) {
            const dist = distance3(predator.position, prey.position)
            if (!bestPair || dist < bestPair.dist) {
              bestPair = { predator, prey, dist }
            }
          }
        }
        if (!bestPair) return { overrides, phase: 'cooldown' }
        if (!(random() < HUNT_TRIGGER_CHANCE)) {
          cooldownRemaining = HUNT_CHECK_INTERVAL_S
          return { overrides, phase: 'cooldown' }
        }
        activeHunt = {
          phase: 'stalk',
          predatorId: bestPair.predator.service.id,
          preyId: bestPair.prey.service.id,
          elapsed: 0,
          velocity: bestPair.predator.speed,
        }
        // The school already advanced both fish on this step.
        return { overrides, phase: 'stalk' }
      }

      const predator = byId.get(activeHunt.predatorId)
      // The scene drops eaten fish from the actor list immediately. The
      // grouper still owns its coast and swallowing animation after the gulp.
      const swallowedPrey = activeHunt.phase === 'strike' && activeHunt.gulped ? activeHunt.preyAtStrike : undefined
      const prey = swallowedPrey ?? byId.get(activeHunt.preyId)
      if (!predator || !prey || (!swallowedPrey && eatenRecords.has(activeHunt.preyId))) {
        cancelHunt(callbacks)
        cooldownRemaining = BETWEEN_HUNTS_COOLDOWN_S
        return { overrides, phase: 'cooldown' }
      }

      if (activeHunt.phase === 'stalk') {
        const id = predator.service.id
        const length = fishRenderLength(predator.service.fishId)
        const target = preyRun(prey, captureS)
        const next = stalk(predator, prey, target, activeHunt.velocity, length, dtSeconds)
        activeHunt.velocity = next.speed
        const clear = (p: Vec3) => inWater(p, bounds) && (callbacks?.canSwim?.(id, p) ?? true)
        activeHunt.elapsed += dtSeconds
        if (!clear(next.position) || activeHunt.elapsed > MAX_STALK_SECONDS) {
          cancelHunt(callbacks)
          cooldownRemaining = BETWEEN_HUNTS_COOLDOWN_S
          return { overrides, phase: 'cooldown' }
        }
        overrides.set(id, next)
        const goal = aim(next.position, target, length)
        const aligned = Math.abs(wrapAngle(goal.yaw - next.yaw)) < .09 && Math.abs(goal.pitch - next.pitch) < .09
        const room = distance3(next.position, prey.position) > .64 * length
        if (aligned && room && goal.range > .73 * length && goal.range <= .86 * length && inWater(target, bounds)) {
          const strike: Strike = {
            phase: 'strike', predatorId: id, preyId: prey.service.id, elapsed: 0, gulped: false,
            start: { ...next, speed: Math.max(0, next.speed) },
            yaw: goal.yaw, pitch: goal.pitch, ramDistance: goal.ramDistance, length,
            preyAtStrike: { ...prey, position: { ...prey.position } },
          }
          // Test the entire straight ram and coast against the same rock
          // and glass clearance used by ordinary swimming before committing.
          if (clear(strikePose(strike, durationS).position) && (callbacks?.canSwim?.(strike.preyId, target) ?? true)) {
            activeHunt = strike
            callbacks?.onStartStrike?.(id)
          }
        }
        return { overrides, phase: 'stalk' }
      }

      activeHunt.elapsed = Math.min(durationS, activeHunt.elapsed + dtSeconds)
      // Snap exact event boundaries after repeated 1/60 s additions.
      const t = activeHunt.elapsed
      const pose = strikePose(activeHunt, t)
      overrides.set(predator.service.id, pose)
      if (!activeHunt.gulped && t < gulpMomentS - 1e-9) {
        overrides.set(prey.service.id, preyPose(activeHunt, pose, t))
      } else if (!activeHunt.gulped) {
        activeHunt.gulped = true
        const record: EatenServiceRecord = Object.freeze({
          serviceId: prey.service.id,
          serviceName: prey.service.name,
          url: prey.service.url,
          domain: formatEatenDomain(prey.service.url, prey.service.name),
          preySpeciesId: prey.service.fishId,
          predatorServiceId: predator.service.id,
          predatorName: predator.service.name,
          eatenAtMs: callbacks?.nowMs?.() ?? Date.now(),
        })
        eatenRecords.set(record.serviceId, record)
        callbacks?.onPreyEaten?.(record)
        emitEaten(callbacks)
      }

      if (t >= durationS - 1e-9) {
        activeHunt = undefined
        cooldownRemaining = BETWEEN_HUNTS_COOLDOWN_S
        return { overrides, phase: 'cooldown' }
      }

      return { overrides, phase: 'strike' }
    },

    isEaten(serviceId: string): boolean {
      return eatenRecords.has(serviceId)
    },

    isHunting(serviceId: string): boolean {
      return activeHunt?.predatorId === serviceId
    },

    isPredatorStriking(serviceId: string): boolean {
      return activeHunt?.phase === 'strike' && activeHunt.predatorId === serviceId
    },

    isPreyBeingCaptured(serviceId: string): boolean {
      return activeHunt?.phase === 'strike' && activeHunt.preyId === serviceId && !activeHunt.gulped
    },

    getEatenRecords(): readonly EatenServiceRecord[] {
      return [...eatenRecords.values()]
    },
  })
}
