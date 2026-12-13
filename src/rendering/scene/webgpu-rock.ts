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

const minerals = wgslFn<[Node, Node, Node, Node, Node, Node]>(`
fn reefMinerals(p: vec3f, base: vec3f, up: f32, fold: f32, stone: vec3f, local: vec3f) -> vec4f {
  let pigment = stoneNoise(p*13.7);
  let fine = stoneNoise(p*46.0+7.7);
  let fade = 1.0-smoothstep(0.36,1.0,length(fwidth(local*93.0)));
  let pores = mix(0.5,stoneNoise(p*93.0),fade);
  let crust = smoothstep(0.603,0.72,fold*0.31+pigment*0.42+fine*0.17+stone.r*0.10);
  let pits = 1.0-smoothstep(0.26,0.46,fine*0.55+pores*0.30+stone.r*0.15);
  let ledge = smoothstep(-0.25,0.65,up);
  let value = dot(base,vec3f(0.32,0.48,0.20));
  let strata = stoneNoise(p*vec3f(2.4,4.3,2.9)+2.7);
  let mineral = 0.53*strata + 0.28*pigment + 0.19*fine;
  var carbonate = mix(vec3f(1.18,0.58,0.33),vec3f(2.22,1.31,0.55),smoothstep(0.34,0.62,mineral));
  carbonate = mix(carbonate,vec3f(1.24,1.04,0.83),smoothstep(0.43,0.73,fold*0.6+fine*0.4));
  let exposed = smoothstep(0.58,0.82,0.45*mineral+0.35*stone.r+0.20*ledge);
  carbonate = mix(carbonate,vec3f(2.09,1.85,1.49),exposed);
  let coralline = mix(vec3f(1.13,0.42,0.48),vec3f(1.85,0.61,0.77),pigment);
  let relief = mix(0.54,1.32,smoothstep(0.20,0.76,stone.r))*(0.48+0.60*stone.g);
  let height = 0.029*stone.b+0.009*fine+0.007*crust-0.010*pits;
  let color = mix(carbonate,coralline,crust)*(0.022+0.90*value)*relief*(1.0-0.59*pits);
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
