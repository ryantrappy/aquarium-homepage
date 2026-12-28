import type { Node } from 'three/webgpu'
import { attribute, float, normalLocal, positionLocal, reference, uv, vec2, vec3, vec4, wgslFn } from 'three/tsl'
import { FLEX_MOUTH_RETRACTION_RATIO } from './fish-body-flex'
import type { FishFlexUniforms } from './fish-flex-material'
import { STRAND_SHOULDER } from './strand-flow'
import type { SurfaceInputs } from './surface-inputs'

export type WebGPUReefFlowUniforms = Readonly<{
  phaseOffset: { value: number }
  ampScale: { value: number }
  leanX: { value: number }
}>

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
    let shim = cos(t * 1.12 + phase * 1.8 + p.z * freq);
    d = vec3f(sin(t * 1.45 + phase * 2.5 + p.x * freq) * 0.85, shim * vertical, shim * 0.75);
  }
  return p + d * (flow.y * weight);
}`)

export function coralPosition(
  u: NonNullable<SurfaceInputs['sway']>,
  hammer = false,
  tissue?: SurfaceInputs['tissue'],
  reefFlow?: WebGPUReefFlowUniforms,
) {
  const bubble = tissue === 'bubble'
  const liveTime = reefFlow ? live(u.uReefFreshTime).add(live(reefFlow.phaseOffset)) : live(u.uReefFreshTime)
  const ampScale = reefFlow ? live(reefFlow.ampScale) : float(1)
  const leanX = reefFlow ? live(reefFlow.leanX) : float(0)
  if (hammer || bubble || u.uReefFreshMode.value === -1) {
    const amplitude = float(u.uReefFreshAmp.value * (bubble ? .72 : 1)).mul(ampScale)
    const lag = hammer ? .68 : bubble ? .81 : 1.28
    const shoulder = STRAND_SHOULDER[hammer ? 'hammer' : bubble ? 'bubble' : 'torch']
    const mask = vec2(uv(1).x.div(shoulder), uv(1).y)
    const strand = hammer || bubble || tissue === 'torch' ? attribute('strandFlow', 'vec4') : vec4(0)
    return positionLocal.add(surge(mask, vec4(liveTime,
      amplitude, lag, u.uReefFreshFlexPow.value), strand, leanX) as Node<'vec3'>)
  }
  // Carry an Acan's small feeding tentacles with the inflated polyp.
  // Full normal extrusion would turn the tips inside out on contraction.
  const axis = tissue === 'acan' ? normalLocal.add(vec3(0, 3, 2)) : normalLocal
  return sway(positionLocal, axis, uv(1),
    vec4(liveTime.mul(u.uReefFreshSpeed.value), float(u.uReefFreshAmp.value).mul(ampScale), u.uReefFreshFreq.value, u.uReefFreshVertRatio.value),
    vec3(u.uReefFreshMode.value, u.uReefFreshFlexPow.value, leanX))
}
