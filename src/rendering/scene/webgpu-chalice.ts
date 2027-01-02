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
  let pupil = 1.0 - smoothstep(0.028, 0.135, cell);
  let eye = (1.0 - smoothstep(0.085, 0.34, d)) * (1.0 - pupil * 0.72);
  let halo = 1.0 - smoothstep(0.14, 0.74, d);
  let mound = 1.0 - smoothstep(0.12, 0.62, cell);
  return vec4f(eye, halo, ridge, 0.0036 * mound - 0.0032 * pupil + 0.0032 * bead);
}`, [lobes])

export function shadeChalice(
  node: MeshStandardNodeMaterial, base: Node<'vec3'>, detail: Node<'vec4'>,
  profile: Node<'float'>, seed: Node<'float'>,
) {
  const field = chalice(vertexColor().r, seed, detail.b, positionGeometry) as Node<'vec4'>
  const upper = smoothstep(.024, .052, profile)
  const margin = smoothstep(.010, .021, profile).mul(smoothstep(.024, .054, profile).oneMinus())
  const lip = field.r.mul(upper)
  const halo = field.g.mul(upper)
  // Hydrated slate-teal and jade-turquoise Echinophyllia tissue with bumpy
  // calcareous verrucae, natural marbled warm-coral eyes, and a soft pale-mint
  // calcified growing margin blending naturally onto the live rock.
  const lagoon = mix(vec3(.095, .215, .265), vec3(.195, .445, .465), base.g.mul(1.35).add(detail.b.mul(.36)).clamp())
  const flesh = mix(lagoon, vec3(.23, .49, .38), halo.mul(.78))
  const pigment = field.b.mul(.44).add(detail.b.mul(.34)).add(.68)
  const rim = mix(flesh, vec3(.38, .72, .68), margin.mul(detail.b.mul(.46).add(.44)))
  const encrusting = mix(vec3(.14, .11, .17), vec3(.33, .21, .28), field.b)
  const returnEdge = smoothstep(.008, .029, profile.add(detail.b.sub(.5).mul(.018))).oneMinus()
  const pore = detail.g.mul(upper).mul(lip.oneMinus())
  const coral = mix(vec3(.66, .24, .12), vec3(.98, .50, .19), field.b)
  const color = mix(mix(rim, coral, lip.mul(.84)), encrusting, returnEdge).mul(pigment).mul(pore.mul(-.38).add(1))
  const relief = field.a.mul(upper.mul(.74).add(.26)).add(detail.a.mul(.0028)).sub(pore.mul(.0014))
  const normal = node.normalMap ? normalMap(texture(node.normalMap), vec2(node.normalScale).mul(.24)) : undefined
  node.normalNode = reliefNormal(relief, normal)
  // Wet hydrated mucus sheen over bumpy verrucae pustules.
  node.roughnessNode = field.b.mul(-.14).add(.28).sub(lip.mul(.09)).clamp(.12, .36)
  const fluorescence = mix(vec3(.10, .74, .68).mul(margin.mul(.62).add(.24)),
    vec3(.24, .98, .44).mul(.56), halo)
  return {
    color,
    scattering: lip.mul(.44).add(halo.mul(.24)).add(margin.mul(.36)).add(.30),
    fluorescence: mix(fluorescence, vec3(1.12, .34, .11), lip).mul(pigment),
  }
}
