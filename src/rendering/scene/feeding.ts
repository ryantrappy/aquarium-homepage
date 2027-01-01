import { isInvertebrateSpecies, SNOWFLAKE_MORAY_EEL_ID, SPOTTED_GARDEN_EEL_ID } from '../../lib/fish'
import { getSpeciesBehaviorProfile } from '../../lib/fish-behavior'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { INVERTEBRATE_MAX_SAND_Z } from './aragonite-sand'
import { fishBodyRadiusM, fishRenderLength } from './fish-scale'
import { computeMaxBiomechanicalYawRate, getRigArchetypeForSpecies } from './fish-turning'
import { maxMetricPitchRadForSpecies, stepDampedAngularAxis } from './motion'
import { WATER_SURFACE_Y } from './underwater-optics'
import type { HabitatPreset } from '../../lib/habitat-preset'
import type { ReefFoodMode } from '../../lib/reef-foods'
import { isSelectedFood, reefFoodPreference, SELECTED_FOODS, selectedFoodVelocity, type SelectedFoodKind } from './reef-food-physics'

export type FoodKind = 'pellet' | 'flake' | 'bloodworm' | SelectedFoodKind
export type FoodPhase = 'falling' | 'settled' | 'consumed'

export const FEEDING_LIMITS = Object.freeze({
  MAX_ACTIVE_MORSELS: 72,
  MAX_SURFACE_RIPPLES: 16,
  MAX_FEED_BUBBLES: 48,
  MAX_BITE_CRUMBS: 48,
  PINCH_PELLET_COUNT: 10,
  PINCH_FLAKE_COUNT: 9,
  DEFAULT_DROP_SPREAD_X: 0.96,
  DEFAULT_DROP_SPREAD_Z: 0.48,
  MIN_SETTLED_LIFETIME_S: 14,
  MAX_SETTLED_LIFETIME_S: 20,
  DISSOLVE_TAIL_S: 3.0,
  MAX_FALLING_LIFETIME_S: 45,
})

const PELLET_COLORS = Object.freeze([0xd98a42, 0xbe6d30, 0xe8a052, 0xa87d3e])
const FLAKE_COLORS = Object.freeze([0x7ec25f, 0xebb058, 0xe88b64, 0xa2cc6c, 0xf4c872])
const BLOODWORM_COLORS = Object.freeze([0xe8282c, 0xd41c24, 0xf23d38, 0xc21822])
const RIO_NEGRO_FLAKE_COLORS = Object.freeze([0xf8d377, 0xf2be52, 0xfae29a, 0xe8ab42, 0xf4cc6e])
const RIO_NEGRO_SELECTED_PALETTES: Readonly<Record<SelectedFoodKind, readonly number[]>> = Object.freeze({
  'floating-pellet': Object.freeze([0xebc26b, 0xdfa348, 0xf2d184, 0xcf9b4c]),
  wafer: Object.freeze([0x6b4b28, 0x563c1e, 0x7a5730]),
  plankton: Object.freeze([0xf0c98a, 0xe4b36d, 0xf6daa4]),
})
const AUTO_DROP_X_OFFSETS = Object.freeze([0.0, -0.34, 0.32, -0.16, 0.22])

export type SpeciesFeedingMode = 'pelagic' | 'demersal' | 'benthic-crawler' | 'cave-resident'

export type SpeciesFeedingProfile = Readonly<{
  mode: SpeciesFeedingMode
  reactionDelayS: readonly [min: number, max: number]
  speedBoost: number
  maxPursuitRangeM: number
  preferKind: 'any' | FoodKind
  maxBitesPerBout: number
  biteCooldownS: number
  maxFeedingPitchRad: number
}>

export function getSpeciesFeedingProfile(speciesId: string): SpeciesFeedingProfile {
  if (speciesId === SNOWFLAKE_MORAY_EEL_ID || getSpeciesBehaviorProfile(speciesId)?.habitatMode === 'crevice-resident') {
    return {
      mode: 'cave-resident',
      reactionDelayS: [1, 2],
      speedBoost: 1,
      maxPursuitRangeM: 0,
      preferKind: 'pellet',
      maxBitesPerBout: 0,
      biteCooldownS: 1,
      maxFeedingPitchRad: 0.2,
    }
  }
  if (isInvertebrateSpecies(speciesId)) {
    return {
      mode: 'benthic-crawler',
      reactionDelayS: [0.45, 1.15],
      speedBoost: 1.45,
      maxPursuitRangeM: 3.4,
      preferKind: 'pellet',
      maxBitesPerBout: 4,
      biteCooldownS: 0.75,
      maxFeedingPitchRad: 0.15,
    }
  }
  if (speciesId === 'yellow-watchman-goby' || speciesId === 'mandarin-dragonet') {
    return {
      mode: 'demersal',
      reactionDelayS: [0.35, 0.85],
      speedBoost: 1.5,
      maxPursuitRangeM: 3.0,
      preferKind: 'pellet',
      maxBitesPerBout: 3,
      biteCooldownS: 0.65,
      maxFeedingPitchRad: 0.56,
    }
  }
  switch (speciesId) {
    case 'blue-green-chromis':
    case 'lyretail-anthias':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.10, 0.38],
        speedBoost: 1.65,
        maxPursuitRangeM: 6.2,
        preferKind: 'flake',
        maxBitesPerBout: 4,
        biteCooldownS: 0.38,
        maxFeedingPitchRad: 0.76,
      }
    case 'yellow-tang':
    case 'desjardins-sailfin-tang':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.14, 0.44],
        speedBoost: 1.45,
        maxPursuitRangeM: 6.8,
        preferKind: 'flake',
        maxBitesPerBout: 6,
        biteCooldownS: 0.48,
        maxFeedingPitchRad: 0.44,
      }
    case 'blue-tang':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.14, 0.44],
        speedBoost: 1.48,
        maxPursuitRangeM: 6.8,
        preferKind: 'flake',
        maxBitesPerBout: 6,
        biteCooldownS: 0.46,
        maxFeedingPitchRad: 0.48,
      }
    case 'six-line-wrasse':
    case 'mccoskers-flasher-wrasse':
    case 'flame-angelfish':
    case 'copperband-butterflyfish':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.18, 0.52],
        speedBoost: 1.55,
        maxPursuitRangeM: 5.5,
        preferKind: 'pellet',
        maxBitesPerBout: 4,
        biteCooldownS: 0.44,
        maxFeedingPitchRad: 0.68,
      }
    case 'ocellaris-clownfish':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.18, 0.48],
        speedBoost: 1.65,
        maxPursuitRangeM: 4.2,
        preferKind: 'any',
        maxBitesPerBout: 4,
        biteCooldownS: 0.45,
        maxFeedingPitchRad: 0.72,
      }
    case 'flagtail-grouper':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.22, 0.58],
        speedBoost: 1.45,
        maxPursuitRangeM: 5.2,
        preferKind: 'pellet',
        maxBitesPerBout: 5,
        biteCooldownS: 0.55,
        maxFeedingPitchRad: 0.62,
      }
    case 'marbled-hatchetfish':
    case 'hockeystick-pencilfish':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.08, 0.30],
        speedBoost: 1.62,
        maxPursuitRangeM: 5.8,
        preferKind: 'flake',
        maxBitesPerBout: 4,
        biteCooldownS: 0.36,
        maxFeedingPitchRad: 0.68,
      }
    case 'cardinal-tetra':
    case 'rummy-nose-tetra':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.10, 0.36],
        speedBoost: 1.65,
        maxPursuitRangeM: 6.2,
        preferKind: 'bloodworm',
        maxBitesPerBout: 4,
        biteCooldownS: 0.38,
        maxFeedingPitchRad: 0.72,
      }
    case 'heckel-discus':
    case 'alenquer-discus':
    case 'rio-negro-angelfish':
    case 'flag-cichlid':
      return {
        mode: 'pelagic',
        reactionDelayS: [0.16, 0.48],
        speedBoost: 1.42,
        maxPursuitRangeM: 5.8,
        preferKind: 'bloodworm',
        maxBitesPerBout: 5,
        biteCooldownS: 0.48,
        maxFeedingPitchRad: 0.52,
      }
    case 'cupid-eartheater':
    case 'checkerboard-cichlid':
    case 'rio-negro-dwarf-cichlid':
    case 'adolfos-cory':
    case 'starlight-bristlenose':
    case 'natterers-twig-catfish':
      return {
        mode: 'demersal',
        reactionDelayS: [0.24, 0.68],
        speedBoost: 1.48,
        maxPursuitRangeM: 4.2,
        preferKind: 'bloodworm',
        maxBitesPerBout: 4,
        biteCooldownS: 0.52,
        maxFeedingPitchRad: 0.54,
      }
    case 'banggai-cardinalfish':
    case 'royal-gramma':
    case 'firefish':
    case 'tailspot-blenny':
    default:
      return {
        mode: 'pelagic',
        reactionDelayS: [0.28, 0.72],
        speedBoost: 1.5,
        maxPursuitRangeM: 3.8,
        preferKind: 'any',
        maxBitesPerBout: 3,
        biteCooldownS: 0.52,
        maxFeedingPitchRad: 0.72,
      }
  }
}

export type FoodMorselSnapshot = Readonly<{
  id: number
  kind: FoodKind
  phase: FoodPhase
  position: Vec3
  rotation: Vec3
  scale: number
  /** Smooth shrink/fade factor in [0, 1] as settled morsels dissolve. */
  visibilityScale: number
  colorHex: number
  ageSeconds: number
}>

export type SurfaceRippleSnapshot = Readonly<{
  id: number
  x: number
  y: number
  z: number
  radius: number
  opacity: number
}>

export type FeedBubbleSnapshot = Readonly<{
  id: number
  position: Vec3
  radius: number
  opacity: number
}>

export type BiteCrumbSnapshot = Readonly<{
  id: number
  position: Vec3
  radius: number
  opacity: number
  colorHex: number
}>

export type FeedingVisualSnapshot = Readonly<{
  morsels: readonly FoodMorselSnapshot[]
  ripples: readonly SurfaceRippleSnapshot[]
  bubbles: readonly FeedBubbleSnapshot[]
  crumbs: readonly BiteCrumbSnapshot[]
}>

export type FeedingActor = Readonly<{
  id: string
  speciesId: string
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  yawVelocityRadPerSec: number
  pitchVelocityRadPerSec: number
  cruiseSpeed: number
  turnDegreesPerSecond: number
  stopped: boolean
}>

export type FeedingPoseOverride = Readonly<{
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  yawVelocityRadPerSec: number
  pitchVelocityRadPerSec: number
  effortMultiplier: number
  nipPulse: number
}>

export type FeedingBiteEvent = Readonly<{
  fishId: string
  speciesId: string
  morselId: number
  kind: FoodKind
  position: Vec3
}>

export type FeedingDropOptions = Readonly<{
  mode?: ReefFoodMode
  /** Habitat preset (`'rio-negro'` drops sinking crimson bloodworms & golden surface flakes). */
  habitatPreset?: HabitatPreset
  /** A few plankton particles drift into the nearby burrow feeding zone. */
  planktonLanes?: readonly Vec3[]
  /** Optional target world X inside water bounds; auto-cycles across fore-reef when omitted. */
  x?: number
  /** Optional target world Z inside water bounds; defaults to bright sunlit fore-reef open water. */
  z?: number
  /** Water surface Y level where food enters (defaults to WATER_SURFACE_Y). */
  surfaceY?: number
  /** Keep the underwater ring meshes when the renderer cannot disturb the surface itself. */
  legacySurfaceRipples?: boolean
  /** Optional pinch counts override (bounded by FEEDING_LIMITS). */
  pelletCount?: number
  flakeCount?: number
}>

export type FeedingCallbacks = Readonly<{
  /** Returns true when the fish can safely move from its current position to `end`. */
  canSwim?: (fishId: string, end: Vec3) => boolean
  /** Returns true when a falling food morsel position is clear of solid rock/coral geometry. */
  isFoodClear?: (position: Vec3) => boolean
  canFoodMove?: (start: Vec3, end: Vec3, radius: number) => boolean
  /** Evaluates the aragonite sand floor world Y at `(x, z)`. */
  sandHeightAt?: (x: number, z: number) => number
  /** Optional lateral X clamp at a given world Z (perspective frustum half-width). */
  maxAbsXAtDepth?: (z: number) => number
  /**
   * Optional local water-current velocity (m/s) applied to falling food morsels
   * and entrained particles (WebGPU powerhead jet coupling, AQ-172). Clamped
   * safely; omitted on WebGL and calm baseline.
   */
  waterCurrentAt?: (position: Vec3, kind: FoodKind) => Readonly<{ x: number; y?: number; z?: number }>
  /** Pellet crossings at the water plane, before their submerged descent. */
  onPelletEntry?: (position: Vec3, strength: number) => void
  /** Optional callback fired each time a fish or invertebrate consumes a morsel. */
  onMorselEaten?: (event: FeedingBiteEvent) => void
}>

export type FeedingStepResult = Readonly<{
  overrides: ReadonlyMap<string, FeedingPoseOverride>
  bites: readonly FeedingBiteEvent[]
  activeFoodCount: number
  snapshot: FeedingVisualSnapshot
}>

type FeedingDropCallbacks = Pick<FeedingCallbacks, 'maxAbsXAtDepth' | 'onPelletEntry' | 'isFoodClear'>

export type FeedingController = Readonly<{
  dropFood(bounds: AxisAlignedBox, options?: FeedingDropOptions, callbacks?: FeedingDropCallbacks): number
  step(
    dtSeconds: number,
    actors: readonly FeedingActor[],
    bounds: AxisAlignedBox,
    callbacks?: FeedingCallbacks,
  ): FeedingStepResult
  getActiveFoodCount(): number
  getSnapshot(): FeedingVisualSnapshot
  hasActiveEffects(): boolean
  isFishFeeding(fishId: string): boolean
  findPlankton(head: Vec3, reach: number, clear?: (start: Vec3, end: Vec3, radius: number) => boolean): { id: number; position: Vec3 } | undefined
  eatPlankton(id: number, head: Vec3, reach: number, clear?: (start: Vec3, end: Vec3, radius: number) => boolean): boolean
  clear(): void
}>

type MutableVec3 = { x: number; y: number; z: number }

type InternalMorsel = {
  id: number
  kind: FoodKind
  phase: FoodPhase
  position: MutableVec3
  velocity: MutableVec3
  rotation: MutableVec3
  angularVelocity: MutableVec3
  scale: number
  radius: number
  terminalSinkSpeed: number
  drag: number
  flutterAmp: number
  flutterFreq: number
  flutterPhase: number
  colorHex: number
  ageSeconds: number
  settledSeconds: number
  maxSettledSeconds: number
  surfaceY?: number
  maxAgeSeconds?: number
}

type InternalRipple = {
  id: number
  x: number
  y: number
  z: number
  ageSeconds: number
  durationSeconds: number
  startRadius: number
  endRadius: number
}

type InternalBubble = {
  id: number
  position: MutableVec3
  velocity: MutableVec3
  radius: number
  ageSeconds: number
  maxAgeSeconds: number
  wobblePhase: number
  surfaceY: number
}

type InternalCrumb = {
  id: number
  position: MutableVec3
  velocity: MutableVec3
  radius: number
  ageSeconds: number
  durationSeconds: number
  colorHex: number
}

type FishFeedingMemory = {
  targetMorselId?: number
  reactionDelayRemaining: number
  biteCoastRemaining: number
  nipPulseRemaining: number
  satiation: number
  blockedMorsels: Map<number, number>
  lastKnownFoodEpoch: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function wrapAngle(angle: number): number {
  let a = angle
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

function advanceAlongHeading(pos: Vec3, yaw: number, pitch: number, dist: number): Vec3 {
  const cosPitch = Math.cos(pitch)
  return {
    x: pos.x + Math.sin(yaw) * cosPitch * dist,
    y: pos.y - Math.sin(pitch) * dist,
    z: pos.z + Math.cos(yaw) * cosPitch * dist,
  }
}

const NIP_PULSE_SECONDS = 0.24

function createPrng(initialSeed = 0x517cc1b7) {
  let state = initialSeed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function safeLateralHalfWidth(bounds: AxisAlignedBox, z: number, margin: number, maxAbsXAtDepth?: (z: number) => number): number {
  const boundsHalf = Math.min(Math.abs(bounds.min.x), Math.abs(bounds.max.x))
  let limit = boundsHalf
  if (maxAbsXAtDepth) {
    try {
      const frustumHalf = maxAbsXAtDepth(z)
      if (Number.isFinite(frustumHalf) && frustumHalf > 0) {
        limit = Math.min(limit, frustumHalf)
      }
    } catch {
      // Keep bounds half-width on error.
    }
  }
  return Math.max(0.25, limit - margin)
}

function clampInsideWater(
  pos: Vec3,
  bounds: AxisAlignedBox,
  marginX: number,
  marginY: number,
  marginZ: number,
  maxAbsXAtDepth?: (z: number) => number,
): Vec3 {
  const z = clamp(pos.z, bounds.min.z + marginZ, bounds.max.z - marginZ)
  const halfX = safeLateralHalfWidth(bounds, z, marginX, maxAbsXAtDepth)
  const x = clamp(pos.x, Math.max(bounds.min.x + marginX, -halfX), Math.min(bounds.max.x - marginX, halfX))
  const y = clamp(pos.y, bounds.min.y + marginY, bounds.max.y - marginY)
  return { x, y, z }
}

/**
 * Computes the world position of a fish's mouth tip along its forward `+Z` axis.
 * Rigged models span `[-0.5, +0.5] * fishRenderLength(speciesId)` along local Z.
 */
export function fishMouthPosition(actor: Pick<FeedingActor, 'speciesId' | 'position' | 'yaw' | 'pitch'>): Vec3 {
  const length = fishRenderLength(actor.speciesId)
  return advanceAlongHeading(actor.position, actor.yaw, actor.pitch, length * 0.45)
}

export function createFeedingController(seed = 0x517cc1b7): FeedingController {
  const rand = createPrng(seed)
  let nextEntityId = 1
  let dropSequence = 0
  let foodEpoch = 0
  let simulationSeconds = 0

  const morsels: InternalMorsel[] = []
  const ripples: InternalRipple[] = []
  const bubbles: InternalBubble[] = []
  const crumbs: InternalCrumb[] = []
  const fishMemories = new Map<string, FishFeedingMemory>()

  function trimToCap<T>(list: T[], cap: number, preferRemove?: (item: T) => boolean): void {
    while (list.length > cap) {
      if (preferRemove) {
        const idx = list.findIndex(preferRemove)
        if (idx >= 0) {
          list.splice(idx, 1)
          continue
        }
      }
      list.shift()
    }
  }

  function spawnRipple(x: number, y: number, z: number, startRadius: number, endRadius: number, durationSeconds: number): void {
    ripples.push({
      id: nextEntityId++,
      x,
      y,
      z,
      ageSeconds: 0,
      durationSeconds,
      startRadius,
      endRadius,
    })
    trimToCap(ripples, FEEDING_LIMITS.MAX_SURFACE_RIPPLES)
  }

  function spawnBubble(pos: Vec3, vy: number, radius: number, surfaceY: number): void {
    bubbles.push({
      id: nextEntityId++,
      position: { ...pos },
      velocity: {
        x: (rand() - 0.5) * 0.14,
        y: vy,
        z: (rand() - 0.5) * 0.14,
      },
      radius,
      ageSeconds: 0,
      maxAgeSeconds: 2.2 + rand() * 1.4,
      wobblePhase: rand() * Math.PI * 2,
      surfaceY,
    })
    trimToCap(bubbles, FEEDING_LIMITS.MAX_FEED_BUBBLES)
  }

  function spawnBiteEffects(pos: Vec3, colorHex: number, surfaceY: number): void {
    for (let i = 0; i < 3; i++) {
      const angle = rand() * Math.PI * 2
      const elev = (rand() - 0.35) * 0.8
      const speed = 0.08 + rand() * 0.14
      crumbs.push({
        id: nextEntityId++,
        position: { ...pos },
        velocity: {
          x: Math.cos(angle) * speed,
          y: Math.sin(elev) * speed * 0.6 - 0.05,
          z: Math.sin(angle) * speed,
        },
        radius: 0.009 + rand() * 0.007,
        ageSeconds: 0,
        durationSeconds: 0.52 + rand() * 0.34,
        colorHex,
      })
    }
    trimToCap(crumbs, FEEDING_LIMITS.MAX_BITE_CRUMBS)
    spawnBubble(pos, 0.24 + rand() * 0.14, 0.011 + rand() * 0.007, surfaceY)
  }

  function morselVisibilityScale(morsel: InternalMorsel): number {
    if (morsel.phase !== 'settled') {
      return morsel.maxAgeSeconds === undefined
        ? 1
        : clamp((morsel.maxAgeSeconds - morsel.ageSeconds) / 2, 0, 1)
    }
    const remaining = morsel.maxSettledSeconds - morsel.settledSeconds
    if (remaining >= FEEDING_LIMITS.DISSOLVE_TAIL_S) return 1
    return clamp(remaining / FEEDING_LIMITS.DISSOLVE_TAIL_S, 0, 1)
  }

  function buildSnapshot(): FeedingVisualSnapshot {
    return {
      morsels: morsels.filter(m => m.kind !== 'plankton' || m.phase !== 'consumed').map(m => ({
        id: m.id,
        kind: m.kind,
        phase: m.phase,
        position: { ...m.position },
        rotation: { ...m.rotation },
        scale: m.scale,
        visibilityScale: morselVisibilityScale(m),
        colorHex: m.colorHex,
        ageSeconds: m.ageSeconds,
      })),
      ripples: ripples.map(r => {
        const u = clamp(r.ageSeconds / Math.max(0.01, r.durationSeconds), 0, 1)
        const eased = 1 - Math.pow(1 - u, 2.3)
        const impact = 0.42 + 0.58 * Math.sin(Math.min(1, u * 6.0) * Math.PI * 0.5)
        const fade = impact * Math.pow(1 - u, 1.8)
        return {
          id: r.id,
          x: r.x,
          y: r.y,
          z: r.z,
          radius: r.startRadius + (r.endRadius - r.startRadius) * eased,
          opacity: clamp(fade * 0.86, 0, 0.88),
        }
      }),
      bubbles: bubbles.map(b => {
        const u = clamp(b.ageSeconds / Math.max(0.01, b.maxAgeSeconds), 0, 1)
        const surfaceFade = clamp((b.surfaceY - b.position.y) / 0.18, 0, 1)
        return {
          id: b.id,
          position: { ...b.position },
          radius: b.radius,
          opacity: clamp((1 - u * 0.7) * surfaceFade * 0.72, 0, 0.78),
        }
      }),
      crumbs: crumbs.map(c => {
        const u = clamp(c.ageSeconds / Math.max(0.01, c.durationSeconds), 0, 1)
        return {
          id: c.id,
          position: { ...c.position },
          radius: c.radius * (1 - u * 0.55),
          opacity: clamp((1 - u) * (1 - u) * 0.85, 0, 0.85),
          colorHex: c.colorHex,
        }
      }),
    }
  }

  function ensureMemory(fishId: string, speciesId: string): FishFeedingMemory {
    let mem = fishMemories.get(fishId)
    if (!mem) {
      const profile = getSpeciesFeedingProfile(speciesId)
      const [minDelay, maxDelay] = profile.reactionDelayS
      mem = {
        reactionDelayRemaining: minDelay + rand() * (maxDelay - minDelay),
        biteCoastRemaining: 0,
        nipPulseRemaining: 0,
        satiation: 0,
        blockedMorsels: new Map(),
        lastKnownFoodEpoch: foodEpoch,
      }
      fishMemories.set(fishId, mem)
    } else if (mem.lastKnownFoodEpoch !== foodEpoch) {
      // Fresh pinch excites fish again, slightly easing satiation and setting a natural staggered reaction.
      const profile = getSpeciesFeedingProfile(speciesId)
      const [minDelay, maxDelay] = profile.reactionDelayS
      mem.lastKnownFoodEpoch = foodEpoch
      mem.satiation = Math.max(0, mem.satiation - 1.5)
      if (!mem.targetMorselId) {
        mem.reactionDelayRemaining = minDelay + rand() * (maxDelay - minDelay)
      }
    }
    return mem
  }

  function dropFood(
    bounds: AxisAlignedBox,
    options: FeedingDropOptions = {},
    callbacks?: FeedingDropCallbacks,
  ): number {
    if (options.mode && options.mode !== 'mix') return dropSelectedFood(bounds, options.mode, options, callbacks)
    const surfaceY = Number.isFinite(options.surfaceY) ? options.surfaceY! : WATER_SURFACE_Y
    const defaultZ = clamp(-0.12 + (rand() - 0.5) * 0.56, bounds.min.z + 0.45, Math.min(bounds.max.z - 0.45, 0.65))
    const rawZ = Number.isFinite(options.z)
      ? clamp(options.z!, bounds.min.z + 0.4, bounds.max.z - 0.32)
      : defaultZ
    const safeHalfX = safeLateralHalfWidth(bounds, rawZ, 0.65, callbacks?.maxAbsXAtDepth)
    const laneOffset = AUTO_DROP_X_OFFSETS[dropSequence % AUTO_DROP_X_OFFSETS.length]!
    const autoX = laneOffset * safeHalfX * 0.78 + (rand() - 0.5) * 0.28
    const centerX = Number.isFinite(options.x)
      ? clamp(options.x!, -safeHalfX, safeHalfX)
      : clamp(autoX, -safeHalfX, safeHalfX)
    dropSequence++
    foodEpoch++

    const pelletCount = clamp(
      Math.round(options.pelletCount ?? FEEDING_LIMITS.PINCH_PELLET_COUNT),
      0,
      FEEDING_LIMITS.MAX_ACTIVE_MORSELS,
    )
    const flakeCount = clamp(
      Math.round(options.flakeCount ?? FEEDING_LIMITS.PINCH_FLAKE_COUNT),
      0,
      FEEDING_LIMITS.MAX_ACTIVE_MORSELS,
    )
    const totalSpawned = pelletCount + flakeCount
    if (totalSpawned === 0) return 0

    // Enter right inside the visible upper water column beneath the shimmering waterline
    // (camera at y=-0.45, z=8.0, fov=39deg puts the top visible edge near y = -0.45 + (8 - z)*0.354).
    const topVisibleY = -0.45 + Math.max(3.2, 8.0 - rawZ) * 0.354
    const entryY = Math.min(surfaceY - 0.05, Math.max(bounds.max.y - 0.04, topVisibleY - 0.05))

    const isRioNegro = options.habitatPreset === 'rio-negro'
    const spreadX = isRioNegro ? FEEDING_LIMITS.DEFAULT_DROP_SPREAD_X * 1.48 : FEEDING_LIMITS.DEFAULT_DROP_SPREAD_X
    const spreadZ = isRioNegro ? FEEDING_LIMITS.DEFAULT_DROP_SPREAD_Z * 1.35 : FEEDING_LIMITS.DEFAULT_DROP_SPREAD_Z
    for (let i = 0; i < totalSpawned; i++) {
      const kind: FoodKind = i < pelletCount ? (isRioNegro ? 'bloodworm' : 'pellet') : 'flake'
      const angle = rand() * Math.PI * 2
      const radial = Math.sqrt(rand())
      const x = centerX + Math.cos(angle) * radial * spreadX
      const z = rawZ + Math.sin(angle) * radial * spreadZ
      const clampedZ = clamp(z, bounds.min.z + 0.28, bounds.max.z - 0.22)
      const zHalfX = safeLateralHalfWidth(bounds, clampedZ, 0.24, callbacks?.maxAbsXAtDepth)
      const clampedX = clamp(x, -zHalfX, zHalfX)
      const staggerY = entryY - rand() * (isRioNegro ? 0.38 : 0.22)
      const scale = kind === 'bloodworm'
        ? 1.05 + rand() * 0.42
        : kind === 'pellet'
          ? 0.85 + rand() * 0.45
          : isRioNegro
            ? 1.15 + rand() * 0.48
            : 0.88 + rand() * 0.48
      const palette = kind === 'bloodworm'
        ? BLOODWORM_COLORS
        : kind === 'pellet'
          ? PELLET_COLORS
          : isRioNegro
            ? RIO_NEGRO_FLAKE_COLORS
            : FLAKE_COLORS

      morsels.push({
        id: nextEntityId++,
        kind,
        phase: 'falling',
        position: { x: clampedX, y: staggerY, z: clampedZ },
        velocity: {
          x: Math.cos(angle) * (0.10 + rand() * 0.18),
          y: kind === 'bloodworm'
            ? -(0.28 + rand() * 0.20)
            : kind === 'pellet'
              ? -(0.58 + rand() * 0.42)
              : -(isRioNegro ? 0.11 + rand() * 0.12 : 0.22 + rand() * 0.22),
          z: Math.sin(angle) * (0.07 + rand() * 0.12),
        },
        rotation: {
          x: rand() * Math.PI * 2,
          y: rand() * Math.PI * 2,
          z: rand() * Math.PI * 2,
        },
        angularVelocity: kind === 'bloodworm'
          ? { x: (rand() - 0.5) * 1.9, y: (rand() - 0.5) * 2.2, z: (rand() - 0.5) * 1.8 }
          : kind === 'pellet'
            ? { x: (rand() - 0.5) * 1.4, y: (rand() - 0.5) * 1.4, z: (rand() - 0.5) * 1.4 }
            : { x: (rand() - 0.5) * 2.4, y: (rand() - 0.5) * 1.8, z: (rand() - 0.5) * 2.8 },
        scale,
        radius: kind === 'bloodworm' ? 0.044 * scale : kind === 'pellet' ? 0.031 * scale : 0.042 * scale,
        terminalSinkSpeed: kind === 'bloodworm'
          ? 0.16 + rand() * 0.09
          : kind === 'pellet'
            ? 0.30 + rand() * 0.13
            : isRioNegro
              ? 0.055 + rand() * 0.045
              : 0.10 + rand() * 0.075,
        drag: kind === 'bloodworm' ? 4.8 : kind === 'pellet' ? 4.2 : 6.4,
        flutterAmp: kind === 'bloodworm' ? 0.12 + rand() * 0.08 : kind === 'pellet' ? 0.05 : 0.24 + rand() * 0.14,
        flutterFreq: kind === 'bloodworm' ? 2.8 + rand() * 1.2 : kind === 'pellet' ? 1.4 + rand() * 0.7 : 2.2 + rand() * 1.3,
        flutterPhase: rand() * Math.PI * 2,
        colorHex: palette[Math.floor(rand() * palette.length)]!,
        ageSeconds: 0,
        settledSeconds: 0,
        maxSettledSeconds:
          FEEDING_LIMITS.MIN_SETTLED_LIFETIME_S
          + rand() * (FEEDING_LIMITS.MAX_SETTLED_LIFETIME_S - FEEDING_LIMITS.MIN_SETTLED_LIFETIME_S),
      })
      if (kind === 'pellet' || kind === 'bloodworm') {
        callbacks?.onPelletEntry?.({ x: clampedX, y: surfaceY, z: clampedZ }, scale / 1.3)
      }
    }
    trimToCap(morsels, FEEDING_LIMITS.MAX_ACTIVE_MORSELS, item => item.phase === 'settled')

    if (options.legacySurfaceRipples !== false) {
      // Spawn 4 concentric expanding underwater surface-entry ripple rings placed on
      // the visible shimmering ceiling band directly above the drop column.
      const rippleZ = clamp(Math.min(rawZ - 1.35, -1.95), bounds.min.z + 0.55, -1.65)
      for (let i = 0; i < 4; i++) {
        const rx = centerX + (rand() - 0.5) * 0.72
        const rz = rippleZ + (rand() - 0.5) * 0.38
        spawnRipple(
          rx,
          surfaceY - 0.045,
          rz,
          0.05 + i * 0.025,
          0.58 + rand() * 0.28,
          1.15 + rand() * 0.45,
        )
      }
    }

    // Spawn 12 delicate entrained plunge micro-bubbles that dive briefly then rise to pop.
    for (let i = 0; i < 12; i++) {
      const bx = centerX + (rand() - 0.5) * 0.85
      const bz = rawZ + (rand() - 0.5) * 0.42
      const clampedBz = clamp(bz, bounds.min.z + 0.25, bounds.max.z - 0.22)
      const bHalfX = safeLateralHalfWidth(bounds, clampedBz, 0.22, callbacks?.maxAbsXAtDepth)
      spawnBubble(
        { x: clamp(bx, -bHalfX, bHalfX), y: entryY - rand() * 0.14, z: clampedBz },
        -(0.32 + rand() * 0.42),
        0.016 + rand() * 0.013,
        surfaceY - 0.02,
      )
    }

    return totalSpawned
  }

  function dropSelectedFood(
    bounds: AxisAlignedBox, mode: Exclude<ReefFoodMode, 'mix'>, options: FeedingDropOptions, callbacks?: FeedingDropCallbacks,
  ): number {
    const recipe = SELECTED_FOODS[mode]
    const surfaceY = Number.isFinite(options.surfaceY) ? options.surfaceY! : WATER_SURFACE_Y
    const lanes = options.planktonLanes
    const plankton = recipe.kind === 'plankton'
    const wafer = recipe.kind === 'wafer'
    const rawZ = options.z ?? (wafer ? 0.62 : plankton ? 0.15 : -2.15)
    const centerZ = clamp(rawZ, bounds.min.z + 0.4, bounds.max.z - 0.35)
    const halfWidth = safeLateralHalfWidth(bounds, centerZ, 0.45, callbacks?.maxAbsXAtDepth)
    const centerX = clamp(options.x ?? AUTO_DROP_X_OFFSETS[dropSequence % AUTO_DROP_X_OFFSETS.length]! * halfWidth, -halfWidth, halfWidth)
    const cloudY = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.59
    let count = 0
    dropSequence++
    for (let i = 0; i < recipe.count; i++) {
      const lane = plankton && lanes?.length && i < 15 ? lanes[i % lanes.length] : undefined
      const scale = 0.68 + rand() * 0.6
      const angle = rand() * Math.PI * 2
      const spread = Math.sqrt(rand()) * (lane ? 0.26 : plankton ? 1.45 : wafer ? 0.86 : 0.66)
      const z = clamp((lane?.z ?? centerZ) + Math.sin(angle) * spread * 0.56, bounds.min.z + 0.24, bounds.max.z - 0.22)
      const xLimit = safeLateralHalfWidth(bounds, z, 0.22, callbacks?.maxAbsXAtDepth)
      const x = clamp((lane?.x ?? centerX) + Math.cos(angle) * spread, -xLimit, xLimit)
      const y = plankton
        ? (lane?.y ?? cloudY) + (rand() - 0.5) * (lane ? 0.26 : 1.12)
        : surfaceY - 0.054 - rand() * (wafer ? 0.23 : 0.034)
      const position = { x, y, z }
      if (callbacks?.isFoodClear && !callbacks.isFoodClear(position)) continue
      const selectedPalette = options.habitatPreset === 'rio-negro'
        ? RIO_NEGRO_SELECTED_PALETTES[recipe.kind]
        : recipe.palette
      morsels.push({
        id: nextEntityId++, kind: recipe.kind, phase: 'falling', position,
        velocity: { x: 0, y: wafer ? -0.46 : 0, z: 0 },
        rotation: { x: rand() * 2.6, y: angle, z: rand() * 1.6 },
        angularVelocity: { x: wafer ? 1.3 : 0.38, y: 0.7, z: 0.56 },
        scale, radius: recipe.radius * scale, terminalSinkSpeed: 0,
        drag: recipe.drag, flutterAmp: 0, flutterFreq: 1.3 + rand() * 1.6, flutterPhase: angle,
        colorHex: selectedPalette[i % selectedPalette.length]!,
        ageSeconds: 0, settledSeconds: 0, maxSettledSeconds: 15 + rand() * 5,
        surfaceY, maxAgeSeconds: recipe.lifetime,
      })
      if (recipe.kind === 'floating-pellet') callbacks?.onPelletEntry?.({ x, y: surfaceY, z }, scale * 0.67)
      count++
    }
    if (count > 0) foodEpoch++
    trimToCap(morsels, FEEDING_LIMITS.MAX_ACTIVE_MORSELS, item => item.phase === 'settled')
    return count
  }

  function advanceSelectedMorsel(m: InternalMorsel, kind: SelectedFoodKind, dt: number, bounds: AxisAlignedBox, callbacks?: FeedingCallbacks) {
    const external = callbacks?.waterCurrentAt?.(m.position, kind)
    const current = {
      x: 0.045 * Math.sin(simulationSeconds * 0.55 + m.position.z * 0.35) + clamp(external?.x ?? 0, -0.35, 0.35),
      y: 0,
      z: 0.03 * Math.cos(simulationSeconds * 0.42 + m.position.x * 0.5) + clamp(external?.z ?? 0, -0.18, 0.18),
    }
    const target = selectedFoodVelocity(kind, m.ageSeconds, m.position.y, m.surfaceY!, simulationSeconds * m.flutterFreq + m.flutterPhase, current)
    const damp = 1 - Math.exp(-m.drag * dt)
    m.velocity.x += (target.x - m.velocity.x) * damp
    m.velocity.y += (target.y - m.velocity.y) * damp
    m.velocity.z += (target.z - m.velocity.z) * damp
    const z = clamp(m.position.z + m.velocity.z * dt, bounds.min.z + 0.18, bounds.max.z - 0.18)
    const halfWidth = safeLateralHalfWidth(bounds, z, 0.18, callbacks?.maxAbsXAtDepth)
    const x = clamp(m.position.x + m.velocity.x * dt, -halfWidth, halfWidth)
    const floorOffset = kind === 'plankton' ? 0.12 : kind === 'wafer' ? 0.014 * m.scale : m.radius
    const floor = (callbacks?.sandHeightAt?.(x, z) ?? bounds.min.y) + floorOffset
    const y = clamp(m.position.y + m.velocity.y * dt, floor, m.surfaceY! - 0.042)
    const next = { x, y, z }
    const clear = (end: Vec3) => callbacks?.canFoodMove
      ? callbacks.canFoodMove(m.position, end, m.radius)
      : (callbacks?.isFoodClear?.(end) ?? true)

    let hitSupport = false
    if (clear(next)) {
      m.position = next
      hitSupport = y === floor
    } else {
      const slideFloor = (callbacks?.sandHeightAt?.(m.position.x, m.position.z) ?? bounds.min.y) + floorOffset
      const slide = { x: m.position.x, y: Math.max(y, slideFloor), z: m.position.z }
      if (clear(slide)) {
        m.position = slide
        hitSupport = slide.y === slideFloor
      } else {
        hitSupport = kind === 'wafer' && slide.y < m.position.y
      }
    }
    if (kind !== 'plankton' && hitSupport) {
      m.phase = 'settled'
      m.velocity = { x: 0, y: 0, z: 0 }
      if (kind === 'wafer') m.rotation = { x: 0, y: m.rotation.y, z: 0 }
      return
    }
    m.rotation.x += m.angularVelocity.x * dt
    m.rotation.y += m.angularVelocity.y * dt
    m.rotation.z += m.angularVelocity.z * dt
  }

  function stepParticles(dt: number, bounds: AxisAlignedBox, callbacks?: FeedingCallbacks): void {
    simulationSeconds += dt

    // 1. Advance food morsels.
    for (let i = morsels.length - 1; i >= 0; i--) {
      const m = morsels[i]!
      if (m.phase === 'consumed') {
        morsels.splice(i, 1)
        continue
      }
      m.ageSeconds += dt
      if (isSelectedFood(m.kind) && m.phase === 'falling') {
        if (m.ageSeconds >= m.maxAgeSeconds!) morsels.splice(i, 1)
        else advanceSelectedMorsel(m, m.kind, dt, bounds, callbacks)
        continue
      }
      const sandY = callbacks?.sandHeightAt?.(m.position.x, m.position.z) ?? bounds.min.y

      if (m.phase === 'falling') {
        if (m.ageSeconds > FEEDING_LIMITS.MAX_FALLING_LIFETIME_S) {
          morsels.splice(i, 1)
          continue
        }
        // Gentle shared-rhythm reef current + flake flutter sway + optional WebGPU powerhead advection.
        const currentX = 0.085 * Math.sin(simulationSeconds * 0.55 + m.position.y * 0.65 + m.position.z * 0.35)
        const currentZ = 0.035 * Math.cos(simulationSeconds * 0.42 + m.position.x * 0.5)
        const extraCurrent = callbacks?.waterCurrentAt?.(m.position, m.kind)
        const extraVx = extraCurrent && Number.isFinite(extraCurrent.x) ? clamp(extraCurrent.x, -0.35, 0.35) : 0
        const extraVy = extraCurrent?.y !== undefined && Number.isFinite(extraCurrent.y) ? clamp(extraCurrent.y, -0.08, 0.08) : 0
        const extraVz = extraCurrent?.z !== undefined && Number.isFinite(extraCurrent.z) ? clamp(extraCurrent.z, -0.18, 0.18) : 0
        const flutterAngle = simulationSeconds * m.flutterFreq + m.flutterPhase
        const targetVx = currentX + extraVx + Math.sin(flutterAngle) * m.flutterAmp
        const targetVz = currentZ + extraVz + Math.cos(flutterAngle * 0.83) * m.flutterAmp * 0.65
        const targetVy = -m.terminalSinkSpeed * (m.kind === 'flake' ? 0.82 + 0.24 * Math.cos(flutterAngle * 1.4) : 1) + extraVy

        const damp = 1 - Math.exp(-m.drag * dt)
        m.velocity.x += (targetVx - m.velocity.x) * damp
        m.velocity.y += (targetVy - m.velocity.y) * damp
        m.velocity.z += (targetVz - m.velocity.z) * damp

        const proposed: MutableVec3 = {
          x: m.position.x + m.velocity.x * dt,
          y: m.position.y + m.velocity.y * dt,
          z: m.position.z + m.velocity.z * dt,
        }
        const zClamped = clamp(proposed.z, bounds.min.z + 0.16, bounds.max.z - 0.14)
        const halfX = safeLateralHalfWidth(bounds, zClamped, 0.16, callbacks?.maxAbsXAtDepth)
        proposed.z = zClamped
        proposed.x = clamp(proposed.x, -halfX, halfX)

        const nextSandY = callbacks?.sandHeightAt?.(proposed.x, proposed.z) ?? sandY
        const floorY = nextSandY + m.radius * 0.85

        if (proposed.y <= floorY) {
          m.position = { x: proposed.x, y: floorY, z: proposed.z }
          m.velocity = { x: 0, y: 0, z: 0 }
          m.phase = 'settled'
          if (m.kind === 'flake') {
            m.rotation.x = Math.PI * 0.5
          }
        } else if (callbacks?.isFoodClear && !callbacks.isFoodClear(proposed)) {
          // Try gently rolling off rock/coral toward front open water before settling on the ledge.
          const slideCandidates: Vec3[] = [
            { x: m.position.x, y: proposed.y, z: Math.min(bounds.max.z - 0.16, m.position.z + 0.06) },
            { x: clamp(m.position.x + 0.06, -halfX, halfX), y: proposed.y, z: m.position.z },
            { x: clamp(m.position.x - 0.06, -halfX, halfX), y: proposed.y, z: m.position.z },
          ]
          const clearSlide = slideCandidates.find(c => callbacks.isFoodClear!(c))
          if (clearSlide) {
            m.position = clearSlide
          } else {
            m.velocity = { x: 0, y: 0, z: 0 }
            m.phase = 'settled'
          }
        } else {
          m.position = proposed
          m.rotation.x += m.angularVelocity.x * dt
          m.rotation.y += m.angularVelocity.y * dt
          m.rotation.z += m.angularVelocity.z * dt
        }
      } else {
        m.settledSeconds += dt
        if (m.settledSeconds >= m.maxSettledSeconds) {
          morsels.splice(i, 1)
        }
      }
    }

    // 2. Advance surface ripples.
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]!
      r.ageSeconds += dt
      if (r.ageSeconds >= r.durationSeconds) {
        ripples.splice(i, 1)
      }
    }

    // 3. Advance entrained micro-bubbles (buoyant rise back to surface).
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]!
      b.ageSeconds += dt
      const extraBubbleCurrent = callbacks?.waterCurrentAt?.(b.position, 'flake')
      const bubbleAdvX = extraBubbleCurrent && Number.isFinite(extraBubbleCurrent.x)
        ? clamp(extraBubbleCurrent.x, -0.35, 0.35) * 0.45
        : 0
      const bubbleAdvZ = extraBubbleCurrent?.z !== undefined && Number.isFinite(extraBubbleCurrent.z)
        ? clamp(extraBubbleCurrent.z, -0.18, 0.18) * 0.45
        : 0
      b.velocity.y += (0.58 - b.velocity.y) * (1 - Math.exp(-3.4 * dt))
      b.velocity.x *= Math.exp(-2.8 * dt)
      b.velocity.z *= Math.exp(-2.8 * dt)
      b.position.x += (b.velocity.x + bubbleAdvX + Math.sin(simulationSeconds * 5.2 + b.wobblePhase) * 0.03) * dt
      b.position.y += b.velocity.y * dt
      b.position.z += (b.velocity.z + bubbleAdvZ + Math.cos(simulationSeconds * 4.4 + b.wobblePhase) * 0.02) * dt
      if (b.ageSeconds >= b.maxAgeSeconds || b.position.y >= b.surfaceY) {
        bubbles.splice(i, 1)
      }
    }

    // 4. Advance dissolving bite crumbs.
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const c = crumbs[i]!
      c.ageSeconds += dt
      const extraCrumbCurrent = callbacks?.waterCurrentAt?.(c.position, 'flake')
      const crumbAdvX = extraCrumbCurrent && Number.isFinite(extraCrumbCurrent.x)
        ? clamp(extraCrumbCurrent.x, -0.35, 0.35) * 0.60
        : 0
      const crumbAdvZ = extraCrumbCurrent?.z !== undefined && Number.isFinite(extraCrumbCurrent.z)
        ? clamp(extraCrumbCurrent.z, -0.18, 0.18) * 0.60
        : 0
      c.velocity.x *= Math.exp(-4.2 * dt)
      c.velocity.y = c.velocity.y * Math.exp(-3.5 * dt) - 0.04 * dt
      c.velocity.z *= Math.exp(-4.2 * dt)
      c.position.x += (c.velocity.x + crumbAdvX) * dt
      c.position.y += c.velocity.y * dt
      c.position.z += (c.velocity.z + crumbAdvZ) * dt
      if (c.ageSeconds >= c.durationSeconds) {
        crumbs.splice(i, 1)
      }
    }
  }

  function stepFishFeeding(
    dt: number,
    actors: readonly FeedingActor[],
    bounds: AxisAlignedBox,
    callbacks?: FeedingCallbacks,
  ): { overrides: Map<string, FeedingPoseOverride>; bites: FeedingBiteEvent[] } {
    const overrides = new Map<string, FeedingPoseOverride>()
    const bites: FeedingBiteEvent[] = []
    const activeIds = new Set(actors.map(a => a.id))

    // Decay satiation & blocked-morsel timers for known fish; prune removed actors.
    for (const [fishId, mem] of [...fishMemories.entries()]) {
      if (!activeIds.has(fishId)) {
        fishMemories.delete(fishId)
        continue
      }
      mem.satiation = Math.max(0, mem.satiation - dt * 0.14)
      mem.biteCoastRemaining = Math.max(0, mem.biteCoastRemaining - dt)
      mem.nipPulseRemaining = Math.max(0, mem.nipPulseRemaining - dt)
      for (const [morselId, ttl] of [...mem.blockedMorsels.entries()]) {
        if (ttl <= dt) mem.blockedMorsels.delete(morselId)
        else mem.blockedMorsels.set(morselId, ttl - dt)
      }
    }

    const edibleMorsels = morsels.filter(m => m.phase !== 'consumed')
    if (edibleMorsels.length === 0) {
      // Let any fish still finishing its post-bite coast finish gracefully.
      for (const actor of actors) {
        const mem = fishMemories.get(actor.id)
        if (!mem) continue
        mem.targetMorselId = undefined
        if (actor.stopped || mem.biteCoastRemaining <= 0) continue
        const profile = getSpeciesFeedingProfile(actor.speciesId)
        if (profile.mode === 'cave-resident' || profile.mode === 'benthic-crawler') continue
        const coastSpeed = actor.speed * Math.exp(-dt * 2.2)
        const nextPos = advanceAlongHeading(actor.position, actor.yaw, actor.pitch, coastSpeed * dt)
        const clamped = clampInsideWater(nextPos, bounds, 0.16, 0.16, 0.16, callbacks?.maxAbsXAtDepth)
        const canMove = callbacks?.canSwim ? callbacks.canSwim(actor.id, clamped) : true
        overrides.set(actor.id, {
          position: canMove ? clamped : { ...actor.position },
          yaw: actor.yaw,
          pitch: actor.pitch * Math.exp(-dt * 3.5),
          bank: actor.bank * Math.exp(-dt * 4.5),
          speed: canMove ? coastSpeed : actor.speed * Math.exp(-dt * 8),
          yawVelocityRadPerSec: actor.yawVelocityRadPerSec * Math.exp(-dt * 5),
          pitchVelocityRadPerSec: actor.pitchVelocityRadPerSec * Math.exp(-dt * 5),
          effortMultiplier: 1.05,
          nipPulse: clamp(mem.nipPulseRemaining / NIP_PULSE_SECONDS, 0, 1),
        })
      }
      return { overrides, bites }
    }

    const morselById = new Map(edibleMorsels.map(m => [m.id, m]))
    const claimCounts = new Map<number, number>()
    for (const actor of actors) {
      const mem = fishMemories.get(actor.id)
      if (mem?.targetMorselId !== undefined && morselById.has(mem.targetMorselId)) {
        claimCounts.set(mem.targetMorselId, (claimCounts.get(mem.targetMorselId) ?? 0) + 1)
      }
    }

    const demersalCeilingY = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.48
    const surfaceY = Math.max(WATER_SURFACE_Y, bounds.max.y + 0.3)

    for (const actor of actors) {
      if (actor.stopped) continue
      const profile = getSpeciesFeedingProfile(actor.speciesId)
      if (profile.mode === 'cave-resident') continue

      const mem = ensureMemory(actor.id, actor.speciesId)

      // Post-bite satisfied coast before choosing next morsel.
      if (mem.biteCoastRemaining > 0) {
        if (profile.mode === 'benthic-crawler') continue
        const coastSpeed = Math.max(actor.cruiseSpeed * 0.45, actor.speed * Math.exp(-dt * 2.0))
        const nipLift = mem.nipPulseRemaining > 0 ? -0.18 * Math.sin((mem.nipPulseRemaining / NIP_PULSE_SECONDS) * Math.PI) : 0
        const nextPitch = clamp(actor.pitch * Math.exp(-dt * 3.2) + nipLift * dt * 2.5, -profile.maxFeedingPitchRad, profile.maxFeedingPitchRad)
        const nextPos = clampInsideWater(
          advanceAlongHeading(actor.position, actor.yaw, nextPitch, coastSpeed * dt),
          bounds,
          0.16,
          0.16,
          0.16,
          callbacks?.maxAbsXAtDepth,
        )
        const clear = callbacks?.canSwim ? callbacks.canSwim(actor.id, nextPos) : true
        overrides.set(actor.id, {
          position: clear ? nextPos : { ...actor.position },
          yaw: actor.yaw,
          pitch: nextPitch,
          bank: actor.bank * Math.exp(-dt * 4.5),
          speed: clear ? coastSpeed : actor.speed * Math.exp(-dt * 8),
          yawVelocityRadPerSec: actor.yawVelocityRadPerSec * Math.exp(-dt * 5),
          pitchVelocityRadPerSec: (nextPitch - actor.pitch) / Math.max(dt, 1e-6),
          effortMultiplier: 1.12,
          nipPulse: clamp(mem.nipPulseRemaining / NIP_PULSE_SECONDS, 0, 1),
        })
        continue
      }

      if (mem.satiation >= profile.maxBitesPerBout) {
        mem.targetMorselId = undefined
        continue
      }

      // Stagger reaction so fish notice food naturally instead of snapping in unison.
      if (mem.reactionDelayRemaining > 0) {
        mem.reactionDelayRemaining = Math.max(0, mem.reactionDelayRemaining - dt)
        continue
      }

      // Validate current target or pick the best available morsel.
      let target = mem.targetMorselId !== undefined ? morselById.get(mem.targetMorselId) : undefined
      if (target && (target.phase === 'consumed' || mem.blockedMorsels.has(target.id))) {
        target = undefined
        mem.targetMorselId = undefined
      }
      if (target) {
        const dist = distance3(actor.position, target.position)
        if (dist > profile.maxPursuitRangeM * 1.18) {
          target = undefined
          mem.targetMorselId = undefined
        }
      }

      if (!target) {
        const fwdX = Math.sin(actor.yaw)
        const fwdZ = Math.cos(actor.yaw)
        let best: InternalMorsel | undefined
        let bestScore = Infinity
        for (const candidate of edibleMorsels) {
          if (candidate.phase === 'consumed' || mem.blockedMorsels.has(candidate.id)) continue
          const preference = isSelectedFood(candidate.kind) ? reefFoodPreference(actor.speciesId, candidate.kind) : undefined
          // The garden eel colony catches plankton from fixed burrows.
          if (preference === 0 || (candidate.kind === 'plankton' && actor.speciesId === SPOTTED_GARDEN_EEL_ID)) continue
          const sandAtCandidate = callbacks?.sandHeightAt?.(candidate.position.x, candidate.position.z) ?? bounds.min.y
          if (profile.mode === 'benthic-crawler') {
            if (candidate.position.z > INVERTEBRATE_MAX_SAND_Z) continue
            if (candidate.phase !== 'settled' && candidate.position.y > sandAtCandidate + 0.22) continue
          } else if (profile.mode === 'demersal') {
            if (candidate.phase !== 'settled' && candidate.position.y > demersalCeilingY) continue
          }
          const dist = distance3(actor.position, candidate.position)
          if (dist > profile.maxPursuitRangeM) continue
          const claims = claimCounts.get(candidate.id) ?? 0
          const dx = candidate.position.x - actor.position.x
          const dz = candidate.position.z - actor.position.z
          const horiz = Math.hypot(dx, dz)
          const forwardAlign = horiz > 1e-4 ? (dx * fwdX + dz * fwdZ) / horiz : 1
          const kindBonus = preference !== undefined ? -0.75 * preference : profile.preferKind === candidate.kind ? -0.22 : 0
          const fallingBonus = profile.mode === 'pelagic' && candidate.phase === 'falling' ? -0.35 : 0
          // Strongly encourage spreading across different morsels while allowing competition.
          const claimPenalty = claims * 1.90
          const turnPenalty = (1 - forwardAlign) * 0.42
          const score = dist + claimPenalty + turnPenalty + kindBonus + fallingBonus
          if (score < bestScore) {
            bestScore = score
            best = candidate
          }
        }
        if (best) {
          target = best
          mem.targetMorselId = best.id
          claimCounts.set(best.id, (claimCounts.get(best.id) ?? 0) + 1)
        }
      }

      if (!target) continue

      const length = fishRenderLength(actor.speciesId)

      // Benthic invertebrates crawl along the sand toward settled/low morsels.
      if (profile.mode === 'benthic-crawler') {
        const dx = target.position.x - actor.position.x
        const dz = Math.min(target.position.z, INVERTEBRATE_MAX_SAND_Z) - actor.position.z
        const horizDist = Math.hypot(dx, dz)
        const biteRadius = Math.max(0.11, length * 0.65)
        const reachable = !isSelectedFood(target.kind) || (callbacks?.canFoodMove?.(actor.position, target.position, 0.015) ?? true)
        if (reachable && horizDist <= biteRadius && Math.abs(target.position.y - actor.position.y) <= 0.34) {
          target.phase = 'consumed'
          morselById.delete(target.id)
          mem.targetMorselId = undefined
          mem.satiation += 1
          mem.biteCoastRemaining = profile.biteCooldownS
          spawnBiteEffects(target.position, target.colorHex, surfaceY)
          const bite: FeedingBiteEvent = Object.freeze({
            fishId: actor.id,
            speciesId: actor.speciesId,
            morselId: target.id,
            kind: target.kind,
            position: { ...target.position },
          })
          bites.push(bite)
          callbacks?.onMorselEaten?.(bite)
          continue
        }
        const desiredYaw = Math.atan2(dx, dz)
        const yawErr = wrapAngle(desiredYaw - actor.yaw)
        const maxTurnRate = (actor.turnDegreesPerSecond * Math.PI) / 180
        const yawStep = stepDampedAngularAxis({
          errorRad: yawErr,
          currentVelocityRadPerSec: actor.yawVelocityRadPerSec,
          maxRateRadPerSec: maxTurnRate * 1.35,
          maxAccelRadPerSec2: 6.5,
          proportionalGain: 5.5,
          dt,
        })
        const nextYaw = wrapAngle(actor.yaw + yawStep.stepRad)
        const crawlSpeed = Math.max(0.06, actor.cruiseSpeed * profile.speedBoost)
        const stepDist = Math.min(horizDist, crawlSpeed * dt)
        const x = actor.position.x + Math.sin(nextYaw) * stepDist
        const z = clamp(actor.position.z + Math.cos(nextYaw) * stepDist, bounds.min.z + 0.2, INVERTEBRATE_MAX_SAND_Z)
        const y = target.kind === 'wafer' && callbacks?.sandHeightAt
          ? actor.position.y + callbacks.sandHeightAt(x, z) - callbacks.sandHeightAt(actor.position.x, actor.position.z)
          : actor.position.y
        const proposed: Vec3 = { x, y, z }
        const safe = callbacks?.canSwim ? callbacks.canSwim(actor.id, proposed) : true
        if (!safe) {
          mem.blockedMorsels.set(target.id, 3.0)
          mem.targetMorselId = undefined
          continue
        }
        overrides.set(actor.id, {
          position: proposed,
          yaw: nextYaw,
          pitch: 0,
          bank: 0,
          speed: crawlSpeed,
          yawVelocityRadPerSec: yawStep.velocityRadPerSec,
          pitchVelocityRadPerSec: 0,
          effortMultiplier: 1.25,
          nipPulse: 0,
        })
        continue
      }

      // Swimming fish: mouth-tip interception & smooth damped 3D pursuit.
      const mouthPos = fishMouthPosition(actor)
      const distMouth = distance3(mouthPos, target.position)
      const distCenter = distance3(actor.position, target.position)
      const biteRadius = clamp(0.085 + length * 0.16, 0.11, 0.25)
      const closeBite = distMouth <= biteRadius || distCenter <= Math.max(biteRadius, length * 0.36)
      if (closeBite && (!isSelectedFood(target.kind) || (callbacks?.canFoodMove?.(mouthPos, target.position, 0.015) ?? true))) {
        target.phase = 'consumed'
        morselById.delete(target.id)
        mem.targetMorselId = undefined
        mem.satiation += 1
        mem.biteCoastRemaining = profile.biteCooldownS
        mem.nipPulseRemaining = NIP_PULSE_SECONDS
        spawnBiteEffects(target.position, target.colorHex, surfaceY)
        const bite: FeedingBiteEvent = Object.freeze({
          fishId: actor.id,
          speciesId: actor.speciesId,
          morselId: target.id,
          kind: target.kind,
          position: { ...target.position },
        })
        bites.push(bite)
        callbacks?.onMorselEaten?.(bite)

        const coastSpeed = Math.max(actor.cruiseSpeed * 0.55, actor.speed * 0.78)
        const nextPos = clampInsideWater(
          advanceAlongHeading(actor.position, actor.yaw, actor.pitch, coastSpeed * dt),
          bounds,
          0.16,
          0.16,
          0.16,
          callbacks?.maxAbsXAtDepth,
        )
        const clear = callbacks?.canSwim ? callbacks.canSwim(actor.id, nextPos) : true
        overrides.set(actor.id, {
          position: clear ? nextPos : { ...actor.position },
          yaw: actor.yaw,
          pitch: actor.pitch,
          bank: actor.bank * Math.exp(-dt * 4),
          speed: clear ? coastSpeed : actor.speed * 0.5,
          yawVelocityRadPerSec: actor.yawVelocityRadPerSec * 0.7,
          pitchVelocityRadPerSec: actor.pitchVelocityRadPerSec * 0.7,
          effortMultiplier: 1.25,
          nipPulse: 1,
        })
        continue
      }

      // Lead falling morsels naturally so fish intercept them cleanly instead of trailing underneath.
      const dietSpeed = target.kind === 'plankton' && reefFoodPreference(actor.speciesId, 'plankton') >= 0.9 ? 1.24 : target.kind === 'wafer' ? 0.85 : 1
      const pursueSpeed = Math.max(0.22, actor.cruiseSpeed * profile.speedBoost * dietSpeed)
      const leadSeconds = target.phase === 'falling' ? clamp(distCenter / Math.max(pursueSpeed, 0.35), 0, 0.32) : 0
      const rawAim: Vec3 = {
        x: target.position.x + target.velocity.x * leadSeconds,
        y: target.position.y + target.velocity.y * leadSeconds,
        z: target.position.z + target.velocity.z * leadSeconds,
      }
      const sandAtAim = callbacks?.sandHeightAt?.(rawAim.x, rawAim.z) ?? bounds.min.y
      const minAimY = Math.max(bounds.min.y + 0.12, sandAtAim + Math.max(0.11, fishBodyRadiusM(actor.speciesId) * 1.4))
      const aimPos: Vec3 = {
        x: rawAim.x,
        y: clamp(rawAim.y, minAimY, bounds.max.y - 0.06),
        z: rawAim.z,
      }

      // Personal-space separation from nearby peers so feeding fish swirl cleanly
      // around each other instead of crowding nose-to-nose on the same food column.
      let sepX = 0
      let sepY = 0
      let sepZ = 0
      const selfBodyR = fishBodyRadiusM(actor.speciesId)
      for (const peer of actors) {
        if (peer.id === actor.id) continue
        const peerProfile = getSpeciesFeedingProfile(peer.speciesId)
        if (peerProfile.mode === 'benthic-crawler' || peerProfile.mode === 'cave-resident') continue
        const pdx = actor.position.x - peer.position.x
        const pdy = actor.position.y - peer.position.y
        const pdz = actor.position.z - peer.position.z
        const pdist = Math.hypot(pdx, pdy, pdz)
        const minSep = selfBodyR + fishBodyRadiusM(peer.speciesId) + 0.34 * Math.max(length, fishRenderLength(peer.speciesId))
        if (pdist > 1e-4 && pdist < minSep) {
          const push = (1 - pdist / minSep) * 0.65
          sepX += (pdx / pdist) * push
          sepY += (pdy / pdist) * push * 0.45
          sepZ += (pdz / pdist) * push
        }
      }

      const dx = (aimPos.x - actor.position.x) + sepX
      const dy = (aimPos.y - actor.position.y) + sepY
      const dz = (aimPos.z - actor.position.z) + sepZ
      const horizDist = Math.hypot(dx, dz)
      const desiredYaw = horizDist > 1e-4 ? Math.atan2(dx, dz) : actor.yaw
      const yawErr = wrapAngle(desiredYaw - actor.yaw)

      const baseTurnRateRad = (actor.turnDegreesPerSecond * Math.PI) / 180
      const minTurnRadius = Math.max(0.12, fishBodyRadiusM(actor.speciesId) * 3.6)
      const maxYawRate = computeMaxBiomechanicalYawRate(
        Math.max(actor.speed, actor.cruiseSpeed * 0.45),
        baseTurnRateRad * 1.28,
        minTurnRadius,
        0,
        yawErr,
      )
      const archetype = getRigArchetypeForSpecies(actor.speciesId)
      const largeCruiser = archetype === 'labriform_rigid_disc' || archetype === 'labriform_cruiser' || archetype === 'banner_hoverer'
      const yawStep = stepDampedAngularAxis({
        errorRad: yawErr,
        currentVelocityRadPerSec: actor.yawVelocityRadPerSec,
        maxRateRadPerSec: maxYawRate,
        maxAccelRadPerSec2: largeCruiser ? 9.5 : 15.0,
        proportionalGain: largeCruiser ? 6.5 : 9.5,
        dt,
      })
      const nextYaw = wrapAngle(actor.yaw + yawStep.stepRad)

      const pitchLimit = Math.max(
        profile.maxFeedingPitchRad,
        maxMetricPitchRadForSpecies(actor.speciesId, horizDist, dy),
      )
      const rawDesiredPitch = -Math.atan2(dy, Math.max(horizDist, 0.04))
      const desiredPitch = clamp(rawDesiredPitch, -pitchLimit, pitchLimit)
      const pitchStep = stepDampedAngularAxis({
        errorRad: desiredPitch - actor.pitch,
        currentVelocityRadPerSec: actor.pitchVelocityRadPerSec,
        maxRateRadPerSec: 1.85,
        maxAccelRadPerSec2: largeCruiser ? 5.2 : 7.8,
        proportionalGain: 5.0,
        dt,
      })
      const nextPitch = clamp(actor.pitch + pitchStep.stepRad, -pitchLimit, pitchLimit)

      const alignment = Math.max(0.28, 0.5 + 0.5 * Math.cos(yawErr))
      const closeEase = distMouth < 0.34 ? 0.65 + 0.35 * (distMouth / 0.34) : 1
      const targetSpeed = pursueSpeed * alignment * closeEase
      const nextSpeed = actor.speed + (targetSpeed - actor.speed) * (1 - Math.exp(-dt * 5.2))

      const targetBank = clamp(-yawStep.velocityRadPerSec * 0.12, -0.18, 0.18)
      const nextBank = actor.bank + (targetBank - actor.bank) * Math.min(1, dt * 6.0)

      const candidatePos = clampInsideWater(
        advanceAlongHeading(actor.position, nextYaw, nextPitch, nextSpeed * dt),
        bounds,
        0.16,
        0.10,
        0.16,
        callbacks?.maxAbsXAtDepth,
      )

      let chosenPos: Vec3 | undefined
      let chosenYaw = nextYaw
      let chosenPitch = nextPitch
      let chosenSpeed = nextSpeed

      if (!callbacks?.canSwim || callbacks.canSwim(actor.id, candidatePos)) {
        chosenPos = candidatePos
      } else {
        // Obstacle-safe local detour (lift over rock, glide left/right, or slow step).
        const detours: Array<{ yaw: number; pitch: number; speedScale: number }> = [
          { yaw: nextYaw, pitch: clamp(nextPitch - 0.28, -pitchLimit, pitchLimit), speedScale: 0.75 },
          { yaw: wrapAngle(nextYaw + 0.52), pitch: nextPitch * 0.5, speedScale: 0.72 },
          { yaw: wrapAngle(nextYaw - 0.52), pitch: nextPitch * 0.5, speedScale: 0.72 },
          { yaw: nextYaw, pitch: nextPitch, speedScale: 0.35 },
        ]
        for (const detour of detours) {
          const altSpeed = nextSpeed * detour.speedScale
          const altPos = clampInsideWater(
            advanceAlongHeading(actor.position, detour.yaw, detour.pitch, altSpeed * dt),
            bounds,
            0.16,
            0.10,
            0.16,
            callbacks?.maxAbsXAtDepth,
          )
          if (callbacks.canSwim(actor.id, altPos)) {
            chosenPos = altPos
            chosenYaw = detour.yaw
            chosenPitch = detour.pitch
            chosenSpeed = altSpeed
            break
          }
        }
      }

      if (!chosenPos) {
        // Release this morsel temporarily so normal reef obstacle routing steers cleanly around rock.
        mem.blockedMorsels.set(target.id, 3.5)
        mem.targetMorselId = undefined
        continue
      }

      overrides.set(actor.id, {
        position: chosenPos,
        yaw: chosenYaw,
        pitch: chosenPitch,
        bank: nextBank,
        speed: chosenSpeed,
        yawVelocityRadPerSec: yawStep.velocityRadPerSec,
        pitchVelocityRadPerSec: pitchStep.velocityRadPerSec,
        effortMultiplier: clamp(profile.speedBoost * 0.9, 1.05, 1.75),
        nipPulse: 0,
      })
    }

    return { overrides, bites }
  }

  return Object.freeze({
    dropFood,

    step(
      dtSeconds: number,
      actors: readonly FeedingActor[],
      bounds: AxisAlignedBox,
      callbacks?: FeedingCallbacks,
    ): FeedingStepResult {
      if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
        return {
          overrides: new Map(),
          bites: [],
          activeFoodCount: morsels.length,
          snapshot: buildSnapshot(),
        }
      }
      stepParticles(dtSeconds, bounds, callbacks)
      const { overrides, bites } = stepFishFeeding(dtSeconds, actors, bounds, callbacks)
      return {
        overrides,
        bites,
        activeFoodCount: morsels.length,
        snapshot: buildSnapshot(),
      }
    },

    getActiveFoodCount(): number {
      return morsels.length
    },

    getSnapshot(): FeedingVisualSnapshot {
      return buildSnapshot()
    },

    hasActiveEffects(): boolean {
      return morsels.length > 0 || ripples.length > 0 || bubbles.length > 0 || crumbs.length > 0
    },

    isFishFeeding(fishId: string): boolean {
      const mem = fishMemories.get(fishId)
      if (!mem) return false
      return (mem.targetMorselId !== undefined && morsels.length > 0) || mem.biteCoastRemaining > 0
    },

    findPlankton(head, reach, clear) {
      let nearest: InternalMorsel | undefined
      let nearestDistance = reach
      for (const morsel of morsels) {
        if (morsel.kind !== 'plankton' || morsel.phase !== 'falling') continue
        const distance = distance3(head, morsel.position)
        if (distance > nearestDistance || (clear && !clear(head, morsel.position, 0.018))) continue
        nearestDistance = distance
        nearest = morsel
      }
      return nearest && { id: nearest.id, position: nearest.position }
    },

    eatPlankton(id, head, reach, clear) {
      const morsel = morsels.find(item => item.id === id && item.kind === 'plankton' && item.phase === 'falling')
      if (!morsel || distance3(head, morsel.position) > reach || (clear && !clear(head, morsel.position, 0.018))) return false
      morsel.phase = 'consumed'
      return true
    },

    clear(): void {
      morsels.length = 0
      ripples.length = 0
      bubbles.length = 0
      crumbs.length = 0
      fishMemories.clear()
    },
  })
}
