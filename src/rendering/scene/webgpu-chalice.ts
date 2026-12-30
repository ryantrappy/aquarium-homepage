import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { mix, normalMap, positionGeometry, smoothstep, texture, uv, vec2, vec3, wgsl, wgslFn } from 'three/tsl'
import { reliefNormal } from './webgpu-corallites'

// Jitter cell corners independently. Only four corners can reach this
// fragment within the radius of a lobe. Keep size stable for each cell.
const lobes = wgsl(`
fn chaliceNoise(key: u32) -> vec3f {
  var h = (key ^ (key >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return vec3f(f32(h & 255u), f32((h >> 8u) & 255u), f32((h >> 16u) & 255u)) / 255.0;
}

fn chaliceLobe(p: vec2f) -> f32 {
  var best = 1.0;
  for (var i = 0; i < 4; i++) {
    let site = floor(p) + vec2f(f32(i & 1), f32(i >> 1));
    let key = bitcast<u32>(i32(site.x) + i32(site.y) * 65537);
    let jitter = chaliceNoise(key);
    let offset = jitter.xy - 0.5;
    let size = jitter.z;
    let aspect = 0.77 + 0.52 * size;
    let delta = p - site - 0.68 * offset;
    let d = length(delta * vec2f(aspect, 1.0 / aspect)) / (0.68 + 0.32 * size);
    best = min(best, d);
  }
  return best;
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

// Unroll each plate into its own disc. The exported U wraps once around a
// whorl and V runs from .01 at the centre to .70 on the upper lip. The
// three authored phase seeds distinguish the large plate and two offsets.
const chalice = wgslFn<[Node, Node, Node, Node]>(`
fn chaliceFields(st: vec2f, seed: f32, grain: f32, pos: vec3f) -> vec4f {
  let angle = st.x * 6.2831853;
  let radius = (st.y - 0.01) / 0.69;
  let disc = vec2f(cos(angle), sin(angle)) * radius;
  let scale = 1.05 + 0.38 * (1.0 - smoothstep(0.5, 0.9, seed))
                       + 0.43 * (1.0 - smoothstep(0.4, 0.5, seed));
  let p = disc * scale + vec2f(17.0, 43.0) * seed;
  let cell = chaliceLobe(p);
  let fine = pos * 116.0 + 0.62 * sin(pos.zxy * 136.0 + pos.yzx * 87.0);
  let fade = 1.0 - smoothstep(0.47, 1.60, length(fwidth(fine)));
  let bead = chaliceBead(fine) * fade;
  let ridge = bead + 0.32 * (1.0 - fade);
  let d = cell + 0.13 * (grain - 0.5) + 0.092 * (ridge - 0.5);
  let pupil = 1.0 - smoothstep(0.02, 0.091, cell);
  let eye = (1.0 - smoothstep(0.132, 0.213, d)) * (1.0 - pupil * 0.38);
  let halo = 1.0 - smoothstep(0.18, 0.59, d);
  let mound = 1.0 - smoothstep(0.13, 0.57, cell);
  return vec4f(eye, halo, ridge, 0.013 * mound - 0.005 * pupil + 0.0048 * bead);
}`, [lobes])

export function shadeChalice(
  node: MeshStandardNodeMaterial, base: Node<'vec3'>, detail: Node<'vec4'>,
  profile: Node<'float'>, seed: Node<'float'>,
) {
  const field = chalice(uv(), seed, detail.b, positionGeometry) as Node<'vec4'>
  const upper = smoothstep(.026, .052, profile)
  const margin = smoothstep(.012, .021, profile).mul(smoothstep(.024, .042, profile).oneMinus())
  const lip = field.r.mul(upper)
  const halo = field.g.mul(upper)
  const lagoon = mix(vec3(.069, .123, .14), vec3(.108, .35, .36), base.g.mul(1.4).add(detail.b.mul(.31)).clamp())
  const flesh = mix(lagoon, vec3(.112, .49, .123), halo)
  const pigment = field.b.mul(.49).add(detail.b.mul(.38)).add(.61)
  const rim = mix(flesh, vec3(.21, .67, .54), margin.mul(.85))
  const color = mix(rim, vec3(1.04, .129, .057), lip).mul(pigment)
  const relief = field.a.mul(upper.mul(.70).add(.30)).add(detail.a.mul(.0015))
  const normal = node.normalMap ? normalMap(texture(node.normalMap), vec2(node.normalScale).mul(.22)) : undefined
  node.normalNode = reliefNormal(relief, normal)
  node.roughnessNode = field.b.mul(-.14).add(.61).sub(lip.mul(.07))
  const fluorescence = mix(vec3(.06, .67, .60).mul(margin.mul(.55).add(.19)),
    vec3(.23, 1.07, .27).mul(.53), halo)
  return {
    color,
    scattering: lip.mul(.41).add(halo.mul(.16)).add(margin.mul(.19)).add(.27),
    fluorescence: mix(fluorescence, vec3(1.28, .21, .065), lip).mul(pigment),
  }
}
