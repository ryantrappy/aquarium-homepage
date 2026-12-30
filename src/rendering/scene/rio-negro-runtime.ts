import {
  getRioNegroSpeciesById,
  type RioNegroSpeciesId,
} from '../../lib/rio-negro-species'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { evaluateAragoniteSandWorldY, type RockFootprint } from './aragonite-sand'
import type { RioNegroSandSiftActor } from './rio-negro-behaviors'

export type RioNegroStratumSwimmer = {
  service: { id: string }
  presentationSpeciesId?: RioNegroSpeciesId
  motion: {
    position: Vec3
    yaw: number
    speed: number
    clearance: number
    route: readonly Vec3[]
    waypoint: number
  }
}

/**
 * Maps a Rio Negro species' biological depth fraction (`0 = waterline`, `1 = silica floor`)
 * into safe world-space `[minY, maxY]` bounds inside the tank water volume.
 */
export function evaluateRioNegroWorldYRange(
  speciesId: RioNegroSpeciesId,
  bounds: Readonly<{ min: { y: number }; max: { y: number } }>,
  clearance: number,
): readonly [number, number] | undefined {
  const sp = getRioNegroSpeciesById(speciesId)
  if (!sp) return undefined
  const spanY = Math.max(0.5, bounds.max.y - bounds.min.y)
  const minY = Math.max(bounds.min.y + clearance, bounds.max.y - sp.depthRange[1] * spanY)
  const maxY = Math.min(bounds.max.y - clearance, bounds.max.y - sp.depthRange[0] * spanY)
  return minY < maxY ? ([minY, maxY] as const) : undefined
}

/**
 * Computes a deterministic preferred spawn coordinate for an ambient Rio Negro companion fish
 * honoring its ecological stratum (`surface-canopy`, `midwater-root`, `wood-grazer`, `benthic-sand`).
 */
export function evaluateRioNegroCompanionPreferredPosition(params: Readonly<{
  speciesId: RioNegroSpeciesId
  seedHash: number
  sectorBias: number
  bounds: AxisAlignedBox
  worldYRange: readonly [number, number] | undefined
}>): Readonly<{ position: Vec3; yawJitter: number }> {
  const { speciesId, seedHash, sectorBias, bounds, worldYRange } = params
  const sp = getRioNegroSpeciesById(speciesId)
  const tankWidth = bounds.max.x - bounds.min.x
  const centerX = (bounds.min.x + bounds.max.x) * 0.5
  const randA = ((seedHash & 0xffff) / 0xffff) - 0.5
  const randB = (((seedHash >>> 8) & 0xffff) / 0xffff) - 0.5
  const randC = (((seedHash >>> 16) & 0xffff) / 0xffff) - 0.5

  const x = centerX + sectorBias * tankWidth * 0.25 + randA * tankWidth * 0.24
  const y = worldYRange
    ? (worldYRange[0] + worldYRange[1]) * 0.5 + randB * (worldYRange[1] - worldYRange[0]) * 0.72
    : randB * 1.4
  const z = sp?.stratum === 'benthic-sand'
    ? -0.4 + randC * 1.65
    : sp?.stratum === 'wood-grazer'
      ? -1.25 + randC * 1.1
      : -0.65 + randC * 2.5

  return { position: { x, y, z }, yawJitter: randA * Math.PI }
}

/**
 * Clamps a service fish's preferred Rio Negro spawn position cleanly into its ecological depth range
 * and visible blackwater corridor (`z` in `[-2.2, 1.55]`).
 */
export function clampRioNegroServicePreferredPosition(
  preferred: Vec3 | undefined,
  worldYRange: readonly [number, number] | undefined,
): Vec3 | undefined {
  if (!preferred || !worldYRange) return preferred
  return {
    ...preferred,
    y: Math.min(worldYRange[1], Math.max(worldYRange[0], preferred.y)),
    z: Math.min(1.55, Math.max(-2.2, preferred.z)),
  }
}

/**
 * Gently guides active Rio Negro swimmers and their remaining route waypoints back into each
 * species' natural vertical stratum, while populating the reusable `actorsOut` scratch array
 * consumed by `RioNegroSandSiftController`.
 */
export function stepRioNegroSwimmerStrata<T extends RioNegroStratumSwimmer>(
  swimmers: readonly T[],
  stoppedFlags: readonly boolean[],
  options: Readonly<{
    bounds: Readonly<{ min: { y: number }; max: { y: number } }>
    dtSeconds: number
    narrow: boolean
    contactFootprints?: readonly RockFootprint[]
    getRenderLength: (item: T) => number
  }>,
  actorsOut: RioNegroSandSiftActor[],
): void {
  const { bounds, dtSeconds, narrow, contactFootprints, getRenderLength } = options
  const blend = Math.min(1, dtSeconds * 2.2)
  actorsOut.length = 0

  for (let i = 0; i < swimmers.length; i++) {
    const item = swimmers[i]!
    const spId = item.presentationSpeciesId
    if (!spId) continue

    const yRange = evaluateRioNegroWorldYRange(spId, bounds, item.motion.clearance)
    if (yRange && !stoppedFlags[i]) {
      const pos = item.motion.position
      const clampedY = pos.y < yRange[0] ? yRange[0] : pos.y > yRange[1] ? yRange[1] : pos.y
      if (clampedY !== pos.y) {
        item.motion.position = {
          x: pos.x,
          y: pos.y + (clampedY - pos.y) * blend,
          z: pos.z,
        }
      }

      const route = item.motion.route
      let adjustedRoute: Vec3[] | undefined
      for (let wpIdx = item.motion.waypoint; wpIdx < route.length; wpIdx++) {
        const wp = route[wpIdx]!
        const clampedWpY = wp.y < yRange[0] ? yRange[0] : wp.y > yRange[1] ? yRange[1] : wp.y
        if (clampedWpY !== wp.y) {
          adjustedRoute ??= route.map(pt => ({ x: pt.x, y: pt.y, z: pt.z }))
          adjustedRoute[wpIdx] = { x: wp.x, y: clampedWpY, z: wp.z }
        }
      }
      if (adjustedRoute) item.motion.route = adjustedRoute
    }

    const sandY = evaluateAragoniteSandWorldY(
      item.motion.position.x,
      item.motion.position.z,
      narrow,
      contactFootprints,
    )
    actorsOut.push({
      id: item.service.id,
      speciesId: spId,
      x: item.motion.position.x,
      y: item.motion.position.y,
      z: item.motion.position.z,
      yaw: item.motion.yaw,
      speed: item.motion.speed,
      renderLength: getRenderLength(item),
      sandY,
    })
  }
}
