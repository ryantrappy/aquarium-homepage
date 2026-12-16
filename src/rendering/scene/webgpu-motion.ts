import type { Node } from 'three/webgpu'
import { normalLocal, positionLocal, reference, uv, vec3, vec4, wgslFn } from 'three/tsl'
import { FLEX_MOUTH_RETRACTION_RATIO } from './fish-body-flex'
import type { FishFlexUniforms } from './fish-flex-material'
import type { SurfaceInputs } from './surface-inputs'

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
  let gill = select(-1.0, 1.0, p.x >= 0.0) * amplitude.z * operculum * (0.5 - 0.5 * cos(resp - 1.57079633));
  let jaw = (1.0 - smoothstep(0.015, 0.075, s)) * smoothstep(-0.48, -0.06, y)
    * (1.0 - smoothstep(-0.03, 0.02, y));
  let mouth = amplitude.w * jaw * (0.5 - 0.5 * cos(resp));
  return p + shape.w * vec3f(tail + fin + gill, -mouth, -mouth * wave.w);
}`)

const live = (source: { value: number }) => reference('value', 'float', source)
export function fishPosition(u: FishFlexUniforms) {
  return flex(positionLocal,
    vec4(u.uFlexSnoutZ.value, u.uFlexBodyLength.value, u.uFlexBodyHalfHeight.value, live(u.uFlexEnabled)),
    vec4(live(u.uFlexWaveNumber), live(u.uFlexEnvelopeA), live(u.uFlexEnvelopeP), FLEX_MOUTH_RETRACTION_RATIO),
    vec4(live(u.uFlexTailAmplitude), live(u.uFlexFinRippleAmp), live(u.uFlexGillAmplitude), live(u.uFlexMouthAmplitude)),
    vec3(live(u.uFlexFrequencyHz), live(u.uFlexTime), live(u.uFlexPhase)))
}

// Hammer, torch and bubble tips share a reversing current. Shorter crowns follow
// sooner. Phase only varies the local response, so adjacent strands cannot
// fight the main surge. A shared ring weight keeps the torch bead attached.
const surge = wgslFn<[Node, Node]>(`
fn reefSurge(mask: vec2f, flow: vec4f) -> vec3f {
  let w = clamp(mask.x, 0.0, 1.0);
  if (w <= 0.0005 || flow.y <= 0.0) { return vec3f(0.0); }
  let phase = mask.y * 6.2831853;
  let time = flow.x * 1.04;
  let lag = (flow.z + 0.18 * sin(phase)) * smoothstep(0.0, 1.0, w);
  let f = time - lag;
  let strength = 0.84 + 0.16 * sin(time * 0.37);
  let x = strength * (sin(f) + 0.12 * sin(1.83 * f + phase));
  let z = 0.42 * cos(f * 0.76) + 0.11 * sin(f + phase);
  let y = 0.13 * cos(f) - 0.16 * (x*x + z*z);
  // Clamp the slope to zero at the crown. Weight stays in [0,1] and
  // the peak vector length is below 1.31 times the authored amplitude.
  let weight = pow(w, flow.w) * (1.0 + flow.w * (1.0 - w));
  return vec3f(x, y, z) * (flow.y * weight);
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
  let weight = pow(w, profile.y);
  let phase = mask.y * 6.2831853;
  let a = sin(t + phase + p.x * freq + p.z * freq * 0.65);
  let b = cos(t * 0.67 + phase * 1.73 - p.z * freq * 0.85);
  let gust = 0.72 + 0.28 * sin(t * 0.38 + p.x * 1.4);
  let radial = normalize(p.xz + vec2f(0.0001, 0.0));
  var d = vec3f(0.0);
  if (mode < 0.5) {
    let current = sin(t * 0.83 + p.z * 2.3 - w * 0.95);
    let x = (current * 0.55 + a * 0.45 + b * 0.15) * gust;
    let z = (b * 0.65 - a * 0.25) * gust;
    d = vec3f(x, sin(t * 0.85 + phase * 1.3) * vertical - 0.22 * (x*x + z*z) * weight, z);
  } else if (mode < 1.5) {
    let flutter = sin(t * 1.35 + phase * 2.0 + p.x * freq);
    let curl = cos(t * 0.92 + phase * 1.4 - p.z * freq);
    d = vec3f(flutter * 0.75 + radial.x * curl * 0.35, curl * vertical, curl * 0.65 + radial.y * flutter * 0.35);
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

export function coralPosition(u: NonNullable<SurfaceInputs['sway']>, hammer = false, tissue?: SurfaceInputs['tissue']) {
  const bubble = tissue === 'bubble'
  if (hammer || bubble || u.uReefFreshMode.value === -1) {
    const amplitude = u.uReefFreshAmp.value * (bubble ? .64 : 1)
    const lag = hammer ? .68 : bubble ? .81 : 1.28
    return positionLocal.add(surge(uv(1), vec4(live(u.uReefFreshTime),
      amplitude, lag, u.uReefFreshFlexPow.value)) as Node<'vec3'>)
  }
  // Carry an Acan's small feeding tentacles with the inflated polyp.
  // Full normal extrusion would turn the tips inside out on contraction.
  const axis = tissue === 'acan' ? normalLocal.add(vec3(0, 3, 2)) : normalLocal
  return sway(positionLocal, axis, uv(1),
    vec4(live(u.uReefFreshTime).mul(u.uReefFreshSpeed.value), u.uReefFreshAmp.value, u.uReefFreshFreq.value, u.uReefFreshVertRatio.value),
    vec3(u.uReefFreshMode.value, u.uReefFreshFlexPow.value, 0))
}
