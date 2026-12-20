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

export const INITIAL_HUNT_COOLDOWN_S = 4.5
export const BETWEEN_HUNTS_COOLDOWN_S = 11.0
export const MAX_STALK_SECONDS = 4.8
export const STRIKE_TRIGGER_DISTANCE = 0.85
export const STALK_FALLBACK_TRIGGER_DISTANCE = 1.25
export const STAGING_OFFSET_DISTANCE = 0.68
export const MIN_SUCTION_SCALE = 0.22

export type PredationActor = Readonly<{
  service: ServiceConfig
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
}>

export type PredationPoseOverride = Readonly<{
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  scale: number
}>

export type PredationCallbacks = Readonly<{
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

type ActiveHunt =
  | {
      phase: 'stalk'
      predatorId: string
      preyId: string
      elapsed: number
    }
  | {
      phase: 'strike'
      predatorId: string
      preyId: string
      elapsed: number
      gulped: boolean
      startPredPos: Vec3
      preyAtStrike: PredationActor
      strikeYaw: number
      strikePitch: number
      mouthOffset: number
      mouthDrop: number
    }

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

function clampToBounds(pos: Vec3, bounds: AxisAlignedBox, margin = 0.28): Vec3 {
  return {
    x: clamp(pos.x, bounds.min.x + margin, bounds.max.x - margin),
    y: clamp(pos.y, bounds.min.y + margin * 0.7, bounds.max.y - margin * 0.7),
    z: clamp(pos.z, bounds.min.z + margin * 0.6, bounds.max.z - margin * 0.6),
  }
}

function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

export function createPredationController(): PredationController {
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

      // Start a new hunt when cooldown expires.
      if (!activeHunt) {
        const predators = actors.filter(actor => isPredatorSpecies(actor.service.fishId))
        const preyCandidates = actors.filter(
          actor => isPredationPreySpecies(actor.service.fishId) && !eatenRecords.has(actor.service.id),
        )
        if (predators.length === 0 || preyCandidates.length === 0) {
          return { overrides, phase: 'cooldown' }
        }
        cooldownRemaining = Math.max(0, cooldownRemaining - dtSeconds)
        if (cooldownRemaining > 0) {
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
        activeHunt = {
          phase: 'stalk',
          predatorId: bestPair.predator.service.id,
          preyId: bestPair.prey.service.id,
          elapsed: 0,
        }
      }

      const predator = byId.get(activeHunt.predatorId)
      // The scene drops eaten fish from the actor list immediately. The
      // grouper still owns its coast and swallowing animation after the gulp.
      const swallowedPrey = activeHunt.phase === 'strike' && activeHunt.gulped ? activeHunt.preyAtStrike : undefined
      const prey = swallowedPrey ?? byId.get(activeHunt.preyId)
      if (!predator || !prey || (!swallowedPrey && eatenRecords.has(activeHunt.preyId))) {
        cancelHunt(callbacks)
        cooldownRemaining = BETWEEN_HUNTS_COOLDOWN_S * 0.5
        return { overrides, phase: 'cooldown' }
      }

      if (activeHunt.phase === 'stalk') {
        activeHunt.elapsed += dtSeconds
        const dx = prey.position.x - predator.position.x
        const dy = prey.position.y - predator.position.y
        const dz = prey.position.z - predator.position.z
        const dist = Math.hypot(dx, dy, dz)
        const horiz = Math.hypot(dx, dz)
        const targetYaw = horiz > 1e-4 ? Math.atan2(dx, dz) : predator.yaw
        const targetPitch = Math.atan2(-dy, Math.max(0.05, horiz)) * 0.65

        const dirX = dist > 1e-4 ? dx / dist : Math.sin(targetYaw)
        const dirY = dist > 1e-4 ? dy / dist : 0
        const dirZ = dist > 1e-4 ? dz / dist : Math.cos(targetYaw)

        const stagingDist = Math.max(0.15, dist - STAGING_OFFSET_DISTANCE)
        const stalkSpeed = clamp(0.75 + stagingDist * 0.85, 0.72, 1.95)
        const stepLen = Math.min(stalkSpeed * dtSeconds, Math.max(0, dist - STAGING_OFFSET_DISTANCE * 0.65))
        const nextPos = clampToBounds({
          x: predator.position.x + dirX * stepLen,
          y: predator.position.y + dirY * stepLen,
          z: predator.position.z + dirZ * stepLen,
        }, bounds)
        const nextYaw = lerpAngle(predator.yaw, targetYaw, dtSeconds * 6.5)
        const nextPitch = predator.pitch + (targetPitch - predator.pitch) * clamp(dtSeconds * 5.5, 0, 1)

        overrides.set(predator.service.id, {
          position: nextPos,
          yaw: nextYaw,
          pitch: nextPitch,
          bank: 0,
          speed: stalkSpeed,
          scale: 1,
        })

        const newDist = distance3(nextPos, prey.position)
        const canTrigger =
          newDist <= STRIKE_TRIGGER_DISTANCE
          || (activeHunt.elapsed >= MAX_STALK_SECONDS && newDist <= STALK_FALLBACK_TRIGGER_DISTANCE)

        if (canTrigger) {
          const sdx = prey.position.x - nextPos.x
          const sdy = prey.position.y - nextPos.y
          const sdz = prey.position.z - nextPos.z
          const shoriz = Math.hypot(sdx, sdz)
          // Frame 20 of the strike puts the open mouth below the swim axis.
          // Aim through the gape, with the final suction point just inside it.
          const length = fishRenderLength(predator.service.fishId)
          const mouthOffset = length * 0.43
          const mouthDrop = length * 0.084
          activeHunt = {
            phase: 'strike',
            predatorId: predator.service.id,
            preyId: prey.service.id,
            elapsed: 0,
            gulped: false,
            startPredPos: nextPos,
            preyAtStrike: { ...prey, position: { ...prey.position } },
            strikeYaw: shoriz > 1e-4 ? Math.atan2(sdx, sdz) : nextYaw,
            strikePitch: clamp(Math.atan2(-sdy - mouthDrop, Math.max(0.05, shoriz)), -0.55, 0.55),
            mouthOffset,
            mouthDrop,
          }
          callbacks?.onStartStrike?.(predator.service.id)
        } else if (activeHunt.elapsed >= MAX_STALK_SECONDS + 2.5) {
          cancelHunt(callbacks)
          cooldownRemaining = BETWEEN_HUNTS_COOLDOWN_S * 0.5
          return { overrides, phase: 'cooldown' }
        }
        return { overrides, phase: 'stalk' }
      }

      // Active strike phase driven by premade clip timing.
      activeHunt.elapsed += dtSeconds
      const { lungeStartS, suctionStartS, gulpMomentS, durationS } = GROUPER_STRIKE_TIMING
      const startPreyPos = activeHunt.preyAtStrike.position
      const t = activeHunt.elapsed
      const fx = Math.sin(activeHunt.strikeYaw) * Math.cos(activeHunt.strikePitch)
      const fy = -Math.sin(activeHunt.strikePitch)
      const fz = Math.cos(activeHunt.strikeYaw) * Math.cos(activeHunt.strikePitch)

      const lungeDist = Math.max(
        0.18,
        Math.min(
          0.95,
          distance3(activeHunt.startPredPos, startPreyPos) - activeHunt.mouthOffset,
        ),
      )

      let predPos: Vec3
      let predSpeed = 0.25
      if (t < lungeStartS) {
        // Brief S-coil anticipation slightly pulled back along heading.
        const coilT = smoothstep01(t / Math.max(0.01, lungeStartS))
        const pullback = -0.06 * coilT
        predPos = clampToBounds({
          x: activeHunt.startPredPos.x + fx * pullback,
          y: activeHunt.startPredPos.y + fy * pullback,
          z: activeHunt.startPredPos.z + fz * pullback,
        }, bounds)
        predSpeed = 0.15
      } else if (t < gulpMomentS) {
        const lungeT = smoothstep01((t - lungeStartS) / Math.max(0.01, gulpMomentS - lungeStartS))
        const travel = -0.06 * (1 - lungeT) + lungeDist * lungeT
        predPos = clampToBounds({
          x: activeHunt.startPredPos.x + fx * travel,
          y: activeHunt.startPredPos.y + fy * travel,
          z: activeHunt.startPredPos.z + fz * travel,
        }, bounds)
        predSpeed = 2.6
      } else {
        // Gentle forward coast during the 3 swallowing gulps.
        const coastT = smoothstep01((t - gulpMomentS) / Math.max(0.01, durationS - gulpMomentS))
        const travel = lungeDist + 0.16 * coastT
        predPos = clampToBounds({
          x: activeHunt.startPredPos.x + fx * travel,
          y: activeHunt.startPredPos.y + fy * travel,
          z: activeHunt.startPredPos.z + fz * travel,
        }, bounds)
        predSpeed = 0.22 * (1 - coastT * 0.7)
      }

      overrides.set(predator.service.id, {
        position: predPos,
        yaw: activeHunt.strikeYaw,
        pitch: activeHunt.strikePitch * (1 - 0.65 * smoothstep01((t - gulpMomentS) / 0.35)),
        bank: 0,
        speed: predSpeed,
        scale: 1,
      })

      // Buccal suction pulls the prey into the open grouper mouth and shrinks it before the gulp.
      if (!activeHunt.gulped && t < gulpMomentS) {
        // Transform local down through the same yaw and pitch as the fish.
        const drop = activeHunt.mouthDrop
        const horizontalDrop = drop * Math.sin(activeHunt.strikePitch)
        const mouthPos: Vec3 = {
          x: predPos.x + fx * activeHunt.mouthOffset - Math.sin(activeHunt.strikeYaw) * horizontalDrop,
          y: predPos.y + fy * activeHunt.mouthOffset - Math.cos(activeHunt.strikePitch) * drop,
          z: predPos.z + fz * activeHunt.mouthOffset - Math.cos(activeHunt.strikeYaw) * horizontalDrop,
        }
        if (t >= suctionStartS) {
          const suctionT = smoothstep01((t - suctionStartS) / Math.max(0.01, gulpMomentS - suctionStartS))
          overrides.set(prey.service.id, {
            position: {
              x: startPreyPos.x + (mouthPos.x - startPreyPos.x) * suctionT,
              y: startPreyPos.y + (mouthPos.y - startPreyPos.y) * suctionT,
              z: startPreyPos.z + (mouthPos.z - startPreyPos.z) * suctionT,
            },
            yaw: prey.yaw,
            pitch: prey.pitch,
            bank: prey.bank,
            speed: prey.speed,
            scale: 1 - (1 - MIN_SUCTION_SCALE) * suctionT,
          })
        } else {
          overrides.set(prey.service.id, {
            position: startPreyPos,
            yaw: prey.yaw,
            pitch: prey.pitch,
            bank: prey.bank,
            speed: 0.1,
            scale: 1,
          })
        }
      }

      if (!activeHunt.gulped && t >= gulpMomentS) {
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

      if (t >= durationS) {
        activeHunt = undefined
        cooldownRemaining = BETWEEN_HUNTS_COOLDOWN_S
        return { overrides, phase: 'cooldown' }
      }

      return { overrides, phase: 'strike' }
    },

    isEaten(serviceId: string): boolean {
      return eatenRecords.has(serviceId)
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
