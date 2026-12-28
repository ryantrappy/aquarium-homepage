import type { Node } from 'three/webgpu'
import { float, Fn, If, int, Loop, reference, uniformArray, vec4, wgslFn } from 'three/tsl'
import { WATER_IMPULSE_DURATION_SECONDS, type WaterDisturbanceUniforms } from './water-disturbances'
import { SURFACE_FOCUS_NORMALISER } from './surface-waves'

// Analytic slopes of a damped travelling wave packet. Curvature uses the
// carrier's short-wave term as a convergence proxy for the floor caustics.
const pelletWave = wgslFn<[Node, Node]>(`
fn pelletSurfaceWave(p: vec2f, entry: vec4f) -> vec4f {
  let offset = p - entry.xy;
  let radius = length(offset);
  let age = entry.z;
  let q = radius - (0.045 + 1.25 * age);
  let width = 0.095 + 0.15 * age;
  if (abs(q) > width * 3.0) { return vec4f(0.0); }
  let attack = smoothstep(0.0, 0.10, age);
  let decay = exp(-1.75 * age) * (1.0 - smoothstep(1.15, ${WATER_IMPULSE_DURATION_SECONDS.toFixed(2)}, age));
  let amplitude = 0.0065 * entry.w * attack * decay * exp(-q * q / (width * width));
  let k = 25.1;
  let h = amplitude * cos(k * q);
  let dh = -amplitude * k * sin(k * q) - h * 2.0 * q / (width * width);
  let slope = dh * offset / max(radius, 0.045);
  return vec4f(h, slope, h * k * k / ${SURFACE_FOCUS_NORMALISER.toFixed(6)});
}`)

const pumpWave = wgslFn<[Node, Node, Node]>(`
fn powerheadSurfaceWave(p: vec2f, t: f32, chop: vec4f) -> vec4f {
  let downstream = chop.x - p.x;
  let reach = smoothstep(-0.15, 0.75, downstream) * (1.0 - smoothstep(4.5, 8.5, downstream));
  let cross = (p.y - chop.y - 0.5) / (0.85 + 0.43 * max(downstream, 0.0));
  let gain = chop.z * reach * exp(-cross * cross);
  let kA = vec2f(-16.8, 7.5);
  let kB = vec2f(-12.5, -15.3);
  let pA = dot(p - chop.xy, kA) - 11.8 * t;
  let pB = dot(p - chop.xy, kB) - 13.5 * t + 1.1;
  let hA = 0.0032 * sin(pA);
  let hB = 0.0024 * sin(pB);
  let slope = 0.0032 * cos(pA) * kA + 0.0024 * cos(pB) * kB;
  let focus = (hA * dot(kA, kA) + hB * dot(kB, kB)) / ${SURFACE_FOCUS_NORMALISER.toFixed(6)};
  return gain * vec4f(hA + hB, slope, focus);
}`)

export function surfaceDisturbances(p: Node<'vec2'>, t: Node<'float'>, u: WaterDisturbanceUniforms) {
  const chop = reference('value', 'vec4', u.chop)
  const entries = uniformArray(u.entries, 'vec4')
  const count = reference('value', 'int', u.entryCount)

  return Fn(() => {
    const result = vec4(0).toVar()
    If(chop.z.greaterThan(float(0)), () => {
      result.addAssign(pumpWave(p, t, chop) as Node<'vec4'>)
    })
    // A dynamically bounded loop leaves the otherwise identical idle shader
    // free of per-pellet work on both the floor and the ceiling.
    Loop(int(count), ({ i }) => {
      result.addAssign(pelletWave(p, entries.element(i)) as Node<'vec4'>)
    })
    return result
  })()
}
