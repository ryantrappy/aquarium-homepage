import type { AnemoneCrownZone } from './anemone-host'
import { STRAND_SHOULDER } from './strand-flow'

/** Maximum number of simultaneous hosting clownfish slots deflecting the WebGPU rose BTA. */
export const WEBGPU_ANEMONE_DEFLECTOR_SLOTS = 3

/**
 * Physical Ocellaris clownfish body capsule parameters (derived from the rendered
 * 3 in / 0.36 m world length, 0.132 m width, 0.195 m height model).
 */
export const CLOWNFISH_DEFLECTOR_RADIUS_M = 0.115
export const CLOWNFISH_DEFLECTOR_HALF_SPAN_M = 0.105

/** Bounded physical limits for the WebGPU rose BTA tentacle deflection shader & controller (AQ-197). */
export const ANEMONE_DEFLECTION_LIMITS = Object.freeze({
  MAX_DEFLECTOR_RADIUS_M: 0.30,
  MAX_DEFLECTOR_HALF_SPAN_M: 0.25,
  INFLUENCE_RADIUS_MULTIPLIER: 2.75,
  MAX_LOCAL_INFLUENCE_RADIUS: 0.26,
  /** Peak single-slot push <= 0.46 * influenceRadius guarantees max |df/dr| <= 0.69 < 1 (no self-inversion). */
  NON_INVERSION_PUSH_RATIO: 0.46,
  MAX_LOCAL_SLOT_PUSH: 0.088,
  /** Smooth tanh ceiling on combined multi-slot local displacement so tentacles never over-stretch. */
  MAX_LOCAL_TOTAL_DEFLECTION: 0.098,
  /** Gentle ambient surge damping right against the clownfish body (0 when weight === 0). */
  CONTACT_SURGE_DAMP: 0.65,
  /** Extra world margin outside crown radius where proximity weight stays at 1.0 before contact. */
  ZONE_INNER_MARGIN_M: 0.22,
  /** Outer world margin beyond crown radius where proximity weight fades smoothly to 0.0. */
  ZONE_OUTER_MARGIN_M: 0.55,
  /** Temporal smoothing constants (seconds) preventing any pop on host entry, exit, or removal. */
  ENTRY_SMOOTH_TAU_SEC: 0.22,
  EXIT_SMOOTH_TAU_SEC: 0.40,
  POSE_SMOOTH_TAU_SEC: 0.045,
  REDUCED_MOTION_SMOOTH_TAU_SEC: 0.55,
  /** Gentle deflection dampening factor under `prefers-reduced-motion: reduce`. */
  REDUCED_MOTION_WEIGHT_SCALE: 0.40,
  /** Snap decaying weights below this floor to exact 0 for bit-identical resting sway parity. */
  WEIGHT_ZERO_EPSILON: 0.0005,
  MAX_STEP_DT_SEC: 0.5,
} as const)

export type WebGPUAnemoneDeflectorSlot = Readonly<{
  id?: string
  x: number
  y: number
  z: number
  radius: number
  halfAxisX: number
  halfAxisY: number
  halfAxisZ: number
  weight: number
}>

export type AnemoneDeflectorCandidate = Readonly<{
  id: string
  x: number
  y: number
  z: number
  radius: number
  axisX: number
  axisY: number
  axisZ: number
  halfSpan: number
}>

export type AnemoneDeflectionStepOptions = Readonly<{
  paused?: boolean
  reducedMotion?: boolean
  zones?: readonly AnemoneCrownZone[]
  candidates?: readonly AnemoneDeflectorCandidate[]
  candidateCount?: number
}>

export type AnemoneDeflectionController = {
  step(dtSeconds: number, options?: AnemoneDeflectionStepOptions): readonly WebGPUAnemoneDeflectorSlot[]
  getSlots(): readonly WebGPUAnemoneDeflectorSlot[]
  reset(): void
}

function clampScalar(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

function smoothstepScalar(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0
  const t = clampScalar((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Evaluates spatial proximity activation `[0, 1]` for a clownfish relative to the
 * nearest mounted host anemone crown zone (`1` throughout and immediately outside
 * the crown so contact starts seamlessly; smooth cubic fade to `0` beyond margin).
 */
export function evaluateAnemoneProximityWeight(
  x: number,
  y: number,
  z: number,
  zones: readonly AnemoneCrownZone[],
): { weight: number; minDistance: number } {
  return evaluateAnemoneProximityInto(x, y, z, zones, { weight: 0, minDistance: Infinity })
}

type ProximityResult = { weight: number; minDistance: number }

/** Allocation-free variant of {@link evaluateAnemoneProximityWeight} writing into `out`. */
function evaluateAnemoneProximityInto(
  x: number,
  y: number,
  z: number,
  zones: readonly AnemoneCrownZone[],
  out: ProximityResult,
): ProximityResult {
  out.weight = 0
  out.minDistance = Infinity
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || zones.length === 0) {
    return out
  }
  let bestWeight = 0
  let minDistance = Infinity
  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i]!
    if (
      !Number.isFinite(zone.x)
      || !Number.isFinite(zone.y)
      || !Number.isFinite(zone.z)
      || !Number.isFinite(zone.radius)
      || zone.radius <= 0
    ) {
      continue
    }
    const dist = Math.hypot(x - zone.x, y - zone.y, z - zone.z)
    if (dist < minDistance) minDistance = dist
    const inner = zone.radius + ANEMONE_DEFLECTION_LIMITS.ZONE_INNER_MARGIN_M
    const outer = zone.radius + ANEMONE_DEFLECTION_LIMITS.ZONE_OUTER_MARGIN_M
    const w = 1 - smoothstepScalar(inner, outer, dist)
    if (w > bestWeight) bestWeight = w
  }
  out.weight = bestWeight
  out.minDistance = minDistance
  return out
}

type MutableDeflectorSlot = {
  id?: string
  x: number
  y: number
  z: number
  radius: number
  halfAxisX: number
  halfAxisY: number
  halfAxisZ: number
  weight: number
}

type ScoredCandidate = {
  candidate: AnemoneDeflectorCandidate
  targetWeight: number
  distance: number
}

function compareScoredCandidates(a: ScoredCandidate, b: ScoredCandidate): number {
  return (a.distance - b.distance) || a.candidate.id.localeCompare(b.candidate.id)
}

/**
 * Creates an allocation-free, deterministic 3-slot controller tracking hosting
 * Ocellaris clownfish around the mounted anemone crown(s):
 * - Smoothly ramps activation weights in/out so tentacles never pop on entry/exit/removal.
 * - Preserves per-fish slot identity across frames so simultaneous clownfish never swap slots.
 * - Freezes identically when `paused === true` and dampens gently under `reducedMotion === true`.
 */
export function createAnemoneDeflectionController(
  overrides: Partial<{
    entryTauSec: number
    exitTauSec: number
    poseTauSec: number
    reducedMotionTauSec: number
    reducedMotionWeightScale: number
  }> = {},
): AnemoneDeflectionController {
  const entryTau = Math.max(1e-3, overrides.entryTauSec ?? ANEMONE_DEFLECTION_LIMITS.ENTRY_SMOOTH_TAU_SEC)
  const exitTau = Math.max(1e-3, overrides.exitTauSec ?? ANEMONE_DEFLECTION_LIMITS.EXIT_SMOOTH_TAU_SEC)
  const poseTau = Math.max(1e-3, overrides.poseTauSec ?? ANEMONE_DEFLECTION_LIMITS.POSE_SMOOTH_TAU_SEC)
  const reducedTau = Math.max(1e-3, overrides.reducedMotionTauSec ?? ANEMONE_DEFLECTION_LIMITS.REDUCED_MOTION_SMOOTH_TAU_SEC)
  const reducedScale = clampScalar(
    overrides.reducedMotionWeightScale ?? ANEMONE_DEFLECTION_LIMITS.REDUCED_MOTION_WEIGHT_SCALE,
    0,
    1,
  )

  const slots: MutableDeflectorSlot[] = Array.from({ length: WEBGPU_ANEMONE_DEFLECTOR_SLOTS }, () => ({
    id: undefined,
    x: 0,
    y: 0,
    z: 0,
    radius: 0,
    halfAxisX: 0,
    halfAxisY: 0,
    halfAxisZ: 0,
    weight: 0,
  }))
  const scoredPool: ScoredCandidate[] = []
  const activeScored: ScoredCandidate[] = []
  const claimedCandidateIndices: number[] = []
  const slotMatchedCandidate: number[] = new Array(WEBGPU_ANEMONE_DEFLECTOR_SLOTS).fill(-1)
  const halfAxis: [number, number, number] = [0, 0, 0]
  const proximity: ProximityResult = { weight: 0, minDistance: Infinity }

  function clearSlot(slot: MutableDeflectorSlot): void {
    slot.id = undefined
    slot.x = 0
    slot.y = 0
    slot.z = 0
    slot.radius = 0
    slot.halfAxisX = 0
    slot.halfAxisY = 0
    slot.halfAxisZ = 0
    slot.weight = 0
  }

  /** Writes the bounded capsule half-axis into the reused `halfAxis` scratch (no per-frame allocation). */
  // A capsule is symmetric, so when `ref` is given the axis sign is aligned with the slot's
  // current half-axis; a fish turning around never collapses the smoothed capsule to a sphere.
  function computeHalfAxis(c: AnemoneDeflectorCandidate, ref?: MutableDeflectorSlot): readonly [number, number, number] {
    halfAxis[0] = 0
    halfAxis[1] = 0
    halfAxis[2] = 0
    const span = clampScalar(c.halfSpan, 0, ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_HALF_SPAN_M)
    if (span <= 1e-6) return halfAxis
    const ax = Number.isFinite(c.axisX) ? c.axisX : 0
    const ay = Number.isFinite(c.axisY) ? c.axisY : 0
    const az = Number.isFinite(c.axisZ) ? c.axisZ : 0
    const len = Math.hypot(ax, ay, az)
    if (len <= 1e-6) return halfAxis
    let s = span / len
    if (ref && ax * ref.halfAxisX + ay * ref.halfAxisY + az * ref.halfAxisZ < 0) s = -s
    halfAxis[0] = ax * s
    halfAxis[1] = ay * s
    halfAxis[2] = az * s
    return halfAxis
  }

  function step(dtSeconds: number, options: AnemoneDeflectionStepOptions = {}): readonly WebGPUAnemoneDeflectorSlot[] {
    if (options.paused) return slots
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0
      ? Math.min(dtSeconds, ANEMONE_DEFLECTION_LIMITS.MAX_STEP_DT_SEC)
      : 0
    if (dt <= 0) return slots

    const zones = options.zones ?? []
    const candidates = options.candidates ?? []
    const count = options.candidateCount !== undefined
      ? Math.min(candidates.length, Math.max(0, options.candidateCount))
      : candidates.length
    const weightScale = options.reducedMotion ? reducedScale : 1

    activeScored.length = 0
    for (let i = 0; i < count; i++) {
      const c = candidates[i]!
      if (
        !c.id
        || !Number.isFinite(c.x)
        || !Number.isFinite(c.y)
        || !Number.isFinite(c.z)
        || !Number.isFinite(c.radius)
        || c.radius <= 0.001
      ) {
        continue
      }
      const prox = evaluateAnemoneProximityInto(c.x, c.y, c.z, zones, proximity)
      const targetWeight = prox.weight * weightScale
      if (targetWeight <= ANEMONE_DEFLECTION_LIMITS.WEIGHT_ZERO_EPSILON) continue
      let entry = scoredPool[activeScored.length]
      if (!entry) {
        entry = { candidate: c, targetWeight, distance: prox.minDistance }
        scoredPool.push(entry)
      } else {
        entry.candidate = c
        entry.targetWeight = targetWeight
        entry.distance = prox.minDistance
      }
      activeScored.push(entry)
    }

    if (activeScored.length > 1) {
      activeScored.sort(compareScoredCandidates)
    }
    const topCount = Math.min(activeScored.length, WEBGPU_ANEMONE_DEFLECTOR_SLOTS)

    claimedCandidateIndices.length = 0
    for (let s = 0; s < WEBGPU_ANEMONE_DEFLECTOR_SLOTS; s++) {
      slotMatchedCandidate[s] = -1
      const slot = slots[s]!
      if (!slot.id) continue
      for (let j = 0; j < topCount; j++) {
        if (activeScored[j]!.candidate.id === slot.id) {
          slotMatchedCandidate[s] = j
          claimedCandidateIndices.push(j)
          break
        }
      }
    }

    // Assign any unclaimed top candidate into a free slot (never overwriting a decaying slot until it reaches 0).
    for (let j = 0; j < topCount; j++) {
      if (claimedCandidateIndices.includes(j)) continue
      for (let s = 0; s < WEBGPU_ANEMONE_DEFLECTOR_SLOTS; s++) {
        if (!slots[s]!.id) {
          const entry = activeScored[j]!
          const slot = slots[s]!
          const ha = computeHalfAxis(entry.candidate)
          const hx = ha[0], hy = ha[1], hz = ha[2]
          slot.id = entry.candidate.id
          slot.x = entry.candidate.x
          slot.y = entry.candidate.y
          slot.z = entry.candidate.z
          slot.radius = clampScalar(entry.candidate.radius, 0, ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_RADIUS_M)
          slot.halfAxisX = hx
          slot.halfAxisY = hy
          slot.halfAxisZ = hz
          slot.weight = 0
          slotMatchedCandidate[s] = j
          claimedCandidateIndices.push(j)
          break
        }
      }
    }

    const poseAlpha = 1 - Math.exp(-dt / poseTau)
    for (let s = 0; s < WEBGPU_ANEMONE_DEFLECTOR_SLOTS; s++) {
      const slot = slots[s]!
      if (!slot.id) continue
      const matchIdx = slotMatchedCandidate[s]!
      let targetWeight = 0
      if (matchIdx >= 0) {
        const entry = activeScored[matchIdx]!
        const c = entry.candidate
        targetWeight = entry.targetWeight
        const ha = computeHalfAxis(c, slot)
        const hx = ha[0], hy = ha[1], hz = ha[2]
        const targetRadius = clampScalar(c.radius, 0, ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_RADIUS_M)
        slot.x += (c.x - slot.x) * poseAlpha
        slot.y += (c.y - slot.y) * poseAlpha
        slot.z += (c.z - slot.z) * poseAlpha
        slot.radius += (targetRadius - slot.radius) * poseAlpha
        slot.halfAxisX += (hx - slot.halfAxisX) * poseAlpha
        slot.halfAxisY += (hy - slot.halfAxisY) * poseAlpha
        slot.halfAxisZ += (hz - slot.halfAxisZ) * poseAlpha
      } else {
        // Still-living departing fish: keep tracking its retreating world position as weight smoothly fades to 0.
        for (let i = 0; i < count; i++) {
          const c = candidates[i]!
          if (c.id === slot.id && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z)) {
            const ha = computeHalfAxis(c, slot)
            const hx = ha[0], hy = ha[1], hz = ha[2]
            slot.x += (c.x - slot.x) * poseAlpha
            slot.y += (c.y - slot.y) * poseAlpha
            slot.z += (c.z - slot.z) * poseAlpha
            slot.halfAxisX += (hx - slot.halfAxisX) * poseAlpha
            slot.halfAxisY += (hy - slot.halfAxisY) * poseAlpha
            slot.halfAxisZ += (hz - slot.halfAxisZ) * poseAlpha
            break
          }
        }
      }

      const tau = options.reducedMotion
        ? reducedTau
        : targetWeight >= slot.weight
          ? entryTau
          : exitTau
      const alpha = 1 - Math.exp(-dt / tau)
      slot.weight += (targetWeight - slot.weight) * alpha
      if (targetWeight === 0 && slot.weight <= ANEMONE_DEFLECTION_LIMITS.WEIGHT_ZERO_EPSILON) {
        clearSlot(slot)
      } else {
        slot.weight = clampScalar(slot.weight, 0, 1)
      }
    }

    return slots
  }

  function reset(): void {
    for (let s = 0; s < WEBGPU_ANEMONE_DEFLECTOR_SLOTS; s++) {
      clearSlot(slots[s]!)
    }
  }

  return {
    step,
    getSlots: () => slots,
    reset,
  }
}

export type EvaluateAnemoneDeflectionInput = Readonly<{
  sampleWorld: readonly [number, number, number]
  axisWorld: readonly [number, number, number]
  radialWorld: readonly [number, number, number]
  uv1: readonly [number, number]
  strandLenLocal: number
  meshScale: number
  hasStrandFlow: boolean
  slots: readonly WebGPUAnemoneDeflectorSlot[]
}>

export type EvaluatedAnemoneDeflection = Readonly<{
  dx: number
  dy: number
  dz: number
  contactDamp: number
  flex: number
}>

function evaluateCapsuleDeflectScalar(
  wx: number, wy: number, wz: number,
  ax: number, ay: number, az: number,
  rx: number, ry: number, rz: number,
  fpx: number, fpy: number, fpz: number,
  meshScale: number,
  slot: WebGPUAnemoneDeflectorSlot | undefined,
): [number, number, number] {
  if (
    !slot
    || !Number.isFinite(slot.x)
    || !Number.isFinite(slot.y)
    || !Number.isFinite(slot.z)
    || !Number.isFinite(slot.radius)
    || !Number.isFinite(slot.weight)
  ) {
    return [0, 0, 0]
  }
  const active = clampScalar(slot.weight, 0, 1)
  const bodyRadius = clampScalar(slot.radius, 0, ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_RADIUS_M)
  if (active <= 0.0001 || bodyRadius <= 0.001) return [0, 0, 0]

  const relX = wx - slot.x
  const relY = wy - slot.y
  const relZ = wz - slot.z
  const hx = Number.isFinite(slot.halfAxisX) ? slot.halfAxisX : 0
  const hy = Number.isFinite(slot.halfAxisY) ? slot.halfAxisY : 0
  const hz = Number.isFinite(slot.halfAxisZ) ? slot.halfAxisZ : 0
  const axisLenSq = hx * hx + hy * hy + hz * hz
  let proj = 0
  if (axisLenSq > 1e-6) {
    proj = clampScalar((relX * hx + relY * hy + relZ * hz) / axisLenSq, -1, 1)
  }
  const dx = wx - (slot.x + hx * proj)
  const dy = wy - (slot.y + hy * proj)
  const dz = wz - (slot.z + hz * proj)
  const dist = Math.hypot(dx, dy, dz)

  const influenceWorld = Math.min(
    bodyRadius * ANEMONE_DEFLECTION_LIMITS.INFLUENCE_RADIUS_MULTIPLIER,
    ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_INFLUENCE_RADIUS * meshScale,
  )
  if (dist >= influenceWorld || influenceWorld <= 0.001) return [0, 0, 0]

  const u = clampScalar(dist / influenceWorld, 0, 1)
  const falloff = 1 - smoothstepScalar(0, 1, u)

  const safeInv = 1 / Math.max(dist, 0.0001)
  const centerBlend = smoothstepScalar(0, bodyRadius * 0.45, dist)
  const rpx = rx * (1 - centerBlend) + dx * safeInv * centerBlend
  const rpy = ry * (1 - centerBlend) + dy * safeInv * centerBlend
  const rpz = rz * (1 - centerBlend) + dz * safeInv * centerBlend
  const rpLen = Math.hypot(rpx, rpy, rpz)
  const rawX = rpLen > 1e-5 ? rpx / rpLen : rx
  const rawY = rpLen > 1e-5 ? rpy / rpLen : ry
  const rawZ = rpLen > 1e-5 ? rpz / rpLen : rz

  const alongAxis = rawX * ax + rawY * ay + rawZ * az
  const stretch = Math.max(alongAxis, 0)
  const compress = Math.min(alongAxis, 0)
  const axisScale = stretch * 0.72 + compress * 0.58
  const headOnPress = smoothstepScalar(0.55, 0.98, -alongAxis)

  let bx = rawX - ax * axisScale + fpx * (headOnPress * 0.65)
  let by = rawY - ay * axisScale + fpy * (headOnPress * 0.65) - 0.08
  let bz = rawZ - az * axisScale + fpz * (headOnPress * 0.65)
  const bLen = Math.hypot(bx, by, bz)
  if (bLen > 1) {
    bx /= bLen
    by /= bLen
    bz /= bLen
  }

  const maxSlotPushWorld = Math.min(
    influenceWorld * ANEMONE_DEFLECTION_LIMITS.NON_INVERSION_PUSH_RATIO,
    ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_SLOT_PUSH * meshScale,
  )
  const mag = maxSlotPushWorld * falloff * active
  const stalkApproxWorld = Math.max(0.18 * meshScale, 0.05)
  const arcPull = Math.min(mag * 0.35, (mag * mag) / (2 * stalkApproxWorld))

  return [
    bx * mag - ax * arcPull,
    by * mag - ay * arcPull,
    bz * mag - az * arcPull,
  ]
}

/**
 * Pure TypeScript reference matching the WebGPU WGSL `reefAnemoneDeflect` vertex
 * deformation (AQ-197). Returns world-space tentacle deflection `(dx, dy, dz)`,
 * contact surge damping `[0, 1]`, and the tentacle flex envelope `[0, 1]`.
 */
export function evaluateWebGPUAnemoneDeflection(
  input: EvaluateAnemoneDeflectionInput,
): EvaluatedAnemoneDeflection {
  const { sampleWorld, axisWorld, radialWorld, uv1, strandLenLocal, meshScale, hasStrandFlow, slots } = input
  if (
    !sampleWorld.every(Number.isFinite)
    || !axisWorld.every(Number.isFinite)
    || !radialWorld.every(Number.isFinite)
    || !uv1.every(Number.isFinite)
    || !Number.isFinite(strandLenLocal)
    || !Number.isFinite(meshScale)
    || meshScale <= 0
  ) {
    return { dx: 0, dy: 0, dz: 0, contactDamp: 0, flex: 0 }
  }

  const shoulder = hasStrandFlow ? STRAND_SHOULDER.bubble : 1.0
  const w = clampScalar(uv1[0] / shoulder, 0, 1)
  const strandMask = hasStrandFlow
    ? smoothstepScalar(0.02, 0.12, strandLenLocal)
    : uv1[1] >= 0.0005 ? 1 : 0
  const uFlex = smoothstepScalar(0.06, 0.82, w) * (1 - 0.12 * smoothstepScalar(0.79, 1, w))
  const flex = uFlex * uFlex * (1 + 0.55 * (1 - uFlex)) * strandMask

  let totalWeight = 0
  for (let i = 0; i < WEBGPU_ANEMONE_DEFLECTOR_SLOTS; i++) {
    const slot = slots[i]
    if (slot && Number.isFinite(slot.weight)) totalWeight += clampScalar(slot.weight, 0, 1)
  }
  if (flex <= 0.0001 || totalWeight <= 0.0001) {
    return { dx: 0, dy: 0, dz: 0, contactDamp: 0, flex }
  }

  const aLen = Math.hypot(axisWorld[0], axisWorld[1], axisWorld[2])
  const ax = aLen > 0.0001 ? axisWorld[0] / aLen : 0
  const ay = aLen > 0.0001 ? axisWorld[1] / aLen : 1
  const az = aLen > 0.0001 ? axisWorld[2] / aLen : 0

  const rLen = Math.hypot(radialWorld[0], radialWorld[1], radialWorld[2])
  const rx = rLen > 0.0001 ? radialWorld[0] / rLen : 0.28
  const ry = rLen > 0.0001 ? radialWorld[1] / rLen : 0
  const rz = rLen > 0.0001 ? radialWorld[2] / rLen : 0.96

  const rDotA = rx * ax + ry * ay + rz * az
  const fpRawX = rx - ax * rDotA
  const fpRawY = ry - ay * rDotA
  const fpRawZ = rz - az * rDotA
  const fpLen = Math.hypot(fpRawX, fpRawY, fpRawZ)
  let fpx: number
  let fpy: number
  let fpz: number
  if (fpLen > 0.001) {
    fpx = fpRawX / fpLen
    fpy = fpRawY / fpLen
    fpz = fpRawZ / fpLen
  } else {
    const ux = Math.abs(ay) > 0.9 ? 1 : 0
    const uy = Math.abs(ay) > 0.9 ? 0 : 1
    const uDotA = ux * ax + uy * ay
    const apx = ux - ax * uDotA
    const apy = uy - ay * uDotA
    const apz = -az * uDotA
    const apLen = Math.max(Math.hypot(apx, apy, apz), 0.0001)
    fpx = apx / apLen
    fpy = apy / apLen
    fpz = apz / apLen
  }

  const [d0x, d0y, d0z] = evaluateCapsuleDeflectScalar(
    sampleWorld[0], sampleWorld[1], sampleWorld[2], ax, ay, az, rx, ry, rz, fpx, fpy, fpz, meshScale, slots[0],
  )
  const [d1x, d1y, d1z] = evaluateCapsuleDeflectScalar(
    sampleWorld[0], sampleWorld[1], sampleWorld[2], ax, ay, az, rx, ry, rz, fpx, fpy, fpz, meshScale, slots[1],
  )
  const [d2x, d2y, d2z] = evaluateCapsuleDeflectScalar(
    sampleWorld[0], sampleWorld[1], sampleWorld[2], ax, ay, az, rx, ry, rz, fpx, fpy, fpz, meshScale, slots[2],
  )

  let tx = d0x + d1x + d2x
  let ty = d0y + d1y + d2y
  let tz = d0z + d1z + d2z
  const totalLen = Math.hypot(tx, ty, tz)
  if (totalLen <= 1e-6) {
    return { dx: 0, dy: 0, dz: 0, contactDamp: 0, flex }
  }

  const maxTotalWorld = ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_TOTAL_DEFLECTION * meshScale
  const ratio = Math.min(totalLen / Math.max(maxTotalWorld, 0.001), 8.0)
  const clampedLen = maxTotalWorld * Math.tanh(ratio)
  const scale = (clampedLen / totalLen) * flex
  tx *= scale
  ty *= scale
  tz *= scale
  const contactDamp = clampScalar((clampedLen / Math.max(maxTotalWorld, 0.001)) * flex, 0, 1)
  return { dx: tx, dy: ty, dz: tz, contactDamp, flex }
}
