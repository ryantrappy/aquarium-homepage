import type { Node, Texture } from 'three/webgpu'
import {
  abs, dot, materialColor, normalWorldGeometry, positionGeometry, texture, vec2, vec3, wgslFn,
} from 'three/tsl'

// Object-space value noise keeps the growth margin continuous across UV seams.
// Hash all three signed cell coordinates. A linear index aliases on diagonals.
const noise = wgslFn<[Node]>(`
fn stoneNoise(p: vec3f) -> f32 {
  let f = smoothstep(vec3f(0.0), vec3f(1.0), fract(p));
  let cell = bitcast<vec3u>(vec3i(floor(p)));
  let x = (cell.x + vec4u(0, 1, 0, 1)) * 0x8da6b343u;
  let y = (cell.y + vec4u(0, 0, 1, 1)) * 0xd8163841u;
  var a = x ^ y ^ vec4u(cell.z * 0xcb1ab31fu);
  var b = x ^ y ^ vec4u((cell.z + 1u) * 0xcb1ab31fu);
  a = (a ^ (a >> vec4u(16))) * 0x7feb352du;
  b = (b ^ (b >> vec4u(16))) * 0x7feb352du;
  a = (a ^ (a >> vec4u(15))) * 0x846ca68bu;
  b = (b ^ (b >> vec4u(15))) * 0x846ca68bu;
  let v = mix(vec4f(a), vec4f(b), f.z) / 4294967296.0;
  let row = mix(v.xz, v.yw, f.x);
  return mix(row.x, row.y, f.y);
}`)

// Relative pigment strengths under the cool reef fixture. The stone map supplies
// smaller variations in diffuse albedo, cavity occlusion and displacement.
const CARBONATE = [1.12, 0.73, 0.38] as const
const CORALLINE = [0.64, 0.135, 0.265] as const
const ALBEDO_GAIN = 1.28
export const WEBGPU_ROCK_SHADOW_FLOOR = 0.32
export const WEBGPU_ROCK_PIT_DARKENING = 0.67
export const WEBGPU_ROCK_UNDERSIDE_BOUNCE = Object.freeze([0.16, 0.20, 0.28] as const)

export function evaluateWebGPURockTone(
  baseLuma: number,
  crustFactor: number,
  pitFactor: number,
): readonly [number, number, number] {
  const v = Math.max(0, Math.min(1, Number.isFinite(baseLuma) ? baseLuma : 0.2))
  const c = Math.max(0, Math.min(1, Number.isFinite(crustFactor) ? crustFactor : 0))
  const p = Math.max(0, Math.min(1, Number.isFinite(pitFactor) ? pitFactor : 0))
  const gain = (WEBGPU_ROCK_SHADOW_FLOOR + ALBEDO_GAIN * v) * (1 - WEBGPU_ROCK_PIT_DARKENING * p)
  const channel = (i: number) => Math.min(1, (CARBONATE[i] + (CORALLINE[i] - CARBONATE[i]) * c) * gain)
  return [channel(0), channel(1), channel(2)]
}

const minerals = wgslFn<[Node, Node, Node, Node, Node, Node]>(`
fn reefMinerals(p: vec3f, base: vec3f, up: f32, fold: f32, stone: vec3f, local: vec3f) -> vec4f {
  let ledge = smoothstep(-0.34, 0.48, up);
  let exposure = smoothstep(0.02, 0.42, up);
  let vein = stoneNoise(p * vec3f(3.4, 6.8, 4.2) + 2.7);
  let island = stoneNoise(p * 19.3);
  let chip = stoneNoise(p * 49.0 + 7.7);
  let crag = stoneNoise(p * vec3f(11.4, 14.8, 12.2) + 13.1);
  let fade = 1.0 - smoothstep(0.45, 1.35, length(fwidth(local * 117.0)));
  let grain = mix(0.5, stoneNoise(p * 117.0), fade);
  // Crisp scalloped calcareous coralline plates instead of soft airbrushed decals.
  let violet = smoothstep(-0.02, 0.14, base.b - base.g);
  let growth = 0.20 * fold + 0.26 * island + 0.18 * chip + 0.13 * stone.r + 0.11 * grain + 0.12 * violet;
  let crust = smoothstep(0.532, 0.556, growth) * exposure;
  let rim = (1.0 - smoothstep(0.0, 0.015, abs(growth - 0.544))) * exposure;

  // Deep open karst pores and micro-crevices cut sharply across the limestone.
  let channel = 0.54 * island + 0.26 * chip + 0.20 * stone.g;
  let cavity = 1.0 - smoothstep(0.245, 0.338, channel);
  let pinhole = 1.0 - smoothstep(0.275, 0.352, 0.42 * chip + 0.36 * grain + 0.22 * stone.g);
  let pits = max(cavity, pinhole);
  let hue = smoothstep(0.30, 0.66, 0.52 * vein + 0.28 * chip + 0.20 * stone.r);
  let mineral = mix(vec3f(${CARBONATE.join(', ')}), vec3f(0.80, 0.76, 0.58), hue);
  let age = smoothstep(0.26, 0.80, vein * 0.60 + chip * 0.40);
  let plate = mix(vec3f(${CORALLINE.join(', ')}), vec3f(0.92, 0.24, 0.26), age);
  let flecks = smoothstep(0.65, 0.75, 0.36 * grain + 0.34 * chip + 0.30 * stone.b);
  let pigment = mix(mineral, plate, crust) + rim * vec3f(0.32, 0.26, 0.25)
    + flecks * vec3f(0.42, 0.38, 0.31);
  let value = dot(base, vec3f(0.32, 0.48, 0.20));
  let relief = mix(0.42, 1.44, smoothstep(0.24, 0.68, stone.r)) * (0.54 + 1.28 * stone.g);
  let albedo = pigment * (${WEBGPU_ROCK_SHADOW_FLOOR} + ${ALBEDO_GAIN} * value) * relief;
  let overhangShadow = 0.34 + 0.66 * ledge;
  let color = albedo * (1.0 - ${WEBGPU_ROCK_PIT_DARKENING} * pits) * overhangShadow;
  let height = 0.024 * stone.b + 0.011 * crag + 0.009 * chip + 0.005 * crust + 0.002 * rim + 0.006 * flecks
    - 0.022 * cavity - 0.009 * pinhole;
  return vec4f(min(color, vec3f(1.0)), height);
}`, [noise as typeof noise & Node])

export function rockSurface(map?: Texture) {
  const fold = noise(positionGeometry.mul(5.3).add(7.9)) as Node<'float'>
  const p = positionGeometry.add(vec3(.033,.042,-.024).mul(fold.sub(.5)))
  const n = normalWorldGeometry
  const w = abs(n).pow(4)
  const weight = w.div(dot(w,vec3(1)).max(.001))
  const coord = p.mul(0.83)
  const stone = map
    ? texture(map, coord.zy).rgb.mul(weight.x)
      .add(texture(map, coord.xz.add(vec2(.35,.13))).rgb.mul(weight.y))
      .add(texture(map, coord.xy.add(vec2(.57,.42))).rgb.mul(weight.z))
    : vec3(.5,.85,.5)
  return minerals(p, materialColor.rgb, n.y, fold, stone, positionGeometry) as Node<'vec4'>
}
