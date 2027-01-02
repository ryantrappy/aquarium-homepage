import { Bone, MathUtils, Quaternion, QuaternionKeyframeTrack, Vector3, type AnimationClip, type Object3D } from 'three'
import { MAX_FLEX_GILL_OFFSET_BL, MAX_FLEX_MOUTH_DROP_BL, MAX_WEBGPU_FISH_MOUTH_DROP_BL } from './fish-body-flex'

export const MAX_WEBGPU_JAW_STRIKE_RAD = 0.115

// Extra envelope padding for authored joint movement relative to the swim
// clip. The shader-only deformation has its own, independent flex bound.
export const WEBGPU_AUTHORED_FACE_MARGIN_BL = 0.025

export type WebGPUFishFaceUniforms = Readonly<{
  gill: { value: number }
  mouth: { value: number }
}>

// Find the movement direction in the existing GLB. The joint's local axis
// can be mirrored or tilted, and the clip already contains validated poses.
function authoredHinge(root: Object3D, clip: AnimationClip, name: string) {
  const bone = root.getObjectByName(name)
  const track = clip.tracks.find(track => track.name === `${name}.quaternion`)
  if (!(bone instanceof Bone) || !(track instanceof QuaternionKeyframeTrack) || track.getValueSize() !== 4) return undefined
  const closed = new Quaternion().fromArray(track.values).normalize()
  const sample = new Quaternion()
  const open = new Quaternion()
  let range = 0
  for (let index = 4; index < track.values.length; index += 4) {
    sample.fromArray(track.values, index).normalize()
    const angle = closed.angleTo(sample)
    if (angle > range) {
      range = angle
      open.copy(sample)
    }
  }
  if (range < 0.001) return undefined
  // Small additional opening at a pellet intercept, within 6.5 degrees of
  // the closed pose, regardless of the model's authored ventilation range.
  let strikeGain = Math.min(2.65, MAX_WEBGPU_JAW_STRIKE_RAD / range)
  if (name === 'jaw') {
    // An authored breath can close the slit, as on the Banggai. Read the
    // hinge axis in body coordinates so a bite always lowers the mandible.
    const rotation = open.clone().multiply(closed.clone().invert())
    const axis = new Vector3(rotation.x, rotation.y, rotation.z)
    if (rotation.w < 0) axis.negate()
    if (bone.parent) axis.applyQuaternion(bone.parent.getWorldQuaternion(new Quaternion()))
    axis.applyQuaternion(root.getWorldQuaternion(new Quaternion()).invert())
    if (axis.x < 0) strikeGain = -strikeGain
  }
  return (breath: number, strike = 0) => {
    bone.quaternion.slerpQuaternions(closed, open, MathUtils.lerp(breath, strikeGain, strike)).normalize()
  }
}

export function evaluatePelletMouthStrike(nipPulse: number): number {
  // The feeding controller reports one on interception and counts down for
  // 0.24 s. Open promptly, peak about 45 ms later, then ease shut.
  if (!Number.isFinite(nipPulse)) return 0
  return MathUtils.smoothstep(nipPulse, 0.08, 0.8) * (1 - 0.46 * MathUtils.smoothstep(nipPulse, 0.8, 1))
}

export function bindWebGPUFishFace(root: Object3D, clip: AnimationClip, bodyLength: number, seedPhase: number) {
  const jaw = authoredHinge(root, clip, 'jaw')
  const leftGill = authoredHinge(root, clip, 'operculum_L')
  const rightGill = authoredHinge(root, clip, 'operculum_R')
  const uniforms: WebGPUFishFaceUniforms = { gill: { value: 0 }, mouth: { value: 0 } }
  const cycle = 2 * Math.PI
  let phase = seedPhase
  return {
    uniforms,
    advance(dt: number, speedNorm: number, nipPulse: number) {
      if (!Number.isFinite(dt) || dt <= 0) return
      const effort = MathUtils.clamp(speedNorm, 0, 1.65) / 1.65
      phase = (phase + dt * cycle * (0.68 + 0.74 * effort)) % cycle
      // Breathing persists in pectoral cruise and when a benthic fish perches.
      // Keep resting jaw respiration subtle so forward-facing fish never gape open.
      const gillExcursion = 0.52 + 0.38 * effort
      const jawExcursion = 0.30 + 0.26 * effort
      const gillBreath = (0.5 - 0.5 * Math.sin(phase)) * gillExcursion
      const jawBreath = (0.5 - 0.5 * Math.cos(phase)) * jawExcursion
      const strike = evaluatePelletMouthStrike(nipPulse)
      if (leftGill && rightGill) {
        leftGill(gillBreath)
        rightGill(gillBreath)
      } else {
        uniforms.gill.value = gillBreath * MAX_FLEX_GILL_OFFSET_BL * bodyLength
      }
      if (jaw) {
        jaw(jawBreath, strike)
      } else {
        uniforms.mouth.value = MathUtils.lerp(
          jawBreath * MAX_FLEX_MOUTH_DROP_BL,
          MAX_WEBGPU_FISH_MOUTH_DROP_BL,
          strike,
        ) * bodyLength
      }
    },
  }
}
