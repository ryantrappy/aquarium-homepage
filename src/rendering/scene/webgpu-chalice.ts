import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { mix, normalMap, positionGeometry, smoothstep, texture, vertexColor, vec2, vec3, wgsl, wgslFn } from 'three/tsl'
import { reliefNormal } from './webgpu-corallites'

// Jitter cell corners independently. Only four corners can reach this
// fragment within the radius of a lobe. Keep size stable for each cell.
const lobes = wgsl(`
fn chaliceNoise(key: u32) -> vec3f {
  var h = (key ^ (key >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return vec3f(f32(h & 255u), f32((h >> 8u) & 255u), f32((h >> 16u) & 255u)) / 255.0;
}

// Fine lobes grow at a fixed physical scale across folds and UV seams.
fn chaliceBead(p: vec3f) -> f32 {
  var dist = 1.0;
  for (var i = 0; i < 8; i++) {
    let cell = floor(p) + vec3f(f32(i & 1), f32((i >> 1) & 1), f32(i >> 2));
    let key = bitcast<u32>(i32(cell.x) + i32(cell.y) * 263 + i32(cell.z) * 65537);
    let noise = chaliceNoise(key);
    dist = min(dist, length(p - cell - 0.65 * (noise - 0.5)));
  }
  return 1.0 - smoothstep(0.25, 0.76, dist);
}`)

// Red holds the fitted oral field on the displaced whorl, including its
// recessed centre. Shade finer tissue at the fragment's physical scale.
const chalice = wgslFn<[Node, Node, Node, Node]>(`
fn chaliceFields(eyeMask: f32, seed: f32, grain: f32, pos: vec3f) -> vec4f {
  let cell = 1.0 - eyeMask;
  let fine = pos * 116.0 + (0.5 + seed * 0.20) * sin(pos.zxy * 136.0 + pos.yzx * 87.0);
  let fade = 1.0 - smoothstep(0.47, 1.60, length(fwidth(fine)));
  let bead = chaliceBead(fine) * fade;
  let ridge = bead + 0.32 * (1.0 - fade);
  let d = cell + 0.13 * (grain - 0.5) + 0.092 * (ridge - 0.5);
  let pupil = 1.0 - smoothstep(0.031, 0.124, cell);
  let eye = (1.0 - smoothstep(0.095, 0.294, d)) * (1.0 - pupil * 0.82);
  let halo = 1.0 - smoothstep(0.16, 0.64, d);
  let mound = 1.0 - smoothstep(0.13, 0.57, cell);
  return vec4f(eye, halo, ridge, 0.003 * mound - 0.003 * pupil + 0.0022 * bead);
}`, [lobes])

export function shadeChalice(
  node: MeshStandardNodeMaterial, base: Node<'vec3'>, detail: Node<'vec4'>,
  profile: Node<'float'>, seed: Node<'float'>,
) {
  const field = chalice(vertexColor().r, seed, detail.b, positionGeometry) as Node<'vec4'>
  const upper = smoothstep(.026, .052, profile)
  const margin = smoothstep(.012, .021, profile).mul(smoothstep(.024, .042, profile).oneMinus())
  const lip = field.r.mul(upper)
  const halo = field.g.mul(upper)
  const lagoon = mix(vec3(.054, .079, .121), vec3(.141, .266, .289), base.g.mul(1.4).add(detail.b.mul(.31)).clamp())
  const flesh = mix(lagoon, vec3(.204, .35, .162), halo)
  const pigment = field.b.mul(.49).add(detail.b.mul(.38)).add(.61)
  const rim = mix(flesh, vec3(.147, .33, .276), margin.mul(detail.b.mul(.57).add(.20)))
  const encrusting = mix(vec3(.053, .032, .047), vec3(.294, .111, .134), field.b)
  const returnEdge = smoothstep(.009, .031, profile.add(detail.b.sub(.5).mul(.018))).oneMinus()
  const pore = detail.g.mul(upper).mul(lip.oneMinus())
  const coral = mix(vec3(.74, .123, .038), vec3(1.23, .48, .091), field.b)
  const color = mix(mix(rim, coral, lip), encrusting, returnEdge).mul(pigment).mul(pore.mul(-.48).add(1))
  const relief = field.a.mul(upper.mul(.70).add(.30)).add(detail.a.mul(.0021)).sub(pore.mul(.0012))
  const normal = node.normalMap ? normalMap(texture(node.normalMap), vec2(node.normalScale).mul(.22)) : undefined
  node.normalNode = reliefNormal(relief, normal)
  node.roughnessNode = field.b.mul(-.15).add(.56).sub(lip.mul(.18))
  const fluorescence = mix(vec3(.06, .67, .60).mul(margin.mul(.55).add(.19)),
    vec3(.23, 1.07, .27).mul(.53), halo)
  return {
    color,
    scattering: lip.mul(.67).add(halo.mul(.16)).add(margin.mul(.19)).add(.27),
    fluorescence: mix(fluorescence, vec3(1.28, .21, .065), lip).mul(pigment),
  }
}
