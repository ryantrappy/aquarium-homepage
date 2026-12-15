import type { Node } from 'three/webgpu'
import {
  diffuseColor, dot, float, normalWorldGeometry, output, positionWorld,
  reference, smoothstep, texture3D, vec2, vec3, vec4, wgsl, wgslFn,
} from 'three/tsl'
import { CAUSTIC_SAMPLE_WARP } from './underwater-optics'
import type { SurfaceInputs } from './surface-inputs'
import { waveField } from './webgpu-water'

/** World-space scale multiplier converting per-material tile scale to organic caustic cells/m. */
export const WEBGPU_CAUSTIC_SAND_SCALE = 5.4
export const WEBGPU_CAUSTIC_REEF_SCALE = 3.2
/** Edge width in cell units for crisp refractive caustic filaments. */
export const WEBGPU_CAUSTIC_EDGE_WIDTH = 0.175
/** Subtle chromatic dispersion offset in caustic-field units along sun slant + wave slope (sand). */
export const WEBGPU_CAUSTIC_DISPERSION = 0.028

/**
 * Pure TypeScript mirror of the shadow irradiance gate used in WGSL.
 * Returns 0 inside cast shadows (only ambient/fill light present) and ramps
 * smoothly to 1 where direct overhead fixture light hits the surface.
 */
export function evaluateCausticShadowGate(litLuma: number, albedoLuma: number): number {
  if (!Number.isFinite(litLuma) || !Number.isFinite(albedoLuma)) return 0
  const ratio = litLuma / Math.max(albedoLuma, 0.03)
  const t = Math.min(1, Math.max(0, (ratio - 0.30) / (0.78 - 0.30)))
  return t * t * (3 - 2 * t)
}

/**
 * Pure TypeScript reference for one curl-warped organic cellular caustic layer.
 * Uses smooth wave-curl domain warping plus animated cell drift so filaments
 * curve organically without straight Euclidean Voronoi polygon edges.
 */
export function evaluateOrganicCausticLayer(x: number, y: number, timeSeconds: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(timeSeconds)) return 0
  const t = timeSeconds % 3600
  const wx =
    0.29 * Math.sin(y * 1.9 + x * 0.7 + t * 0.72) +
    0.16 * Math.cos(x * 2.6 - y * 1.4 - t * 0.96) +
    0.085 * Math.sin((x + y) * 3.7 + t * 1.25)
  const wy =
    0.29 * Math.cos(x * 1.8 - y * 0.8 + t * 0.64) +
    0.16 * Math.sin(y * 2.5 + x * 1.5 - t * 0.86) +
    0.085 * Math.cos((x - y) * 3.5 - t * 1.15)
  const px = x + wx
  const py = y + wy
  const cx = Math.floor(px)
  const cy = Math.floor(py)
  let f1 = Infinity
  let f2 = Infinity
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const nx = cx + dx
      const ny = cy + dy
      const hx = Math.sin(nx * 127.1 + ny * 311.7) * 43758.5453123
      const hy = Math.sin(nx * 269.5 + ny * 183.3) * 28001.8384
      const rx = hx - Math.floor(hx)
      const ry = hy - Math.floor(hy)
      const ox = 0.5 + 0.35 * Math.sin(t * 0.58 + rx * 6.2831853)
      const oy = 0.5 + 0.35 * Math.cos(t * 0.52 + ry * 6.2831853)
      const d = Math.hypot(px - (nx + ox), py - (ny + oy))
      if (d < f1) {
        f2 = f1
        f1 = d
      } else if (d < f2) {
        f2 = d
      }
    }
  }
  const edge = Math.max(0, Math.min(1, 1 - (f2 - f1) / WEBGPU_CAUSTIC_EDGE_WIDTH))
  return edge * edge
}

const causticHelpers = wgsl(`
fn causticHash2(p: vec2f) -> vec2f {
  let q = vec2f(dot(p, vec2f(127.1, 311.7)), dot(p, vec2f(269.5, 183.3)));
  return fract(sin(q) * vec2f(43758.5453, 28001.8384));
}

fn organicCausticLayer(uv: vec2f, t: f32) -> f32 {
  let wx = 0.29 * sin(uv.y * 1.9 + uv.x * 0.7 + t * 0.72)
         + 0.16 * cos(uv.x * 2.6 - uv.y * 1.4 - t * 0.96)
         + 0.085 * sin((uv.x + uv.y) * 3.7 + t * 1.25);
  let wy = 0.29 * cos(uv.x * 1.8 - uv.y * 0.8 + t * 0.64)
         + 0.16 * sin(uv.y * 2.5 + uv.x * 1.5 - t * 0.86)
         + 0.085 * cos((uv.x - uv.y) * 3.5 - t * 1.15);
  let p = uv + vec2f(wx, wy);
  let cell = floor(p);
  var f1 = 8.0;
  var f2 = 8.0;
  for (var dx = -1; dx <= 1; dx++) {
    for (var dy = -1; dy <= 1; dy++) {
      let n = cell + vec2f(f32(dx), f32(dy));
      let h = causticHash2(n);
      let o = vec2f(0.5) + 0.35 * vec2f(sin(t * 0.58 + h.x * 6.2831853), cos(t * 0.52 + h.y * 6.2831853));
      let d = distance(p, n + o);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  let edge = clamp(1.0 - (f2 - f1) / ${WEBGPU_CAUSTIC_EDGE_WIDTH.toFixed(3)}, 0.0, 1.0);
  return edge * edge;
}

fn combineCausticLayers(a: f32, b: f32) -> f32 {
  let skirt = 0.22 * a + 0.13 * b;
  let core = 0.60 * pow(a, 2.15) + 0.34 * pow(b, 2.35);
  let cusps = 1.30 * pow(max(a * b, 0.0), 0.85);
  return clamp(skirt + core + cusps, 0.0, 1.55);
}
`)

const evaluateCausticRgb = wgslFn<[Node, Node, Node, Node, Node, Node]>(`
fn reefCausticRgb(
  surf: vec2f,
  wave: vec4f,
  t: f32,
  scales: vec2f,
  dispersionDir: vec2f,
  isSand: f32
) -> vec4f {
  let warp = wave.yz * ${CAUSTIC_SAMPLE_WARP.toFixed(1)};
  let pA = (surf + warp) * scales.x + vec2f(t * 0.085, -t * 0.055);
  let qB = surf - warp * 0.82;
  let rotB = vec2f(qB.x * 0.82 - qB.y * 0.57, qB.x * 0.57 + qB.y * 0.82);
  let pB = rotB * scales.y + vec2f(-t * 0.072, t * 0.064) + vec2f(3.1, -1.7);

  let aG = organicCausticLayer(pA, t);
  let bG = organicCausticLayer(pB, -t * 0.82);
  let gVal = combineCausticLayers(aG, bG);

  if (isSand > 0.5) {
    // Subtle refractive dispersion on the sand floor: red bends slightly less than blue.
    let disp = dispersionDir * ${WEBGPU_CAUSTIC_DISPERSION.toFixed(4)};
    let aR = organicCausticLayer(pA + disp, t);
    let aB = organicCausticLayer(pA - disp, t);
    let rVal = combineCausticLayers(aR, bG);
    let bVal = combineCausticLayers(aB, bG);
    return vec4f(rVal, gVal, bVal, clamp(aG * 0.72 + bG * 0.28, 0.0, 1.0));
  }
  return vec4f(gVal, gVal, gVal, clamp(aG * 0.72 + bG * 0.28, 0.0, 1.0));
}
`, [causticHelpers])

const modulateCaustics = wgslFn<[Node, Node, Node, Node, Node, Node]>(`
fn applyCausticLight(
  lit: vec3f,
  albedo: vec3f,
  caustic: vec4f,
  params: vec4f,
  up: f32,
  skyOpen: f32
) -> vec3f {
  let luma = vec3f(0.2126, 0.7152, 0.0722);
  let litLuma = dot(lit, luma);
  let albedoLuma = max(dot(albedo, luma), 0.03);
  // Real-time VSM shadow gate: cast shadows drop litLuma/albedoLuma sharply below 0.30.
  let shadowGate = smoothstep(0.30, 0.78, litLuma / albedoLuma);
  let depthFade = params.x;
  let focusMod = params.y;
  let surfaceGain = params.z;
  let darkening = params.w;
  let mask = max(up, 0.0) * depthFade * shadowGate * skyOpen;

  // Gentle trough contrast between filaments, cleanly extinguished in cast shadows.
  let trough = 1.0 - darkening * (1.0 - caustic.w) * mask;
  let troughTint = mix(vec3f(1.0), vec3f(0.86, 0.94, 1.04), darkening * (1.0 - caustic.w) * mask);

  // Warm-ivory cusp highlights with subtle cyan-aqua shoulders matching 16,000K reef LEDs.
  let ridgeColor = mix(vec3f(0.82, 0.96, 1.06), vec3f(1.09, 1.05, 0.95), clamp(caustic.g, 0.0, 1.0));
  let gain = surfaceGain * focusMod * mask;
  let causticBoost = vec3f(1.0) + caustic.rgb * ridgeColor * gain;
  return lit * trough * troughTint * causticBoost;
}
`)

/**
 * Replaces the legacy Voronoi-tile WebGPU caustic patch with an organic,
 * shadow-masked, wave-coupled refracted caustic web evaluated on post-shadow
 * linear radiance inside `outputNode` (AQ-70.6.3).
 */
export function applyWebGPUCaustics(
  inputs: SurfaceInputs,
  fixtureLight: Node<'vec3'>,
  up: Node<'float'>,
): Node<'vec4'> {
  const u = inputs.caustics!
  const isSand = Boolean(inputs.sand)
  const t = reference('value', 'float', u.uCausticTime)
  const sun = u.uSunDir.value
  const dist = positionWorld.y.negate().add(u.uSurfaceY.value).max(0).div(Math.max(0.2, sun.y))
  const surf = positionWorld.xz.add(vec2(sun.x, sun.z).mul(dist))
  const wave = waveField(surf, t)

  const scaleMult = isSand ? WEBGPU_CAUSTIC_SAND_SCALE : WEBGPU_CAUSTIC_REEF_SCALE
  const scales = vec2(u.uCausticScaleA.value * scaleMult, u.uCausticScaleB.value * (scaleMult * 0.84))
  const dispDir = vec2(sun.x, sun.z).add(wave.yz.mul(1.8))
  const caustic = evaluateCausticRgb(surf, wave, t, scales, dispDir, float(isSand ? 1 : 0)) as Node<'vec4'>

  const depthFade = dist.mul(-0.042).add(1).clamp(0.42, 1)
  const focusMod = wave.w.mul(u.uFocusGain.value).add(0.82).clamp(0.45, 1.24)
  const darkening = isSand ? Math.min(u.uCausticDarkening.value, 0.22) : Math.min(u.uCausticDarkening.value, 0.14)
  const surfaceGain = u.uCausticMaxAdd.value * (isSand ? 2.55 : inputs.fish ? 0.38 : 0.85)

  let skyOpen: Node<'float'> = float(1)
  if (inputs.visibility) {
    const { grid, layout: { origin, scale } } = inputs.visibility
    const point = positionWorld.sub(vec3(origin.x, origin.y, origin.z)).div(scale)
    const probe = point.add(normalWorldGeometry.mul(0.018)).add(vec3(2.5, 0.125, 1)).div(vec3(5, 2.5, 2))
    const vis = texture3D(grid, probe)
    skyOpen = smoothstep(0.18, 0.68, vis.g.max(vis.b.mul(0.85)))
  }

  const lit = modulateCaustics(
    output.rgb,
    diffuseColor.rgb,
    caustic,
    vec4(depthFade, focusMod, float(surfaceGain), float(darkening)),
    up,
    skyOpen,
  ) as Node<'vec3'>

  return vec4(lit.mul(fixtureLight), output.a)
}
