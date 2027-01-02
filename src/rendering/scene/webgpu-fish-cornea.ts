import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { cameraPosition, materialRoughness, modelWorldMatrix, positionGeometry, positionWorld, uv, vec2, wgslFn } from 'three/tsl'
import { WATER_SURFACE_Y } from './underwater-optics'
import { WEBGPU_FIXTURE } from './webgpu-fixture'

// The two flanks share one profile. Use the sculpted orbital center and
// radii in the builders' 1206 × 804 coordinates, before texture resizing.
export const REEF_EYE_PROFILES: Readonly<Record<string, readonly [number, number, number, number]>> = {
  'banggai-cardinalfish': [982, 386, 44, 44],
  'blue-green-chromis': [1022, 380, 42, 41],
  'blue-tang': [996, 334, 33, 31],
  'copperband-butterflyfish': [904, 415, 35, 35],
  'desjardins-sailfin-tang': [967, 371, 36, 34],
  firefish: [1031, 424, 34, 33],
  'flagtail-grouper': [1047, 358, 33, 31],
  'flame-angelfish': [998, 366, 35, 34],
  'longnose-hawkfish': [936, 385, 34, 34],
  'lyretail-anthias': [1032, 382, 35, 34],
  'mandarin-dragonet': [1012, 362, 38, 36],
  'mccoskers-flasher-wrasse': [1037, 410, 34, 33],
  'ocellaris-clownfish': [1031, 352, 29, 27],
  'royal-gramma': [1044, 344, 34, 34],
  'six-line-wrasse': [1020, 378, 39, 38],
  'tailspot-blenny': [1060, 351, 37, 36],
  'yellow-tang': [947, 352, 34, 32],
  'yellow-watchman-goby': [1039, 343, 39, 38],
}

// Project the half vector of each LED bank onto the wet, curved surface.
// Integrate each reflection over the pixel footprint before it becomes a
// subpixel spot. Evaluate derivatives before the eye-only branch.
const reflectFixture = wgslFn<[Node, Node, Node, Node, Node, Node, Node]>(`
fn reefCornea(disc: vec2f, side: f32, model: mat4x4f, p: vec3f,
              camera: vec3f, pigment: vec3f, rough: f32) -> vec3f {
  let dx = dpdx(disc);
  let dy = dpdy(disc);
  let footprint = dx * dx + dy * dy;
  let r2 = dot(disc, disc);
  if (r2 >= 1.0 || rough >= 0.38) { return vec3f(0.0); }
  let eye = normalize((model * vec4f(side, 0.09, 0.18, 0.0)).xyz);
  let forward = normalize((model * vec4f(-0.18 * side, 0.0, 1.0, 0.0)).xyz);
  let up = side * normalize(cross(forward, eye));
  let view = normalize(camera - p);
  let facing = smoothstep(-0.08, 0.32, dot(eye, view));
  let mask = (1.0 - smoothstep(0.61, 1.0, r2)) * (1.0 - smoothstep(0.18, 0.38, rough));
  let widths = vec2f(0.092, 0.049);
  let variance = widths * widths + footprint * 0.167;
  let energy = (widths.x * widths.y) * inverseSqrt(variance.x * variance.y);
  var reflection = 0.0;
  var iris = 0.0;
  for (var i = -1; i <= 1; i++) {
    let source = vec3f(f32(i) * ${WEBGPU_FIXTURE.spacing}, ${WATER_SURFACE_Y}, ${WEBGPU_FIXTURE.z});
    // Refraction through the surface draws the apparent light toward the vertical.
    let ray = source - p;
    let lateral = ray.xz * inverseSqrt(max(dot(ray, ray), 0.0001)) * 0.75;
    let light = vec3f(lateral.x, sqrt(1.0 - dot(lateral, lateral)), lateral.y);
    let bisector = view + light;
    let halfRay = bisector * inverseSqrt(max(dot(bisector, bisector), 0.0001));
    let offset = disc - 0.86 * vec2f(dot(halfRay, forward), dot(halfRay, up));
    let facingBank = smoothstep(0.08, 0.54, dot(eye, halfRay));
    let specular = exp(-dot(offset, offset / variance)) * energy;
    let halo = exp(-dot(offset, offset) * 12.0);
    // The beam widens with depth. A fish moving between two banks
    // receives overlapping highlights without switching either one off.
    let spread = 1.14 + 0.28 * max(ray.y, 0.0);
    let reach = exp(-ray.x * ray.x / (spread * spread)) * light.y;
    reflection += (4.4 * specular + 0.11 * halo) * facingBank * reach;
    let across = vec2f(dot(light, forward), dot(light, up));
    iris += smoothstep(0.01, 0.50, -dot(disc, across)) * reach;
  }
  let surface = vec3f(0.80, 0.94, 1.0) * reflection;
  let lowerIris = smoothstep(0.12, 0.45, r2) * iris;
  let irisRing = smoothstep(0.24, 0.42, r2) * (1.0 - smoothstep(0.52, 0.78, r2));
  let transmitted = sqrt(max(pigment, vec3f(0.0))) * vec3f(0.54, 0.44, 0.36) * lowerIris
    + vec3f(0.20, 0.24, 0.26) * irisRing * (0.35 + 0.65 * clamp(iris, 0.0, 1.0));
  return (surface + transmitted) * mask * facing;
}`)

export function hasReefBodyAtlas(node: MeshStandardNodeMaterial, species?: string): species is string {
  return !!species && Object.hasOwn(REEF_EYE_PROFILES, species)
    && !node.defines?.FISH_FIN && !node.defines?.FISH_EYE
    && !!node.map && node.roughnessMap?.name === `${species}-orm`
}

export function reefCornealLight(node: MeshStandardNodeMaterial, species: string | undefined, pigment: Node<'vec3'>) {
  if (!hasReefBodyAtlas(node, species)) return
  const [x, y, rx, ry] = REEF_EYE_PROFILES[species]!
  const disc = uv().mul(vec2(1206, 804)).sub(vec2(x, y)).div(vec2(rx, -ry))
  return reflectFixture(disc, positionGeometry.x.sign(), modelWorldMatrix, positionWorld,
    cameraPosition, pigment, materialRoughness) as Node<'vec3'>
}
