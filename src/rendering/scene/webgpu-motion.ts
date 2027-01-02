import type { Node } from 'three/webgpu'
import { attribute, float, normalLocal, positionLocal, reference, uv, vec2, vec3, vec4, wgslFn } from 'three/tsl'
import { FLEX_MOUTH_RETRACTION_RATIO } from './fish-body-flex'
import { ACAN_REACH } from './acan-tissue'
import { BRANCH_POLYP_REACH } from './branch-tissue'
import type { FishFlexUniforms } from './fish-flex-material'
import { STRAND_SHOULDER } from './strand-flow'
import type { SurfaceInputs } from './surface-inputs'
import { CORAL_POLYP_LIMITS, type CoralPolypResponseState } from './coral-polyp-response'

export type WebGPUReefFlowUniforms = Readonly<{
  phaseOffset: { value: number }
  ampScale: { value: number }
  leanX: { value: number }
}>

export type WebGPUCoralPolypUniforms = Readonly<{
  nightMotion: { value: number }
  nightFluoro: { value: number }
  feedingPuff: { value: number }
  feedingSway: { value: number }
  feedingBiasX: { value: number }
}>

export function createWebGPUCoralPolypUniforms(): WebGPUCoralPolypUniforms {
  return {
    nightMotion: { value: 0 },
    nightFluoro: { value: 0 },
    feedingPuff: { value: 0 },
    feedingSway: { value: 0 },
    feedingBiasX: { value: 0 },
  }
}

export function writeWebGPUCoralPolypUniforms(
  uniforms: WebGPUCoralPolypUniforms,
  state: CoralPolypResponseState,
): void {
  const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0)
  uniforms.nightMotion.value = clamp01(state.nightMotion)
  uniforms.nightFluoro.value = clamp01(state.nightFluoro)
  uniforms.feedingPuff.value = clamp01(state.feedingPuff)
  uniforms.feedingSway.value = clamp01(state.feedingSway)
  uniforms.feedingBiasX.value = Number.isFinite(state.feedingBiasX)
    ? Math.max(-1, Math.min(1, state.feedingBiasX))
    : 0
}

// Read the simulation's accumulated phase, including pause, LOD and reduced
// motion. NodeMaterial evaluates positionNode after skinning and morph targets.
const flex = wgslFn<[Node, Node, Node, Node, Node]>(`
fn reefFish(p: vec3f, shape: vec4f, wave: vec4f, amplitude: vec4f, cycle: vec3f) -> vec3f {
  let s = clamp((shape.x - p.z) / shape.y, 0.0, 1.0);
  let y = p.y / shape.z;
  let resp = 6.28318530718 * cycle.x * cycle.y - cycle.z;
  let phase = wave.x * s - resp;
  let tail = amplitude.x * mix(wave.y, 1.0, pow(s, wave.z)) * sin(phase);
  let fin = amplitude.y * smoothstep(0.55, 0.95, abs(y)) * sin(phase - 1.57079633);
  let operculum = smoothstep(0.14, 0.20, s) * (1.0 - smoothstep(0.23, 0.29, s))
    * (1.0 - smoothstep(0.20, 0.52, abs(y + 0.10)));
  let gill = select(-1.0, 1.0, p.x >= 0.0) * amplitude.z * operculum;
  let jaw = (1.0 - smoothstep(0.015, 0.075, s)) * smoothstep(-0.48, -0.06, y)
    * (1.0 - smoothstep(-0.03, 0.02, y));
  let mouth = jaw * amplitude.w;
  return p + shape.w * vec3f(tail + fin + gill, -mouth, -mouth * wave.w);
}`)

const live = (source: { value: number }) => reference('value', 'float', source)
export function fishPosition(u: FishFlexUniforms) {
  const cycle = vec3(live(u.uFlexFrequencyHz), live(u.uFlexTime), live(u.uFlexPhase))
  const resp = cycle.x.mul(cycle.y).mul(2 * Math.PI).sub(cycle.z)
  const gill = u.webgpuFace
    ? live(u.webgpuFace.gill)
    : resp.sub(Math.PI / 2).cos().mul(-0.5).add(0.5).mul(live(u.uFlexGillAmplitude))
  const mouth = u.webgpuFace
    ? live(u.webgpuFace.mouth)
    : resp.cos().mul(-0.5).add(0.5).mul(live(u.uFlexMouthAmplitude))
  return flex(positionLocal,
    vec4(u.uFlexSnoutZ.value, u.uFlexBodyLength.value, u.uFlexBodyHalfHeight.value, live(u.uFlexEnabled)),
    vec4(live(u.uFlexWaveNumber), live(u.uFlexEnvelopeA), live(u.uFlexEnvelopeP), FLEX_MOUTH_RETRACTION_RATIO),
    vec4(live(u.uFlexTailAmplitude), live(u.uFlexFinRippleAmp), gill, mouth), cycle)
}

// The merged SPS mesh is stored open. Retract along each arm's individual
// reach, then deflect it perpendicular to that direction. The calcified
// branches, corallite walls and tentacle roots have an exact zero mask.
const branchPolyp = wgslFn<[Node, Node, Node, Node]>(`
fn reefBranchPolyp(p: vec3f, arm: vec4f, flow: vec3f, response: vec4f) -> vec3f {
  if (arm.w == 0.0) { return p; }
  let reach = arm.xyz * ${BRANCH_POLYP_REACH};
  let size = length(reach);
  let axis = reach / max(size, 0.00001);
  let phase = 6.2831853 * abs(arm.w);
  let mid = arm.w < 0.0;
  let t = flow.x;
  let breath = sin(0.63 * t + phase + 0.42 * sin(0.91 * t - phase));
  let rest = 0.82 + 0.105 * breath + 0.063 * cos(phase);
  let open = mix(rest, 0.94 + 0.06 * breath, max(0.86 * response.x, response.y));
  let surge = t * 1.04 - dot(p, vec3f(4.3, -2.5, 3.1)) - 0.37 * sin(phase);
  let eddy = sin(2.73 * t + phase);
  let drift = vec3f(sin(surge) + 0.25 * eddy - flow.z + 0.51 * response.w,
                    0.18 * cos(surge + phase), 0.39 * cos(0.71 * surge) + 0.21 * eddy);
  let bend = drift - axis * dot(axis, drift);
  let sway = 0.22 * flow.y * (1.0 + ${CORAL_POLYP_LIMITS.MAX_FEEDING_SWAY_BOOST} * response.z);
  // Shorten the projected reach through the bend instead of stretching.
  let tilt = bend * sway * open * select(1.0, 0.33, mid);
  let axial = inverseSqrt(1.0 + dot(tilt, tilt)) * open;
  return p + (reach * (axial - 1.0) + tilt * (size * axial)) * select(1.0, 0.18, mid);
}`)

export function branchPolypPosition(
  time: Node<'float'>, flow?: WebGPUReefFlowUniforms, response?: WebGPUCoralPolypUniforms,
) {
  const pump = flow ? vec3(time.add(live(flow.phaseOffset)), live(flow.ampScale), live(flow.leanX)) : vec3(time, 1, 0)
  const feeding = response ? vec4(live(response.nightMotion), live(response.feedingPuff),
    live(response.feedingSway), live(response.feedingBiasX)) : vec4(0)
  return branchPolyp(positionLocal, attribute('branchPolyp', 'vec4'), pump, feeding) as Node<'vec3'>
}

// One reversing current passes through the colony. The wave reaches each
// strand at a different time, then travels along it from root to shoulder.
// The last part of the curve has zero slope so the crown keeps its shape.
const surge = wgslFn<[Node, Node, Node, Node]>(`
fn reefSurge(mask: vec2f, flow: vec4f, strand: vec4f, lean: f32) -> vec3f {
  let w = clamp(mask.x, 0.0, 1.0);
  if (w <= 0.0005 || flow.y <= 0.0) { return vec3f(0.0); }
  let phase = mask.y * 6.2831853;
  let time = flow.x * 1.04;
  let reach = length(strand.yzw);
  let axis = strand.yzw / max(reach, 0.0001);
  let flex = clamp(reach - 0.5, 0.0, 1.0);
  let arrival = strand.x;
  let arc = smoothstep(0.0, 1.0, w);
  let lag = flow.z * (0.77 + 0.46 * flex + 0.149 * sin(phase)) * arc;
  let wave = time - arrival - lag;
  let strength = 0.85 + 0.15 * sin(time * 0.37 - arrival);
  // A shorter disturbance travels through the stalk and curls the tip
  // after the main flow reverses. It is weaker near the attachment.
  let curl = 2.17 * time - 2.4 * lag + 3.64 * arrival + 0.52 * sin(phase);
  let drift = sin((1.39 + 0.65 * flex) * time + phase - 1.48 * lag - arrival);
  let x = 0.83 * strength * sin(wave) + 0.22 * arc * sin(curl) + 0.16 * drift - lean * (0.45 + 0.55 * arc);
  let z = 0.31 * cos(0.76 * wave + arrival * 2.1) + 0.19 * arc * cos(curl) + 0.11 * sin(phase + time - lag);
  let y = 0.13 * cos(wave + arrival * 4.15 + 0.52 * sin(phase)) - 0.14 * (x*x + z*z);
  let d = vec3f(x, y, z);
  // Let a leaning stalk bend sideways instead of lengthening along its axis.
  let bend = d - 0.54 * dot(d, axis) * axis;
  // With lean <= 0.08 and ampScale <= 1.10, total travel stays inside the
  // pre-reserved 1.75x sway safety margin so corals never distort or clip.
  let weight = pow(w, flow.w) * (1.0 + flow.w * (1.0 - w));
  let response = 0.85 + 0.22 * flex + 0.06 * cos(phase * 2.0);
  return bend * (flow.y * response * weight);
}`)

// UV1 stores the attachment weight and the strand phase for other colonies.
const sway = wgslFn<[Node, Node, Node, Node, Node]>(`
fn reefSway(p: vec3f, n: vec3f, mask: vec2f, flow: vec4f, profile: vec3f) -> vec3f {
  let w = clamp(mask.x, 0.0, 1.0);
  if (w <= 0.0005 || flow.y <= 0.0) { return p; }
  let t = flow.x;
  let freq = flow.z;
  let vertical = flow.w;
  let mode = profile.x;
  let lean = profile.z;
  let weight = pow(w, profile.y);
  let phase = mask.y * 6.2831853;
  let a = sin(t + phase + p.x * freq + p.z * freq * 0.65);
  let b = cos(t * 0.67 + phase * 1.73 - p.z * freq * 0.85);
  let gust = 0.72 + 0.28 * sin(t * 0.38 + p.x * 1.4);
  let radial = normalize(p.xz + vec2f(0.0001, 0.0));
  var d = vec3f(0.0);
  if (mode < 0.5) {
    let current = sin(t * 0.83 + p.z * 2.3 - w * 0.95);
    let x = (current * 0.55 + a * 0.45 + b * 0.15) * gust - lean;
    let z = (b * 0.65 - a * 0.25) * gust;
    d = vec3f(x, sin(t * 0.85 + phase * 1.3) * vertical - 0.22 * (x*x + z*z) * weight, z);
  } else if (mode < 1.5) {
    let flutter = sin(t * 1.35 + phase * 2.0 + p.x * freq);
    let curl = cos(t * 0.92 + phase * 1.4 - p.z * freq);
    d = vec3f(flutter * 0.75 + radial.x * curl * 0.35 - lean * 0.65, curl * vertical, curl * 0.65 + radial.y * flutter * 0.35);
  } else if (mode < 2.5) {
    let ripple = sin(t * 1.15 - phase * 2.0);
    let breathe = sin(t * 0.42) * 0.30;
    let outward = radial * (ripple + sin(t * 0.78 + phase * 3.0) * 0.45 + breathe) * 0.468;
    d = vec3f(outward.x, (ripple * 0.85 + breathe * 0.45) * vertical, outward.y);
  } else if (mode < 3.5) {
    d = normalize(n + vec3f(0.0, 0.15, 0.0)) * (sin(t + phase) * 0.70 + sin(t * 0.55 + phase * 1.6) * 0.30);
  } else {
    // The short filaments see the same reversing current as the LPS.
    // Only the fine ripple varies independently between neighbouring tips.
    let wave = t * 1.04 - dot(p.xz, vec2f(4.5, 2.3)) - 0.54 * w;
    let ripple = sin(2.17 * t + phase + p.z * freq);
    let x = 0.88 * sin(wave) + 0.17 * ripple - lean;
    let z = 0.36 * cos(wave) + 0.14 * ripple;
    d = vec3f(x, -vertical * (x*x + z*z) * 0.55, z);
  }
  return p + d * (flow.y * weight);
}`)

// Sparse nocturnal LPS sweeper elongation and temporary feeding puff lift along each
// strand axis (AQ-198). Returns exact vec3f(0.0) in resting Daylight.
const lpsPolypOffset = wgslFn<[Node, Node, Node, Node]>(`
fn reefLpsPolyp(mask: vec2f, strand: vec4f, response: vec4f, phaseTime: f32) -> vec3f {
  let w = clamp(mask.x, 0.0, 1.0);
  let nightMotion = clamp(response.x, 0.0, 1.0);
  let feedPuff = clamp(response.y, 0.0, 1.0);
  let allowSweepers = response.z;
  if (w <= 0.02 || (nightMotion <= 0.0001 && feedPuff <= 0.0001)) {
    return vec3f(0.0);
  }
  let reach = length(strand.yzw);
  let axis = select(vec3f(0.0, 1.0, 0.0), strand.yzw / reach, reach > 0.0001);
  let seed = mask.y;
  let hashed = fract(sin(seed * 73.1 + 1.37) * 43758.5453);
  let sweeperMask = smoothstep(0.74, 0.94, hashed) * allowSweepers;
  let sweeperExt = sweeperMask * pow(w, 1.45) * ${CORAL_POLYP_LIMITS.MAX_SWEEPER_REACH_LOCAL.toFixed(4)} * nightMotion;
  let puffExt = smoothstep(0.18, 0.95, w) * ${CORAL_POLYP_LIMITS.MAX_FEEDING_PUFF_LOCAL.toFixed(4)} * feedPuff;
  // Subtle languid nocturnal sweeper wave perpendicular to stalk axis.
  let sweepWave = sin(phaseTime * 0.68 + seed * 19.0 - w * 2.4) * sweeperExt * 0.42;
  let sweepCross = cos(phaseTime * 0.51 + seed * 13.0 - w * 1.9) * sweeperExt * 0.28;
  return axis * (sweeperExt + puffExt) + vec3f(sweepWave, 0.0, sweepCross);
}`)

// Turn the membrane about its moving bulb center. The unit quaternion
// rotates each cross-section without flattening the inflated end.
const tipRoll = wgslFn<[Node, Node, Node, Node]>(`
fn tipRoll(offset: vec3f, strand: vec3f, drift: vec3f, mask: vec2f) -> vec3f {
  let reach = length(strand);
  if (reach < 0.001 || mask.x < 0.8) { return vec3f(0.0); }
  let hinge = cross(strand / reach, drift) * (4.3 * smoothstep(0.8, 1.0, mask.x));
  let q = normalize(vec4f(hinge, 1.0));
  return 2.0 * cross(q.xyz, cross(q.xyz, offset) + q.w * offset);
}`)

export function coralMotion(
  u: NonNullable<SurfaceInputs['sway']>,
  hammer = false,
  tissue?: SurfaceInputs['tissue'],
  reefFlow?: WebGPUReefFlowUniforms,
  polypResponse?: WebGPUCoralPolypUniforms,
): { position: Node<'vec3'>; crown?: Node<'vec3'> } {
  const bubble = tissue === 'bubble'
  const liveTime = reefFlow ? live(u.uReefFreshTime).add(live(reefFlow.phaseOffset)) : live(u.uReefFreshTime)
  const baseAmpScale = reefFlow ? live(reefFlow.ampScale) : float(1)
  const baseLeanX = reefFlow ? live(reefFlow.leanX) : float(0)
  const isLpsFlow = hammer || tissue === 'torch' || bubble
  const ampScale = polypResponse && isLpsFlow
    ? baseAmpScale.mul(live(polypResponse.feedingSway).mul(CORAL_POLYP_LIMITS.MAX_FEEDING_SWAY_BOOST).add(1))
    : baseAmpScale
  const leanX = polypResponse && isLpsFlow
    ? baseLeanX.sub(live(polypResponse.feedingBiasX).mul(live(polypResponse.feedingPuff)).mul(CORAL_POLYP_LIMITS.MAX_FEEDING_BIAS_LEAN))
    : baseLeanX
  if (hammer || bubble || u.uReefFreshMode.value === -1) {
    const amplitude = float(u.uReefFreshAmp.value * (bubble ? .72 : 1)).mul(ampScale)
    const lag = hammer ? .68 : bubble ? .81 : 1.28
    const shoulder = STRAND_SHOULDER[hammer ? 'hammer' : bubble ? 'bubble' : 'torch']
    const mask = vec2(uv(1).x.div(shoulder), uv(1).y)
    const strand = hammer || bubble || tissue === 'torch' ? attribute('strandFlow', 'vec4') : vec4(0)
    const flow = vec4(liveTime, amplitude, lag, u.uReefFreshFlexPow.value)
    const shiftAt = (section: Node<'vec2'>) => {
      let shift = surge(section, flow, strand, leanX) as Node<'vec3'>
      if (polypResponse && isLpsFlow) {
        const response = vec4(live(polypResponse.nightMotion), live(polypResponse.feedingPuff), bubble ? 0 : 1, 0)
        shift = shift.add(lpsPolypOffset(section, strand, response, liveTime) as Node<'vec3'>)
      }
      if (!bubble) return shift
      // Leave room for the free end to roll inside the 1.75× sway envelope
      // even when the feeding pulse coincides with the strongest surge.
      return shift.mul(float(u.uReefFreshAmp.value * 1.42).div(shift.length().max(.0001)).min(1))
    }
    const drift = shiftAt(mask)
    const position = positionLocal.add(drift)
    if (!bubble) return { position }
    const center = attribute('strandCenter', 'vec3')
    const rotation = tipRoll(positionLocal.sub(center), strand.yzw, drift, mask) as Node<'vec3'>
    const roll = rotation.mul(float(u.uReefFreshAmp.value * .33).div(rotation.length().max(.0001)).min(1))
    // All vertices on the same stalk use the same displaced contact point.
    const crown = center.add(shiftAt(vec2(1, mask.y)))
    return { position: position.add(roll), crown }
  }
  const growth = tissue === 'acan' ? attribute('acanGrowth', 'vec4') : null
  const axis = growth ? growth.xyz : normalLocal
  const swayed = sway(positionLocal, axis, uv(1),
    vec4(liveTime.mul(u.uReefFreshSpeed.value), float(u.uReefFreshAmp.value).mul(ampScale), u.uReefFreshFreq.value, u.uReefFreshVertRatio.value),
    vec3(u.uReefFreshMode.value, u.uReefFreshFlexPow.value, leanX)) as Node<'vec3'>
  if (!polypResponse) return { position: swayed }
  if (growth) {
    // Feed extends the remaining reach, including when the colony has
    // already opened at night. Both states stay inside the mounted bounds.
    const closed = live(polypResponse.nightMotion).mul(.78).oneMinus()
    const reach = closed.mul(live(polypResponse.feedingPuff).oneMinus()).oneMinus()
    return { position: swayed.add(growth.xyz.mul(growth.w).mul(ACAN_REACH).mul(reach)) }
  }
  if (tissue === 'zoanthid') {
    return { position: swayed.add(attribute('polypClose', 'vec3').mul(live(polypResponse.nightMotion))) }
  }
  return { position: swayed }
}
