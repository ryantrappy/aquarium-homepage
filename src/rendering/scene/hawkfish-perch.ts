import type { BehaviorState } from '../../lib/fish-behavior'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { seedForId } from './motion'
import { reefFreshLocalToWorld } from './reef-fresh'

export const LONGNOSE_HAWKFISH_SPECIES_ID = 'longnose-hawkfish' as const

export type HawkfishPerchPhase = 'perched' | 'hop'

export type HawkfishPerchSite = Readonly<{
  id: string
  position: Vec3
  /** Default broadside lookout yaw while perched on the coral crest. */
  lookoutYaw: number
}>

export type HawkfishActor = Readonly<{
  id: string
  speciesId: string
  position: Vec3
  yaw: number
  speed: number
  stopped: boolean
  startled: boolean
}>

export type HawkfishPoseOverride = Readonly<{
  phase: HawkfishPerchPhase
  perchId: string
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  effortMultiplier: number
  behaviorState: BehaviorState
}>

export type HawkfishPerchSnapshot = Readonly<{
  hawks: readonly Readonly<{
    id: string
    phase: HawkfishPerchPhase
    perchId: string
    nextPerchId: string
    position: Vec3
    dwellRemainingSeconds: number
  }>[]
}>

type HawkfishRuntimeState = {
  readonly id: string
  perchIndex: number
  nextPerchIndex: number
  phase: HawkfishPerchPhase
  dwellRemaining: number
  hopElapsed: number
  hopDuration: number
  hopStartPos: Vec3
  hopEndPos: Vec3
  hopCount: number
  scanClock: number
}

// High coral-crest & arch-bridge vantage perches in reef-fresh local coordinates.
// Elevated cleanly above the branching SPS & plating corals so the red-and-white
// plaid Longnose hawkfish silhouette reads unmistakably from both viewports.
const REEF_FRESH_PERCH_LOCALS: readonly Readonly<{ id: string; local: Vec3; yaw: number }>[] = Object.freeze([
  { id: 'crest-arch-center', local: { x: -0.04, y: 0.84, z: 0.16 }, yaw: 1.18 },
  { id: 'crest-left-plate', local: { x: -0.94, y: 0.80, z: 0.42 }, yaw: 1.24 },
  { id: 'crest-right-acropora', local: { x: 0.90, y: 0.84, z: 0.26 }, yaw: -1.22 },
  { id: 'crest-mid-right-ridge', local: { x: 0.54, y: 0.68, z: 0.36 }, yaw: -1.16 },
])

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

function deterministicUnit(seed: number): number {
  let h = seed >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function resolveHawkfishPerchSites(
  narrow: boolean,
  waterBounds: AxisAlignedBox,
): HawkfishPerchSite[] {
  const minX = waterBounds.min.x + 0.34
  const maxX = waterBounds.max.x - 0.34
  const minY = waterBounds.min.y + 0.48
  const maxY = waterBounds.max.y - 0.34
  const minZ = waterBounds.min.z + 0.45
  const maxZ = waterBounds.max.z - 0.35

  return REEF_FRESH_PERCH_LOCALS.map(spec => {
    const world = reefFreshLocalToWorld(spec.local, narrow)
    return {
      id: spec.id,
      position: {
        x: clamp(world.x, minX, maxX),
        y: clamp(world.y, minY, maxY),
        z: clamp(world.z, minZ, maxZ),
      },
      lookoutYaw: spec.yaw,
    }
  })
}

export type HawkfishPerchController = {
  syncHawks(hawkIds: readonly string[], narrow: boolean, waterBounds: AxisAlignedBox): readonly HawkfishPerchSite[]
  notifyGlassTap(worldPoint: Vec3): void
  triggerHop(hawkId?: string): boolean
  step(
    dtSeconds: number,
    actors: readonly HawkfishActor[],
    options: Readonly<{ paused: boolean; reducedMotion: boolean }>,
  ): ReadonlyMap<string, HawkfishPoseOverride>
  isControlled(actorId: string): boolean
  getSnapshot(): HawkfishPerchSnapshot
  dispose(): void
}

export function createHawkfishPerchController(): HawkfishPerchController {
  let sites: HawkfishPerchSite[] = []
  const hawks = new Map<string, HawkfishRuntimeState>()
  const controlledIds = new Set<string>()

  function nextPerchFor(state: HawkfishRuntimeState): number {
    if (sites.length <= 1) return 0
    const step = 1 + Math.floor(deterministicUnit(seedForId(state.id) + state.hopCount * 997 + 17) * (sites.length - 1))
    return (state.perchIndex + step) % sites.length
  }

  function startHop(state: HawkfishRuntimeState, fromPos: Vec3): void {
    if (sites.length <= 1) return
    const nextIdx = nextPerchFor(state)
    const dest = sites[nextIdx]!
    const dist = Math.hypot(dest.position.x - fromPos.x, dest.position.y - fromPos.y, dest.position.z - fromPos.z)
    state.phase = 'hop'
    state.nextPerchIndex = nextIdx
    state.hopStartPos = { ...fromPos }
    state.hopEndPos = { ...dest.position }
    state.hopElapsed = 0
    state.hopDuration = clamp(0.65 + dist * 0.24, 0.72, 1.45)
    state.hopCount++
  }

  return {
    syncHawks(hawkIds, narrow, waterBounds) {
      sites = resolveHawkfishPerchSites(narrow, waterBounds)
      const nextSet = new Set(hawkIds)
      for (const id of [...hawks.keys()]) {
        if (!nextSet.has(id)) hawks.delete(id)
      }
      hawkIds.forEach((id, idx) => {
        const existing = hawks.get(id)
        const clampedIdx = sites.length > 0 ? idx % sites.length : 0
        if (existing) {
          existing.perchIndex = existing.perchIndex % Math.max(1, sites.length)
          existing.nextPerchIndex = existing.nextPerchIndex % Math.max(1, sites.length)
          const sitePos = sites[existing.perchIndex]?.position ?? existing.hopEndPos
          existing.hopStartPos = { ...sitePos }
          existing.hopEndPos = { ...sitePos }
          existing.phase = 'perched'
        } else {
          const site = sites[clampedIdx]!
          const dwell = 5.2 + deterministicUnit(seedForId(id) ^ 0x4a77) * 3.4
          hawks.set(id, {
            id,
            perchIndex: clampedIdx,
            nextPerchIndex: clampedIdx,
            phase: 'perched',
            dwellRemaining: dwell,
            hopElapsed: 0,
            hopDuration: 0.95,
            hopStartPos: { ...site.position },
            hopEndPos: { ...site.position },
            hopCount: 0,
            scanClock: deterministicUnit(seedForId(id)) * Math.PI * 2,
          })
        }
      })
      return sites
    },

    notifyGlassTap(worldPoint) {
      if (sites.length <= 1) return
      for (const state of hawks.values()) {
        const curPos = sites[state.perchIndex]?.position
        if (!curPos) continue
        if (Math.hypot(worldPoint.x - curPos.x, worldPoint.z - curPos.z) <= 3.0) {
          if (state.phase === 'perched') {
            startHop(state, curPos)
          }
        }
      }
    },

    triggerHop(hawkId) {
      if (sites.length <= 1) return false
      let triggered = false
      for (const state of hawks.values()) {
        if (hawkId && state.id !== hawkId) continue
        const curPos = sites[state.perchIndex]?.position
        if (!curPos) continue
        startHop(state, curPos)
        triggered = true
      }
      return triggered
    },

    step(dtSeconds, actors, options) {
      const overrides = new Map<string, HawkfishPoseOverride>()
      controlledIds.clear()
      if (hawks.size === 0 || sites.length === 0) return overrides

      const dt = options.paused ? 0 : Math.max(0, dtSeconds)
      const actorById = new Map(actors.map(a => [a.id, a]))

      for (const state of hawks.values()) {
        const actor = actorById.get(state.id)
        if (!actor || actor.stopped) continue
        const curSite = sites[state.perchIndex]!

        if (options.reducedMotion) {
          state.phase = 'perched'
          overrides.set(state.id, {
            phase: 'perched',
            perchId: curSite.id,
            position: { ...curSite.position },
            yaw: curSite.lookoutYaw,
            pitch: -0.16,
            bank: 0,
            speed: 0,
            effortMultiplier: 0.45,
            behaviorState: 'idle',
          })
          controlledIds.add(state.id)
          continue
        }

        if (actor.startled && state.phase === 'perched' && dt > 0) {
          startHop(state, curSite.position)
        }

        if (state.phase === 'perched') {
          if (dt > 0) {
            state.scanClock += dt
            state.dwellRemaining -= dt
            if (state.dwellRemaining <= 0 && sites.length > 1) {
              startHop(state, curSite.position)
            }
          }
        }

        if (state.phase === 'hop') {
          if (dt > 0) state.hopElapsed += dt
          const rawT = clamp(state.hopElapsed / Math.max(0.1, state.hopDuration), 0, 1)
          const u = rawT * rawT * (3 - 2 * rawT)
          const dx = state.hopEndPos.x - state.hopStartPos.x
          const dy = state.hopEndPos.y - state.hopStartPos.y
          const dz = state.hopEndPos.z - state.hopStartPos.z
          const arcLift = 0.24 * Math.sin(rawT * Math.PI)
          const px = state.hopStartPos.x + dx * u
          const py = state.hopStartPos.y + dy * u + arcLift
          const pz = state.hopStartPos.z + dz * u
          const hopYaw = Math.atan2(dx, dz)
          const horizDist = Math.max(0.05, Math.hypot(dx, dz))
          const slopeVy = (dy * 6 * rawT * (1 - rawT) + 0.24 * Math.PI * Math.cos(rawT * Math.PI)) / Math.max(0.1, state.hopDuration)
          const hopPitch = clamp(-Math.atan2(slopeVy, horizDist / Math.max(0.1, state.hopDuration)), -0.42, 0.36)
          const hopSpeed = (Math.hypot(dx, dy, dz) / Math.max(0.1, state.hopDuration)) * (0.6 + 0.8 * Math.sin(rawT * Math.PI))

          if (rawT >= 1) {
            state.perchIndex = state.nextPerchIndex
            state.phase = 'perched'
            state.dwellRemaining = 5.4 + deterministicUnit(seedForId(state.id) + state.hopCount * 353) * 3.8
          }

          overrides.set(state.id, {
            phase: state.phase,
            perchId: sites[state.nextPerchIndex]!.id,
            position: { x: px, y: py, z: pz },
            yaw: hopYaw,
            pitch: hopPitch,
            bank: clamp(-Math.sin(rawT * Math.PI) * 0.16 * Math.sign(dx || 1), -0.22, 0.22),
            speed: hopSpeed,
            effortMultiplier: 1.48,
            behaviorState: 'swim',
          })
          controlledIds.add(state.id)
          continue
        }

        // Perched alert coral-crest posture: head angled slightly up (-0.17 rad), subtle predatory scan
        let targetYaw = curSite.lookoutYaw + 0.22 * Math.sin(state.scanClock * 0.72)
        // Track nearby passing mid-water fish with subtle alert turn
        let closestDist = 1.65
        for (const peer of actors) {
          if (peer.id === state.id) continue
          const d = Math.hypot(peer.position.x - curSite.position.x, peer.position.y - curSite.position.y, peer.position.z - curSite.position.z)
          if (d < closestDist) {
            closestDist = d
            const toPeer = Math.atan2(peer.position.x - curSite.position.x, peer.position.z - curSite.position.z)
            const diff = Math.atan2(Math.sin(toPeer - curSite.lookoutYaw), Math.cos(toPeer - curSite.lookoutYaw))
            targetYaw = curSite.lookoutYaw + clamp(diff, -0.34, 0.34)
          }
        }
        const breathBob = 0.005 * Math.sin(state.scanClock * 2.1)
        overrides.set(state.id, {
          phase: 'perched',
          perchId: curSite.id,
          position: { x: curSite.position.x, y: curSite.position.y + breathBob, z: curSite.position.z },
          yaw: targetYaw,
          pitch: -0.17 + 0.025 * Math.sin(state.scanClock * 1.15),
          bank: 0.03 * Math.sin(state.scanClock * 0.85),
          speed: 0,
          effortMultiplier: 0.56,
          behaviorState: 'idle',
        })
        controlledIds.add(state.id)
      }

      return overrides
    },

    isControlled(actorId) {
      return controlledIds.has(actorId)
    },

    getSnapshot() {
      return {
        hawks: [...hawks.values()].map(h => ({
          id: h.id,
          phase: h.phase,
          perchId: sites[h.perchIndex]?.id ?? 'none',
          nextPerchId: sites[h.nextPerchIndex]?.id ?? 'none',
          position: sites[h.perchIndex]?.position ?? h.hopEndPos,
          dwellRemainingSeconds: Number(Math.max(0, h.dwellRemaining).toFixed(2)),
        })),
      }
    },

    dispose() {
      hawks.clear()
      controlledIds.clear()
      sites = []
    },
  }
}
