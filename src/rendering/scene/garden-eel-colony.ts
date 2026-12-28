import * as THREE from 'three'
import { FLAGTAIL_GROUPER_ID, SPOTTED_GARDEN_EEL_ID } from '../../lib/fish'
import type { ServiceConfig } from '../../lib/services'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { evaluateAragoniteSandWorldY, FRONT_SAND_EDGE_Z, type RockFootprint } from './aragonite-sand'
import { FISH_RENDER_LENGTH_INCHES, fishRenderLength } from './fish-scale'
import { seedForId } from './motion'

export type GardenEelBurrowSite = Readonly<{
  x: number
  sandY: number
  z: number
  facingYaw: number
  emergedHeightFraction: number
}>

export type GardenEelCompanionDescriptor = Readonly<{
  id: string
  serviceId: string
  index: number
}>

export type GardenEelRuntimeState = {
  readonly id: string
  readonly burrow: GardenEelBurrowSite
  /** 1 = fully emerged swaying in current, 0 = deeply retracted tail-first in sand burrow. */
  emergence: number
  /** Remaining alarm hold timer (seconds) before gradual re-emergence begins. */
  alarmSeconds: number
  /** Optional wave propagation delay (seconds) before responding to a distant colony startle. */
  pendingAlarmDelaySeconds: number
  /** Continuous sway phase (radians), frozen on Pause / prefers-reduced-motion. */
  swayPhase: number
  /** Countdown (seconds) until the next brief plankton-picking strike. */
  nextStrikeSeconds: number
  /** Active strike progress (seconds since strike started; < 0 when idle). */
  strikeElapsedSeconds: number
  /** Current world-space facing yaw (radians), smoothly turning toward reef flow. */
  facingYaw: number
  /** Smoothed current lean magnitude (0..1) driven by reefFlow. */
  flowLean: number
  /** Active plankton-picking lunge intensity (0..1). */
  strikeIntensity: number
  planktonReach?: number
}

export type GardenEelSwimmerThreat = Readonly<{
  id: string
  speciesId: string
  position: Vec3
  speed: number
  hunting?: boolean
}>

export type GardenEelStepInput = Readonly<{
  dtSeconds: number
  paused: boolean
  reducedMotion: boolean
  swimmers: readonly GardenEelSwimmerThreat[]
  pointerWorld?: Vec3 | null
  flowIntensity?: number
  flowDirectionX?: number
  findPlankton?: (id: string, head: Vec3, reach: number) => { id: number; position: Vec3 } | undefined
  eatPlankton?: (id: number, head: Vec3, reach: number) => boolean
}>

/** Minimum total colony size when at least one service picks `spotted-garden-eel`. */
export const GARDEN_EEL_MIN_COLONY_SIZE = 3
/** Maximum concurrent foreground burrow sites so open sand never crowds. */
export const GARDEN_EEL_MAX_COLONY_SIZE = 6

/** Horizontal buffer (meters) around rock/clam ellipses so burrows sit purely in open aragonite sand. */
export const GARDEN_EEL_ROCK_CLEARANCE_M = 0.24
/** Minimum separation between neighboring garden eel burrows (meters). */
export const GARDEN_EEL_BURROW_SPACING_M = 0.42
/** Minimum large-fish render length (inches) that triggers burrow retraction on close pass. */
export const GARDEN_EEL_LARGE_FISH_MIN_INCHES = 6.0
/** 3D threat distance (meters) for large passing reef fish. */
export const GARDEN_EEL_LARGE_FISH_RADIUS_M = 1.30
/** 3D threat distance (meters) for predators (`flagtail-grouper`). */
export const GARDEN_EEL_PREDATOR_RADIUS_M = 1.85
/** 3D threat distance (meters) for nearby pointer disturbance over the foreground sand. */
export const GARDEN_EEL_POINTER_RADIUS_M = 1.65
/** 3D startle radius (meters) for glass double-taps (`AQ-175`). */
export const GARDEN_EEL_GLASS_TAP_RADIUS_M = 3.60

/** Retraction / re-emergence kinematics (fraction per second). */
const RETRACT_SPEED_PER_SEC = 2.60
const EMERGE_SPEED_PER_SEC = 0.28
const STRIKE_DURATION_SECONDS = 0.44
/** Minimum visible snout tip height above sand when fully retracted (meters) so burrow stays legible & clickable. */
const RETRACTED_TIP_HEIGHT_M = 0.055

type RawBurrowCandidate = Readonly<{
  x: number
  z: number
  facingYaw: number
  emergedHeightFraction: number
}>

// Curated foreground aragonite sand colony spots in wide desktop layout:
// Angled ~1.05..1.35 rad into the cross-reef current so full sunlit spotted profiles,
// golden eyes, and 3 chocolate lateral blotches face the viewer (matching garden-eels-2.jpg!).
const WIDE_BURROW_CANDIDATES: readonly RawBurrowCandidate[] = Object.freeze([
  { x: -0.46, z: 0.46, facingYaw: 1.18, emergedHeightFraction: 0.74 },
  { x: 0.28, z: 0.36, facingYaw: 1.32, emergedHeightFraction: 0.66 },
  { x: -1.08, z: 0.64, facingYaw: 0.96, emergedHeightFraction: 0.58 },
  { x: 0.88, z: 0.60, facingYaw: 1.24, emergedHeightFraction: 0.70 },
  { x: -0.08, z: 0.76, facingYaw: 1.08, emergedHeightFraction: 0.54 },
  { x: -1.58, z: 0.44, facingYaw: 1.22, emergedHeightFraction: 0.64 },
  { x: 1.34, z: 0.46, facingYaw: 1.12, emergedHeightFraction: 0.62 },
  { x: -0.68, z: 0.22, facingYaw: 1.28, emergedHeightFraction: 0.68 },
])

// Curated foreground aragonite sand spots in portrait phone layout (halfWidth ~ 2.3).
const NARROW_BURROW_CANDIDATES: readonly RawBurrowCandidate[] = Object.freeze([
  { x: -0.28, z: 0.34, facingYaw: 1.15, emergedHeightFraction: 0.72 },
  { x: 0.32, z: 0.22, facingYaw: 1.28, emergedHeightFraction: 0.64 },
  { x: -0.72, z: 0.54, facingYaw: 0.98, emergedHeightFraction: 0.58 },
  { x: 0.68, z: 0.48, facingYaw: 1.22, emergedHeightFraction: 0.68 },
  { x: 0.04, z: 0.64, facingYaw: 1.10, emergedHeightFraction: 0.54 },
  { x: -0.88, z: 0.14, facingYaw: 1.24, emergedHeightFraction: 0.64 },
  { x: 0.88, z: 0.12, facingYaw: 1.16, emergedHeightFraction: 0.62 },
])

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function deterministicUnit(id: string, salt: number): number {
  let h = (seedForId(id) ^ salt) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function isGardenEelSpecies(speciesId: string): boolean {
  return speciesId === SPOTTED_GARDEN_EEL_ID
}

export function gardenEelCompanionId(serviceId: string, index: number): string {
  return `${serviceId}::colony-${index}`
}

export function isGardenEelCompanionId(id: string): boolean {
  return id.includes('::colony-')
}

/**
 * Resolves visual-only colony companions when 1–2 services select `spotted-garden-eel`,
 * ensuring a natural foreground sand colony (3 eels minimum) without duplicating labels or links.
 */
export function resolveGardenEelColonyCompanions(
  services: readonly ServiceConfig[],
): GardenEelCompanionDescriptor[] {
  const eelServices = services.filter(service => service.fishId === SPOTTED_GARDEN_EEL_ID)
  if (eelServices.length === 0) return []
  const needed = Math.max(0, GARDEN_EEL_MIN_COLONY_SIZE - eelServices.length)
  if (needed === 0) return []
  const lead = eelServices[0]!
  const companions: GardenEelCompanionDescriptor[] = []
  for (let index = 1; index <= needed; index++) {
    companions.push({ id: gardenEelCompanionId(lead.id, index), serviceId: lead.id, index })
  }
  return companions
}

export function isBurrowClearOfFootprints(
  x: number,
  z: number,
  contactFootprints: readonly RockFootprint[] | undefined,
  clearanceM = GARDEN_EEL_ROCK_CLEARANCE_M,
): boolean {
  if (!contactFootprints) return true
  for (const fp of contactFootprints) {
    const rx = Math.max(0.05, fp.radiusX + clearanceM)
    const rz = Math.max(0.05, fp.radiusZ + clearanceM)
    const dx = (x - fp.x) / rx
    const dz = (z - fp.z) / rz
    if (dx * dx + dz * dz < 1.0) return false
  }
  return true
}

/**
 * Selects open foreground aragonite sand burrow coordinates clear of live rock,
 * corals/clam footprints, tank glass, and other burrow sites.
 */
export function resolveGardenEelBurrowSites(
  count: number,
  narrow: boolean,
  contactFootprints: readonly RockFootprint[] | undefined,
  bounds: AxisAlignedBox,
): GardenEelBurrowSite[] {
  if (count <= 0) return []
  const targetCount = Math.min(count, GARDEN_EEL_MAX_COLONY_SIZE)
  const candidates = narrow ? NARROW_BURROW_CANDIDATES : WIDE_BURROW_CANDIDATES
  const minX = bounds.min.x + 0.32
  const maxX = bounds.max.x - 0.32
  const minZ = Math.max(bounds.min.z + 0.35, narrow ? -0.45 : -0.10)
  const maxZ = Math.min(bounds.max.z - 0.22, FRONT_SAND_EDGE_Z - 0.20)

  const selected: GardenEelBurrowSite[] = []
  const tryAdd = (raw: RawBurrowCandidate): boolean => {
    if (raw.x < minX || raw.x > maxX || raw.z < minZ || raw.z > maxZ) return false
    if (!isBurrowClearOfFootprints(raw.x, raw.z, contactFootprints)) return false
    for (const existing of selected) {
      if (Math.hypot(raw.x - existing.x, raw.z - existing.z) < GARDEN_EEL_BURROW_SPACING_M) {
        return false
      }
    }
    const sandY = evaluateAragoniteSandWorldY(raw.x, raw.z, narrow, contactFootprints)
    selected.push(Object.freeze({
      x: raw.x,
      sandY,
      z: raw.z,
      facingYaw: raw.facingYaw,
      emergedHeightFraction: raw.emergedHeightFraction,
    }))
    return true
  }

  for (const candidate of candidates) {
    if (selected.length >= targetCount) break
    tryAdd(candidate)
  }

  // Deterministic open-sand fallback grid if custom footprints blocked curated slots
  if (selected.length < targetCount) {
    const fallbackZs = [0.64, 0.44, 0.82, 0.24]
    const fallbackXs = [0, -0.5, 0.5, -1.0, 1.0, -1.5, 1.5]
    for (const z of fallbackZs) {
      for (const x of fallbackXs) {
        if (selected.length >= targetCount) break
        tryAdd({ x, z, facingYaw: 0.35, emergedHeightFraction: 0.66 })
      }
    }
  }

  return selected
}

export function createGardenEelState(id: string, burrow: GardenEelBurrowSite): GardenEelRuntimeState {
  const phaseUnit = deterministicUnit(id, 0x1a2b3c4d)
  const strikeUnit = deterministicUnit(id, 0x5e6f7a8b)
  return {
    id,
    burrow,
    emergence: 1.0,
    alarmSeconds: 0,
    pendingAlarmDelaySeconds: 0,
    swayPhase: phaseUnit * Math.PI * 2,
    nextStrikeSeconds: 2.2 + strikeUnit * 4.8,
    strikeElapsedSeconds: -1,
    facingYaw: burrow.facingYaw,
    flowLean: 0.45,
    strikeIntensity: 0,
  }
}

/**
 * Triggers localized wave-propagated tail-first alarm retraction across nearby burrows
 * in response to a glass double-tap (`AQ-175`) or acute water shock.
 */
export function triggerGardenEelStartle(
  states: readonly GardenEelRuntimeState[],
  worldPoint: Vec3,
  radiusM = GARDEN_EEL_GLASS_TAP_RADIUS_M,
): number {
  let triggered = 0
  for (const state of states) {
    const dist = Math.hypot(
      state.burrow.x - worldPoint.x,
      (state.burrow.sandY + 0.35) - worldPoint.y,
      state.burrow.z - worldPoint.z,
    )
    if (dist > radiusM) continue
    const proximity = 1 - dist / Math.max(0.01, radiusM)
    const holdSeconds = 2.4 + proximity * 1.8
    const waveDelay = Math.min(0.28, dist * 0.065)
    if (state.alarmSeconds <= 0 && waveDelay > 0.01) {
      state.pendingAlarmDelaySeconds = Math.min(
        state.pendingAlarmDelaySeconds > 0 ? state.pendingAlarmDelaySeconds : waveDelay,
        waveDelay,
      )
    }
    state.alarmSeconds = Math.max(state.alarmSeconds, holdSeconds)
    state.strikeElapsedSeconds = -1
    state.strikeIntensity = 0
    triggered++
  }
  return triggered
}

/**
 * Evaluates world-space root Y and exposed head Y for a garden eel anchored at `state.burrow`.
 * Model bind pose spans `z in [-1, +1]` (length 2.0), scaled to `fishRenderLength('spotted-garden-eel')`.
 */
export function evaluateGardenEelPose(state: GardenEelRuntimeState): Readonly<{
  rootPosition: Vec3
  headPosition: Vec3
  visibleHeightM: number
  yaw: number
}> {
  const totalLengthM = fishRenderLength(SPOTTED_GARDEN_EEL_ID)
  const maxVisibleM = totalLengthM * state.burrow.emergedHeightFraction
  const minVisibleM = Math.min(maxVisibleM * 0.2, RETRACTED_TIP_HEIGHT_M)
  const smoothEmerge = state.emergence * state.emergence * (3 - 2 * state.emergence)
  const visibleHeightM = minVisibleM + (maxVisibleM - minVisibleM) * smoothEmerge * (1 + 0.085 * (state.planktonReach ?? 0))
  const rootY = state.burrow.sandY + visibleHeightM - totalLengthM * 0.5
  const archForwardOffset = visibleHeightM * (0.24 + 0.10 * state.flowLean + 0.11 * state.strikeIntensity)
  const headX = state.burrow.x + Math.sin(state.facingYaw) * archForwardOffset
  const headZ = state.burrow.z + Math.cos(state.facingYaw) * archForwardOffset
  const headY = state.burrow.sandY + Math.max(RETRACTED_TIP_HEIGHT_M, visibleHeightM * 0.90)
  return {
    rootPosition: { x: state.burrow.x, y: rootY, z: state.burrow.z },
    headPosition: { x: headX, y: headY, z: headZ },
    visibleHeightM,
    yaw: state.facingYaw,
  }
}

/**
 * Advances all garden eels in the foreground colony by `dtSeconds`.
 * Freezes cleanly when `paused` or `reducedMotion` is true.
 */
export function stepGardenEelColony(
  states: readonly GardenEelRuntimeState[],
  input: GardenEelStepInput,
): void {
  const { dtSeconds, paused, reducedMotion, swimmers, pointerWorld } = input
  if (paused || reducedMotion || !(dtSeconds > 0) || !Number.isFinite(dtSeconds)) return

  const flowIntensity = clamp(input.flowIntensity ?? 0.5, 0.1, 1.4)
  const flowDirX = input.flowDirectionX ?? -1
  // Face slightly upstream into the water current (toward the powerhead flow origin)
  const targetFlowYawOffset = clamp(-flowDirX * 0.16 * flowIntensity, -0.26, 0.26)

  for (const state of states) {
    const pose = evaluateGardenEelPose(state)
    let alarmedNow = false

    // 1. Check nearby large swimming fish & predators
    for (const swimmer of swimmers) {
      if (swimmer.speciesId === SPOTTED_GARDEN_EEL_ID) continue
      const isPredator = swimmer.speciesId === FLAGTAIL_GROUPER_ID || Boolean(swimmer.hunting)
      const renderInches = FISH_RENDER_LENGTH_INCHES[swimmer.speciesId] ?? 3
      if (!isPredator && renderInches < GARDEN_EEL_LARGE_FISH_MIN_INCHES) continue
      const radius = isPredator ? GARDEN_EEL_PREDATOR_RADIUS_M : GARDEN_EEL_LARGE_FISH_RADIUS_M
      const dist = Math.hypot(
        swimmer.position.x - pose.headPosition.x,
        (swimmer.position.y - pose.headPosition.y) * 1.15,
        swimmer.position.z - pose.headPosition.z,
      )
      if (dist <= radius) {
        alarmedNow = true
        const hold = isPredator ? 2.6 : 1.7
        state.alarmSeconds = Math.max(state.alarmSeconds, hold)
        break
      }
    }

    // 2. Check nearby pointer disturbance over the foreground sand bed
    if (!alarmedNow && pointerWorld) {
      const distPtr = Math.hypot(
        pointerWorld.x - state.burrow.x,
        pointerWorld.y - pose.headPosition.y,
        pointerWorld.z - state.burrow.z,
      )
      if (distPtr <= GARDEN_EEL_POINTER_RADIUS_M) {
        alarmedNow = true
        state.alarmSeconds = Math.max(state.alarmSeconds, 1.45)
      }
    }

    // 3. Step wave-propagation delay & alarm countdown -> smooth tail-first retraction / cautious re-emergence
    if (state.pendingAlarmDelaySeconds > 0) {
      state.pendingAlarmDelaySeconds = Math.max(0, state.pendingAlarmDelaySeconds - dtSeconds)
    }
    const retracting = state.alarmSeconds > 0 && state.pendingAlarmDelaySeconds <= 0
    if (retracting) {
      state.emergence = clamp(state.emergence - RETRACT_SPEED_PER_SEC * dtSeconds, 0, 1)
      if (!alarmedNow) {
        state.alarmSeconds = Math.max(0, state.alarmSeconds - dtSeconds)
      }
      state.strikeElapsedSeconds = -1
      state.strikeIntensity = 0
    } else if (state.alarmSeconds <= 0) {
      state.emergence = clamp(state.emergence + EMERGE_SPEED_PER_SEC * dtSeconds, 0, 1)
    }

    // 4. Current-coupled sway phase & gentle heading alignment
    const swayRate = 1.05 + 0.55 * flowIntensity
    state.swayPhase = (state.swayPhase + dtSeconds * swayRate) % (Math.PI * 200)
    const desiredFlowLean = clamp(0.35 + 0.45 * flowIntensity, 0.2, 1.0)
    state.flowLean += (desiredFlowLean - state.flowLean) * Math.min(1, dtSeconds * 2.2)
    const food = state.emergence >= 0.78 && state.alarmSeconds <= 0
      ? input.findPlankton?.(state.id, pose.headPosition, 0.39)
      : undefined
    if (food || state.planktonReach) {
      state.planktonReach = (state.planktonReach ?? 0) + ((food ? 1 : 0) - (state.planktonReach ?? 0)) * Math.min(1, dtSeconds * 5)
    }
    let desiredYaw = state.burrow.facingYaw + targetFlowYawOffset + Math.sin(state.swayPhase * 0.42) * 0.14
    if (food) {
      const aim = Math.atan2(food.position.x - state.burrow.x, food.position.z - state.burrow.z)
      const yawError = Math.atan2(Math.sin(aim - desiredYaw), Math.cos(aim - desiredYaw))
      desiredYaw += clamp(yawError, -1.05, 1.05)
    }
    state.facingYaw += (desiredYaw - state.facingYaw) * Math.min(1, dtSeconds * (food ? 4 : 1.8))

    // 5. Brief plankton-picking strikes when calmly emerged
    if (state.emergence >= 0.78 && state.alarmSeconds <= 0) {
      if (state.strikeElapsedSeconds >= 0) {
        state.strikeElapsedSeconds += dtSeconds
        if (food && state.strikeElapsedSeconds - dtSeconds < 0.15 && state.strikeElapsedSeconds >= 0.15) {
          input.eatPlankton?.(food.id, evaluateGardenEelPose(state).headPosition, 0.28)
        }
        if (state.strikeElapsedSeconds >= STRIKE_DURATION_SECONDS) {
          state.strikeElapsedSeconds = -1
          state.strikeIntensity = 0
          const jitter = 0.5 + 0.5 * Math.sin(state.swayPhase * 1.73 + seedForId(state.id))
          state.nextStrikeSeconds = food ? 0.42 + jitter * 0.55 : 4.2 + jitter * 4.4
        } else {
          // Fast snap-forward attack, smooth recovery
          const t = state.strikeElapsedSeconds / STRIKE_DURATION_SECONDS
          state.strikeIntensity = t < 0.35
            ? Math.sin((t / 0.35) * Math.PI * 0.5)
            : Math.cos(((t - 0.35) / 0.65) * Math.PI * 0.5)
        }
      } else {
        state.nextStrikeSeconds = Math.min(state.nextStrikeSeconds, food ? 0.16 : Infinity) - dtSeconds
        if (state.nextStrikeSeconds <= 0) {
          state.strikeElapsedSeconds = 0
          state.strikeIntensity = 0.01
        }
      }
    } else {
      state.strikeElapsedSeconds = -1
      state.strikeIntensity = 0
    }
  }
}

const tempBoneQuat = new THREE.Quaternion()
const LOCAL_PITCH_AXIS = new THREE.Vector3(1, 0, 0)
const LOCAL_YAW_AXIS = new THREE.Vector3(0, 0, 1)

/**
 * Applies subtle current-coupled sway & plankton-picking strike flexion onto the upper
 * burrow bones (`burrow_3`..`head` + `jaw`) after the clip player restores its clean pose.
 * When retracted (`emergence < 0.3`), straightens the trunk vertically so it slides cleanly
 * straight down into the sand burrow without leaning through the sand plane!
 */
export function applyGardenEelProceduralOverlay(
  model: THREE.Object3D,
  state: GardenEelRuntimeState,
): void {
  const straighten = 1 - Math.min(1, state.emergence / 0.55)
  const strike = state.strikeIntensity + (state.planktonReach ?? 0) * 0.20
  const sway = Math.sin(state.swayPhase) * (0.045 + 0.04 * state.flowLean) * state.emergence
  const swayCross = Math.cos(state.swayPhase * 0.73) * 0.035 * state.emergence

  const boneWeights: readonly (readonly [string, number, number])[] = [
    ['burrow_3', 0.25, 0.20],
    ['burrow_4', 0.55, 0.45],
    ['burrow_5', 0.85, 0.75],
    ['neck', 1.0, 0.90],
    ['head', -0.45, 0.50],
  ]

  for (const [name, pitchGain, yawGain] of boneWeights) {
    const bone = model.getObjectByName(name)
    if (!(bone instanceof THREE.Bone)) continue
    // Straighten trunk back toward vertical as the eel slides down into its burrow;
    // pitch forward-upward during a plankton-picking strike!
    const pitchDelta = (-0.18 * straighten + (sway + 0.16 * strike)) * pitchGain
    const yawDelta = swayCross * yawGain
    if (Math.abs(pitchDelta) > 1e-4) {
      tempBoneQuat.setFromAxisAngle(LOCAL_PITCH_AXIS, pitchDelta)
      bone.quaternion.multiply(tempBoneQuat)
    }
    if (Math.abs(yawDelta) > 1e-4) {
      tempBoneQuat.setFromAxisAngle(LOCAL_YAW_AXIS, yawDelta)
      bone.quaternion.multiply(tempBoneQuat)
    }
  }

  if (strike > 0.02) {
    const jaw = model.getObjectByName('jaw')
    if (jaw instanceof THREE.Bone) {
      tempBoneQuat.setFromAxisAngle(LOCAL_PITCH_AXIS, -0.26 * strike)
      jaw.quaternion.multiply(tempBoneQuat)
    }
  }
}

/**
 * Builds a subtle recessed dark sand-shadow burrow mouth flush on the aragonite sand bed
 * (no bright artificial rim), grounding each garden eel emergence point cleanly.
 */
export function createGardenEelBurrowCollar(burrow: GardenEelBurrowSite): THREE.Mesh {
  const geo = new THREE.CircleGeometry(0.052, 20)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d3028'),
    roughness: 0.98,
    metalness: 0.0,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'garden_eel_burrow_collar'
  mesh.position.set(burrow.x, burrow.sandY + 0.002, burrow.z)
  mesh.receiveShadow = true
  mesh.castShadow = false
  return mesh
}
