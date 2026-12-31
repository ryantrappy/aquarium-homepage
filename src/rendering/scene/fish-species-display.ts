import { MathUtils } from 'three'
import { FLAGTAIL_GROUPER_ID, isInvertebrateSpecies, SPOTTED_GARDEN_EEL_ID, SNOWFLAKE_MORAY_EEL_ID } from '../../lib/fish'
import type { SwimmingFish, WaterHabitat } from './motion'
import { WATER_SURFACE_Y } from './underwater-optics'
import { WEBGPU_FIXTURE } from './webgpu-fixture'
import { evaluateTieredVerticalDepthRange, isSafeFishPosition } from './fish-spawn'
import type { HabitatAnchorLocation, Vec3 } from '../../simulation/habitat-navigation'

const WRASSE = 'mccoskers-flasher-wrasse'
const TANGS = new Set(['blue-tang', 'yellow-tang', 'desjardins-sailfin-tang'])
const LEDGES = new Set(['rockCrevice', 'rockPerch', 'reefSlopeRubble', 'coralOutcrop'])
const GROUPER_SHADE_SAMPLE_SECONDS = 0.25

export function medianFinFoldStrength(speciesId: string): number {
  if (speciesId === WRASSE) return 0.44
  if (speciesId === 'desjardins-sailfin-tang') return 0.39
  return TANGS.has(speciesId) ? 0.36 : 0
}

export function displaysAnalFin(speciesId: string): boolean {
  return speciesId === WRASSE
}

type DisplayActor = Pick<SwimmingFish, 'position' | 'speciesId' | 'speed' | 'yaw'>
type DisplayMotion = DisplayActor & Pick<SwimmingFish, 'behavior' | 'startleSeconds'>

const distanceSq = (a: Vec3, b: Vec3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2

export function isTangClosePass(actor: DisplayActor, other: DisplayActor): boolean {
  if (actor === other || actor.speed < 0.13 || other.speed < 0.08) return false
  if (other.speciesId === SNOWFLAKE_MORAY_EEL_ID || other.speciesId === SPOTTED_GARDEN_EEL_ID || isInvertebrateSpecies(other.speciesId)) return false
  const gap = distanceSq(actor.position, other.position)
  if (gap < 0.12 ** 2 || gap > 0.78 ** 2 || Math.abs(actor.position.y - other.position.y) > 0.30) return false
  const vx = Math.sin(other.yaw) * other.speed - Math.sin(actor.yaw) * actor.speed
  const vz = Math.cos(other.yaw) * other.speed - Math.cos(actor.yaw) * actor.speed
  if (vx ** 2 + vz ** 2 < 0.17 ** 2) return false
  return vx * (other.position.x - actor.position.x) + vz * (other.position.z - actor.position.z) < 0
}

export function isNearGrouperLedge(position: Vec3, anchors: readonly HabitatAnchorLocation[]): boolean {
  return anchors.some(site => LEDGES.has(site.anchor) && distanceSq(position, site.position) < 0.9 ** 2)
}

/** Short local probe along the directional key, so night lighting alone
 * cannot tint a grouper in open water. */
export function sampleGrouperLedgeShade(
  position: Vec3,
  habitat: Pick<WaterHabitat, 'meshNavigation' | 'anchors'>,
  keyPosition: Vec3,
  keyTarget: Vec3,
): boolean {
  const nav = habitat.meshNavigation
  if (!nav?.queryCapsule || !isNearGrouperLedge(position, habitat.anchors)) return false
  const dx = keyPosition.x - keyTarget.x
  const dy = keyPosition.y - keyTarget.y
  const dz = keyPosition.z - keyTarget.z
  const directionLength = Math.hypot(dx, dy, dz)
  if (!(directionLength > 0)) return false
  const reach = 1.65 / directionLength
  const towardFixture = { x: position.x + dx * reach, y: position.y + dy * reach, z: position.z + dz * reach }
  if (nav.queryCapsule(position, towardFixture, 0.035, nav.movementBudget).status === 'blocked') return true
  // Test the closest physical LED bank as well as the overhead key.
  // A near-side ledge can shade that bank even when the key ray is open.
  const spacing = WEBGPU_FIXTURE.spacing
  const panel = {
    x: MathUtils.clamp(Math.round(position.x / spacing), -1, 1) * spacing,
    y: WATER_SURFACE_Y,
    z: WEBGPU_FIXTURE.z,
  }
  return nav.queryCapsule(position, panel, 0.025, nav.movementBudget).status === 'blocked'
}

/** Two shaded approaches in the wide Reef Fresh layout. Both are optional.
 * Reject a site if the active reef, lighting or view no longer supports it. */
export function reefFreshGrouperShadeAnchors(
  habitat: WaterHabitat,
  keyPosition: Vec3,
  keyTarget: Vec3,
): HabitatAnchorLocation[] {
  const nav = habitat.meshNavigation
  const depth = evaluateTieredVerticalDepthRange(FLAGTAIL_GROUPER_ID, habitat.bounds)?.worldYRange
  if (!nav?.queryCapsule || !depth) return []
  const sites = [
    { id: 'arch', position: { x: -0.08, y: -1.40, z: -0.74 } },
    { id: 'right', position: { x: 4.56, y: -0.42, z: -1.36 } },
  ]
  const radius = 0.27
  const anchors: HabitatAnchorLocation[] = []
  for (const { id, position } of sites) {
    if (position.y < depth[0] || position.y > depth[1]) continue
    const front = { ...position, z: position.z + 0.42 }
    const back = { ...position, z: position.z - 0.34 }
    if (![back, front].every(point =>
      isSafeFishPosition(point, radius, habitat.bounds, [], habitat.maxAbsXAtDepth))) continue
    if (nav.queryCapsule(back, front, radius, nav.movementBudget).status !== 'clear') continue
    if (!sampleGrouperLedgeShade(position, habitat, keyPosition, keyTarget)) continue
    anchors.push({ id: `reef-fresh-grouper-${id}`, anchor: 'rockCrevice', position, shadedRest: true, compatibleSpecies: [FLAGTAIL_GROUPER_ID] })
  }
  return anchors
}

export interface SpeciesDisplayInput {
  motion: DisplayMotion
  nearby: readonly { motion: DisplayActor }[]
  elapsed: number
  stopped: boolean
  interrupted: boolean
  speedNorm: number
  sunset: number
  hasOpenWater(): boolean
  hasShadedLedge(): boolean
}

export function createFishSpeciesDisplay(speciesId: string, seed: number) {
  const wrasse = speciesId === WRASSE
  const tang = TANGS.has(speciesId)
  const grouper = speciesId === FLAGTAIL_GROUPER_ID
  if (!wrasse && !tang && !grouper) return undefined
  const stagger = ((seed >>> 0) % 997) / 997
  const sunsetCruise = 2.4 + 2.3 * stagger
  const duration = wrasse ? 0.92 : 0.67
  let cruiseAtSunset = 0
  let cooldown = 0
  let phase = duration
  let releaseFrom = 1
  let occupied = false
  let blend = 0
  let shadeTime = 0
  let shadowTarget = 0
  const camouflage = { value: 0 }
  return {
    camouflage,
    step(input: SpeciesDisplayInput): number {
      if (input.stopped || !(input.elapsed > 0)) return blend
      const delta = input.elapsed
      const { motion } = input
      const unavailable = input.interrupted || motion.startleSeconds > 0
      if (grouper) {
        shadeTime -= delta
        const resting = !unavailable && (motion.behavior.state === 'idle' || motion.behavior.state === 'forage')
          && motion.speed < 0.16
        if (!resting) {
          shadowTarget = 0
          shadeTime = 0
        } else if (shadeTime <= 0) {
          shadowTarget = input.hasShadedLedge() ? 1 : 0
          shadeTime = GROUPER_SHADE_SAMPLE_SECONDS
        }
        camouflage.value = MathUtils.damp(camouflage.value, shadowTarget, shadowTarget ? 1.9 : 3.1, delta)
        return blend
      }

      cooldown = Math.max(0, cooldown - delta)
      if (unavailable) {
        if (phase < duration * 0.48) {
          // Ease down from the actual pose even if interrupted during the rise.
          releaseFrom = blend
          phase = duration * 0.48
        }
      } else {
        const cruising = motion.behavior.state === 'swim' && input.speedNorm > 0.45
        if (wrasse) {
          cruiseAtSunset = input.sunset >= 0.55
            ? cruiseAtSunset + (cruising ? delta : 0)
            : 0
        }
        const darting = wrasse && (motion.behavior.state === 'display'
          || (cruising && input.speedNorm > 1.24))
        const approaching = darting || (tang && input.nearby.some(peer => isTangClosePass(motion, peer.motion)))
        const event = approaching && !occupied
        occupied = approaching
        const duskFlash = wrasse && cruising && cruiseAtSunset >= sunsetCruise
        if (cooldown === 0 && (event || duskFlash)) {
          if (tang || input.hasOpenWater()) {
            phase = 0
            releaseFrom = 1
            cooldown = wrasse ? 4.8 + 1.7 * stagger : 3.5 + 1.9 * stagger
            cruiseAtSunset = 0
          } else {
            cooldown = 0.25
          }
        }
      }
      phase = Math.min(duration, phase + delta)
      blend = releaseFrom * MathUtils.smoothstep(phase, 0, 0.16)
        * (1 - MathUtils.smoothstep(phase, duration * 0.48, duration))
      return blend
    },
  }
}

export type FishSpeciesDisplay = NonNullable<ReturnType<typeof createFishSpeciesDisplay>>
