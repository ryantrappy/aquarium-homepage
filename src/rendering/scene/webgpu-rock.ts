import type { Node, Texture } from 'three/webgpu'
import {
  abs, dot, materialColor, normalWorldGeometry, positionGeometry, texture, vec2, vec3, wgslFn,
} from 'three/tsl'

// Match the eight-corner value noise used in reef-fresh. Use object space so
// the crust and mineral bands are continuous across the GLB's UV seams.
const noise = wgslFn<[Node]>(`
fn stoneNoise(p: vec3f) -> f32 {
  let f = smoothstep(vec3f(0.0),vec3f(1.0),fract(p));
  let corners = vec4f(dot(floor(p),vec3f(1.0,57.0,113.0))) + vec4f(0.0,1.0,57.0,58.0);
  var a = fract(corners * 0.1031);
  var b = fract((corners + 113.0)*0.1031);
  a *= a + 33.33;
  b *= b + 33.33;
  let v = mix(fract(2.0*a*a), fract(2.0*b*b), f.z);
  let rows = mix(v.xz,v.yw,f.x);
  return mix(rows.x,rows.y,f.y);
}`)

/**
 * Pure TypeScript reference for the WebGPU live-rock mineral & coralline grade.
 * Replaces rusty brown carbonate that crushes to charcoal under 16,000K reef
 * LEDs with porous calcareous reef limestone and plum-violet / rose-magenta
 * coralline algae encrustation.
 */
export const WEBGPU_ROCK_SHADOW_FLOOR = 0.082
export const WEBGPU_ROCK_PIT_DARKENING = 0.44
export const WEBGPU_ROCK_UNDERSIDE_BOUNCE = Object.freeze([0.18, 0.30, 0.42] as const)

export function evaluateWebGPURockTone(
  baseLuma: number,
  crustFactor: number,
  pitFactor: number,
): readonly [number, number, number] {
  const v = Math.max(0, Math.min(1, Number.isFinite(baseLuma) ? baseLuma : 0.2))
  const c = Math.max(0, Math.min(1, Number.isFinite(crustFactor) ? crustFactor : 0))
  const p = Math.max(0, Math.min(1, Number.isFinite(pitFactor) ? pitFactor : 0))
  const carbonate: [number, number, number] = [1.14, 1.05, 1.04]
  const coralline: [number, number, number] = [1.08, 0.44, 1.06]
  const gain = (WEBGPU_ROCK_SHADOW_FLOOR + 0.88 * v) * (1 - WEBGPU_ROCK_PIT_DARKENING * p)
  return [
    (carbonate[0] + (coralline[0] - carbonate[0]) * c) * gain,
    (carbonate[1] + (coralline[1] - carbonate[1]) * c) * gain,
    (carbonate[2] + (coralline[2] - carbonate[2]) * c) * gain,
  ]
}

const minerals = wgslFn<[Node, Node, Node, Node, Node, Node]>(`
fn reefMinerals(p: vec3f, base: vec3f, up: f32, fold: f32, stone: vec3f, local: vec3f) -> vec4f {
  let pigment = stoneNoise(p*13.7);
  let fine = stoneNoise(p*46.0+7.7);
  let fade = 1.0-smoothstep(0.36,1.0,length(fwidth(local*93.0)));
  var pores = 0.5;
  if (fade > 0.01) {
    pores = mix(0.5,stoneNoise(p*93.0),fade);
  }
  let ledge = smoothstep(-0.25,0.65,up);
  // Mature reef coralline algae favors sunlit calcareous faces and upper ridges.
  let crust = smoothstep(0.495,0.675,fold*0.29+pigment*0.38+fine*0.14+stone.r*0.10+ledge*0.11);
  let pits = 1.0-smoothstep(0.24,0.45,fine*0.55+pores*0.30+stone.r*0.15);
  let value = dot(base,vec3f(0.32,0.48,0.20));
  let strata = stoneNoise(p*vec3f(2.4,4.3,2.9)+2.7);
  let mineral = 0.53*strata + 0.28*pigment + 0.19*fine;
  // Cool calcareous limestone base so 16,000K reef light sculpts stone instead of crushing to mud.
  var carbonate = mix(vec3f(0.84,0.82,0.92),vec3f(1.36,1.24,1.18),smoothstep(0.32,0.64,mineral));
  carbonate = mix(carbonate,vec3f(1.18,1.10,1.06),smoothstep(0.43,0.73,fold*0.6+fine*0.4));
  let exposed = smoothstep(0.58,0.84,0.45*mineral+0.35*stone.r+0.20*ledge);
  carbonate = mix(carbonate,vec3f(1.74,1.64,1.58),exposed);
  // Plum-violet to rose-magenta coralline plates with subtle lilac ridges.
  var coralline = mix(vec3f(0.76,0.30,0.88),vec3f(1.26,0.44,1.08),pigment);
  coralline = mix(coralline,vec3f(1.42,0.74,1.36),smoothstep(0.56,0.86,stone.r*0.6+ledge*0.4));
  let relief = mix(0.62,1.28,smoothstep(0.20,0.76,stone.r))*(0.56+0.52*stone.g);
  let height = 0.031*stone.b+0.010*fine+0.008*crust-0.011*pits;
  let color = mix(carbonate,coralline,crust)*(${WEBGPU_ROCK_SHADOW_FLOOR}+0.88*value)*relief*(1.0-${WEBGPU_ROCK_PIT_DARKENING}*pits);
  return vec4f(color,height);
}`, [noise as typeof noise & Node])

export function rockSurface(map?: Texture) {
  const fold = noise(positionGeometry.mul(5.3).add(7.9)) as Node<'float'>
  const p = positionGeometry.add(vec3(.033,.042,-.024).mul(fold.sub(.5)))
  const n = normalWorldGeometry
  const w = abs(n).pow(4)
  const weight = w.div(dot(w,vec3(1)).max(.001))
  const coord = p.mul(1.33)
  const stone = map
    ? texture(map, coord.zy).rgb.mul(weight.x)
      .add(texture(map, coord.xz.add(vec2(.35,.13))).rgb.mul(weight.y))
      .add(texture(map, coord.xy.add(vec2(.57,.42))).rgb.mul(weight.z))
    : vec3(.5,.85,.5)
  return minerals(p, materialColor.rgb, n.y, fold, stone, positionGeometry) as Node<'vec4'>
}
