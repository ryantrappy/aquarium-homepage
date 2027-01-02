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
  let pupil = 1.0 - smoothstep(0.030, 0.122, cell);
  let eye = (1.0 - smoothstep(0.092, 0.298, d)) * (1.0 - pupil * 0.85);
  let halo = 1.0 - smoothstep(0.16, 0.65, d);
  let mound = 1.0 - smoothstep(0.13, 0.58, cell);
  return vec4f(eye, halo, ridge, 0.0033 * mound - 0.0032 * pupil + 0.0026 * bead);
}`, [lobes])

export function shadeChalice(
  node: MeshStandardNodeMaterial, base: Node<'vec3'>, detail: Node<'vec4'>,
  profile: Node<'float'>, seed: Node<'float'>,
) {
  const field = chalice(vertexColor().r, seed, detail.b, positionGeometry) as Node<'vec4'>
  const upper = smoothstep(.025, .052, profile)
  const margin = smoothstep(.011, .021, profile).mul(smoothstep(.024, .046, profile).oneMinus())
  const lip = field.r.mul(upper)
  const halo = field.g.mul(upper)
  // Miami Hurricane Chalice: deep velvety indigo-slate living flesh with fine
  // textured verrucae (non-metallic matte-fleshy roughness), crisp vibrant
  // flame-orange corallite eyes, and a soft living teal-slate margin.
  const lagoon = mix(vec3(.048, .086, .142), vec3(.122, .252, .295), base.g.mul(1.38).add(detail.b.mul(.32)).clamp())
  const flesh = mix(lagoon, vec3(.155, .315, .172), halo.mul(.78))
  const pigment = field.b.mul(.48).add(detail.b.mul(.38)).add(.61)
  const rim = mix(flesh, vec3(.165, .355, .295), margin.mul(detail.b.mul(.52).add(.28)))
  const encrusting = mix(vec3(.078, .046, .064), vec3(.285, .125, .152), field.b)
  const returnEdge = smoothstep(.009, .031, profile.add(detail.b.sub(.5).mul(.018))).oneMinus()
  const pore = detail.g.mul(upper).mul(lip.oneMinus())
  const coral = mix(vec3(.88, .135, .018), vec3(1.36, .44, .032), field.b)
  const color = mix(mix(rim, coral, lip), encrusting, returnEdge).mul(pigment).mul(pore.mul(-.46).add(1))
  const relief = field.a.mul(upper.mul(.72).add(.28)).add(detail.a.mul(.0024)).sub(pore.mul(.0013))
  const normal = node.normalMap ? normalMap(texture(node.normalMap), vec2(node.normalScale).mul(.24)) : undefined
  node.normalNode = reliefNormal(relief, normal)
  // Velvety fleshy chalice tissue rather than polished/metallic sheen.
  node.roughnessNode = field.b.mul(-.11).add(.63).sub(lip.mul(.09)).clamp(.45, .69)
  const fluorescence = mix(vec3(.06, .66, .60).mul(margin.mul(.56).add(.19)),
    vec3(.22, 1.02, .28).mul(.50), halo)
  return {
    color,
    scattering: lip.mul(.70).add(halo.mul(.17)).add(margin.mul(.22)).add(.25),
    fluorescence: mix(fluorescence, vec3(1.42, .23, .025), lip).mul(pigment),
  }
}
