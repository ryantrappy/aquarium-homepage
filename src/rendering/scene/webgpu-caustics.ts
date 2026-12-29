import { MathUtils, type Node } from 'three/webgpu'
import {
  diffuseColor, texture, float, normalWorldGeometry, output, positionWorld,
  reference, smoothstep, texture3D, vec2, vec3, vec4, wgsl, wgslFn,
} from 'three/tsl'
import { CAUSTIC_VORONOI_CELLS, evaluateCausticTextureValue } from './caustics'
import { CAUSTIC_SAMPLE_WARP } from './underwater-optics'
import type { SurfaceInputs } from './surface-inputs'
import { WEBGPU_PHOTOPERIOD_PRESETS, type WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { waveField } from './webgpu-water'
import { surfaceDisturbances } from './webgpu-water-disturbances'
import { shaftFootprintShader } from './webgpu-fixture'

/** World-space scale multiplier converting per-material tile scale to organic caustic cells/m. */
export const WEBGPU_CAUSTIC_SAND_SCALE = 6.5
export const WEBGPU_CAUSTIC_REEF_SCALE = 3.2
const WEBGPU_CAUSTIC_FISH_SCALE = 7.2
/** Subtle chromatic dispersion offset in caustic-field units along sun slant + wave slope (sand). */
export const WEBGPU_CAUSTIC_DISPERSION = 0.032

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
 * Uses smooth wave-curl domain warping and periodic texture sampling so filaments
 * curve organically without straight Euclidean Voronoi polygon edges.
 */
export function evaluateOrganicCausticLayer(x: number, y: number, timeSeconds: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(timeSeconds)) return 0
  const t = timeSeconds
  const wx =
    0.29 * Math.sin(y * 1.9 + x * 0.7 + t * 0.72) +
    0.16 * Math.cos(x * 2.6 - y * 1.4 - t * 0.96) +
    0.085 * Math.sin((x + y) * 3.7 + t * 1.25)
  const wy =
    0.29 * Math.cos(x * 1.8 - y * 0.8 + t * 0.64) +
    0.16 * Math.sin(y * 2.5 + x * 1.5 - t * 0.86) +
    0.085 * Math.cos((x - y) * 3.5 - t * 1.15)
  return evaluateCausticTextureValue((x + wx) / CAUSTIC_VORONOI_CELLS, (y + wy) / CAUSTIC_VORONOI_CELLS)
}

// Reuse the aquarium's precomputed cellular field. Warp before wrapping
// so the animated curves remain continuous across texture seams.
const warpedUV = wgslFn<[Node, Node]>(`
fn warpedCausticUV(uv: vec2f, t: f32) -> vec2f {
  let wx = 0.29 * sin(uv.y * 1.9 + uv.x * 0.7 + t * 0.72)
         + 0.16 * cos(uv.x * 2.6 - uv.y * 1.4 - t * 0.96)
         + 0.085 * sin((uv.x + uv.y) * 3.7 + t * 1.25);
  let wy = 0.29 * cos(uv.x * 1.8 - uv.y * 0.8 + t * 0.64)
         + 0.16 * sin(uv.y * 2.5 + uv.x * 1.5 - t * 0.86)
         + 0.085 * cos((uv.x - uv.y) * 3.5 - t * 1.15);
  return (uv + vec2f(wx, wy)) / ${CAUSTIC_VORONOI_CELLS.toFixed(1)};
}
`)

const causticHelpers = wgsl(`
fn combineCausticLayersSharedB(a: f32, b: f32, bTerm: f32) -> f32 {
  let skirt = 0.22 * a;
  let core = 0.60 * pow(a, 2.15);
  let cusps = 1.30 * pow(max(a * b, 0.0), 0.85);
  return clamp(skirt + core + bTerm + cusps, 0.0, 1.55);
}
`)

const evaluateCausticRgb = wgslFn<[Node, Node, Node, Node]>(`
fn reefCausticRgb(aR: f32, aG: f32, aB: f32, bG: f32) -> vec4f {
  let bTerm = 0.13 * bG + 0.34 * pow(bG, 2.35);
  let gVal = combineCausticLayersSharedB(aG, bG, bTerm);
  let rVal = combineCausticLayersSharedB(aR, bG, bTerm);
  let bVal = combineCausticLayersSharedB(aB, bG, bTerm);
  return vec4f(rVal, gVal, bVal, clamp(aG * 0.72 + bG * 0.28, 0.0, 1.0));
}
`, [causticHelpers])

const evaluateCausticMono = wgslFn<[Node, Node]>(`
fn reefCausticMono(aG: f32, bG: f32) -> vec4f {
  let bTerm = 0.13 * bG + 0.34 * pow(bG, 2.35);
  let gVal = combineCausticLayersSharedB(aG, bG, bTerm);
  return vec4f(gVal, gVal, gVal, clamp(aG * 0.72 + bG * 0.28, 0.0, 1.0));
}
`, [causticHelpers])

const modulateCaustics = wgslFn<[Node, Node, Node, Node, Node, Node, Node, Node]>(`
fn applyCausticLight(
  lit: vec3f,
  albedo: vec3f,
  caustic: vec4f,
  params: vec4f,
  up: f32,
  skyOpen: f32,
  shoulderTint: vec3f,
  peakTint: vec3f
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
  if (mask <= 0.0005) { return lit; }

  // Gentle trough contrast between filaments, cleanly extinguished in cast shadows.
  let trough = 1.0 - darkening * (1.0 - caustic.w) * mask;
  let troughTint = mix(vec3f(1.0), vec3f(0.86, 0.94, 1.04), darkening * (1.0 - caustic.w) * mask);

  // Photoperiod-reactive cusp highlights & shoulders (daylight = 16,000K reef LEDs).
  let ridgeColor = mix(shoulderTint, peakTint, clamp(caustic.g, 0.0, 1.0));
  let gain = surfaceGain * focusMod * mask;
  let causticBoost = vec3f(1.0) + caustic.rgb * ridgeColor * gain;
  return lit * trough * troughTint * causticBoost;
}
`)

const fishCausticFootprint = wgslFn<[Node]>(shaftFootprintShader)

const cloudCausticFactor = wgslFn<[Node, Node]>(`
fn weatherCloudCausticAtten(worldX: f32, cloudBand: vec4f) -> vec2f {
  let cd = (worldX - cloudBand.x) / max(cloudBand.y, 0.5);
  let mask = clamp(exp(-cd * cd * 1.15) * cloudBand.z, 0.0, 1.0);
  // x: caustic attenuation (soft diffused light under cloud), y: soft overhead radiance shadow
  return vec2f(mix(1.0, 0.24, mask), mix(1.0, 0.74, mask));
}
`)

const FISH_CAUSTIC_MAX_BOOST = 0.24
const FISH_CAUSTIC_MAX_TROUGH = 0.025
const FISH_CAUSTIC_BELLY = -0.10
const FISH_CAUSTIC_SHOULDER = 0.64
const FISH_CAUSTIC_NEAR = 0.25
const FISH_CAUSTIC_FAR = 7.0
const FISH_CAUSTIC_DEPTH_LOSS = 0.88
const FISH_CAUSTIC_RIDGE_START = 0.12

/** CPU mirror of flank projection for fixture and skin-response tests. */
export function evaluateFishCausticFactor(
  up: number,
  depth: number,
  illumination: number,
  photoperiodGain: number,
  ridge: number,
  core: number,
): number {
  const incidence = MathUtils.smoothstep(up, FISH_CAUSTIC_BELLY, FISH_CAUSTIC_SHOULDER)
  const transmission = 1 - FISH_CAUSTIC_DEPTH_LOSS * MathUtils.smoothstep(depth, FISH_CAUSTIC_NEAR, FISH_CAUSTIC_FAR)
  const strength = MathUtils.clamp(incidence * transmission * illumination * photoperiodGain, 0, 1)
  const highlight = MathUtils.smoothstep(ridge, FISH_CAUSTIC_RIDGE_START, 1)
  return 1 + strength * (FISH_CAUSTIC_MAX_BOOST * highlight - FISH_CAUSTIC_MAX_TROUGH * (1 - core))
}

const fishCausticFactor = wgslFn<[Node, Node, Node, Node, Node]>(`
fn fishCausticFactor(lit: vec3f, albedo: vec3f, field: vec4f, projectedMask: f32, daylightScale: f32) -> f32 {
  let luma = vec3f(0.2126, 0.7152, 0.0722);
  let shadow = smoothstep(0.30, 0.78, dot(lit, luma) / max(dot(albedo, luma), 0.03));
  let strength = clamp(projectedMask * shadow * daylightScale, 0.0, 1.0);
  let ridge = smoothstep(${FISH_CAUSTIC_RIDGE_START}, 1.0, field.g);
  return 1.0 + strength * (${FISH_CAUSTIC_MAX_BOOST} * ridge - ${FISH_CAUSTIC_MAX_TROUGH} * (1.0 - field.w));
}
`)

const DAYLIGHT_CAUSTIC_SHOULDER = WEBGPU_PHOTOPERIOD_PRESETS.daylight.causticShoulderTint
const DAYLIGHT_CAUSTIC_PEAK = WEBGPU_PHOTOPERIOD_PRESETS.daylight.causticPeakTint

/**
 * Replaces the legacy Voronoi-tile WebGPU caustic patch with an organic,
 * shadow-masked, wave-coupled refracted caustic web evaluated on post-shadow
 * linear radiance inside `outputNode` (AQ-70.6.3), plus optional post-fixture
 * linear-HDR coral biofluorescence emission under Sunset / Actinic Night (AQ-171).
 */
export function applyWebGPUCaustics(
  inputs: SurfaceInputs,
  fixtureLight: Node<'vec3'>,
  up: Node<'float'>,
  photoperiod?: WebGPUPhotoperiodUniforms,
  biofluorescence?: Node<'vec3'>,
  visibilitySample?: Node<'vec4'>,
  fishFlank = true,
): Node<'vec4'> {
  const u = inputs.caustics!
  const isSand = Boolean(inputs.sand)
  if (inputs.fish && !fishFlank) return vec4(output.rgb.mul(fixtureLight), output.a)
  // Swimmers and reef share the suspended environment clock. The sand
  // integrates a separate shimmer rate from the pump without shifting waves.
  const disturbances = inputs.waterDisturbances
  const t = reference('value', 'float', disturbances?.shimmerTime ?? u.uCausticTime)
  const waveTime = disturbances ? reference('value', 'float', disturbances.time) : t
  const sun = u.uSunDir.value
  const dist = positionWorld.y.negate().add(u.uSurfaceY.value).max(0).div(Math.max(0.2, sun.y))
  const surf = positionWorld.xz.add(vec2(sun.x, sun.z).mul(dist))
  const baseWave = waveField(surf, waveTime)
  const wave = disturbances ? baseWave.add(surfaceDisturbances(surf, waveTime, disturbances)).toVar() : baseWave

  const scaleMult = isSand ? WEBGPU_CAUSTIC_SAND_SCALE : inputs.fish ? WEBGPU_CAUSTIC_FISH_SCALE : WEBGPU_CAUSTIC_REEF_SCALE
  const warp = wave.yz.mul(CAUSTIC_SAMPLE_WARP)
  const pA = surf.add(warp).mul(u.uCausticScaleA.value * scaleMult).add(vec2(0.085, -0.055).mul(t))
  const q = surf.sub(warp.mul(0.82))
  const pB = vec2(q.x.mul(0.82).sub(q.y.mul(0.57)), q.x.mul(0.57).add(q.y.mul(0.82)))
    .mul(u.uCausticScaleB.value * scaleMult * 0.84).add(vec2(-0.072, 0.064).mul(t)).add(vec2(3.1, -1.7))
  const sample = (uv: Node<'vec2'>) => texture(u.uCausticMap.value, uv).r
  const uvA = warpedUV(pA, t) as Node<'vec2'>
  const green = sample(uvA)
  const accent = sample(warpedUV(pB, t.mul(-0.82)) as Node<'vec2'>)
  // Sand gets subtle chromatic dispersion; rock, coral, and fish evaluate a single shared caustic curve.
  const caustic = isSand
    ? (() => {
      const dispersion = vec2(sun.x, sun.z).add(wave.yz.mul(1.8))
        .mul(WEBGPU_CAUSTIC_DISPERSION / CAUSTIC_VORONOI_CELLS)
      return evaluateCausticRgb(sample(uvA.add(dispersion)), green, sample(uvA.sub(dispersion)), accent) as Node<'vec4'>
    })()
    : evaluateCausticMono(green, accent) as Node<'vec4'>

  const focusMod = wave.w.mul(u.uFocusGain.value).add(0.84).clamp(0.48, 1.30)
  const darkening = isSand ? Math.min(u.uCausticDarkening.value + 0.03, 0.25) : Math.min(u.uCausticDarkening.value, 0.14)
  const surfaceGain = u.uCausticMaxAdd.value * (isSand ? 2.95 : 0.85)

  let skyOpen: Node<'float'> = float(1)
  if (visibilitySample) {
    skyOpen = smoothstep(0.18, 0.68, visibilitySample.g.max(visibilitySample.b.mul(0.85)))
  } else if (inputs.visibility) {
    const { grid, layout: { origin, scale } } = inputs.visibility
    const point = positionWorld.sub(vec3(origin.x, origin.y, origin.z)).div(scale)
    const probe = point.add(normalWorldGeometry.mul(0.018)).add(vec3(2.5, 0.125, 1)).div(vec3(5, 2.5, 2))
    const vis = texture3D(grid, probe)
    skyOpen = smoothstep(0.18, 0.68, vis.g.max(vis.b.mul(0.85)))
  }

  const cloudSample = photoperiod
    ? (cloudCausticFactor(surf.x, photoperiod.weatherCloud) as Node<'vec2'>)
    : undefined
  const cloudAtten: Node<'float'> = cloudSample ? cloudSample.x : float(1)
  // Soft spatial cloud shadow on sky-facing surfaces (never affects overhangs or clear sky).
  const cloudSkyShadow: Node<'float'> = cloudSample
    ? float(1).add(cloudSample.y.sub(1).mul(smoothstep(-0.15, 0.72, up)))
    : float(1)

  if (inputs.fish) {
    const incidence = smoothstep(FISH_CAUSTIC_BELLY, FISH_CAUSTIC_SHOULDER, up)
    const waterTransmission = smoothstep(FISH_CAUSTIC_NEAR, FISH_CAUSTIC_FAR, dist).mul(-FISH_CAUSTIC_DEPTH_LOSS).add(1)
    const footprint = (fishCausticFootprint(positionWorld) as Node<'float'>).mul(0.62).add(0.38)
    const projectedMask = incidence.mul(waterTransmission).mul(footprint).mul(focusMod).mul(skyOpen).mul(cloudAtten)
    const factor = fishCausticFactor(
      output.rgb,
      diffuseColor.rgb,
      caustic,
      projectedMask,
      photoperiod?.fishCausticGainScale ?? float(1),
    ) as Node<'float'>
    // Relative irradiance preserves the color of dark margins and stripes.
    // The fixture already supplies the time-of-day spectrum.
    return vec4(output.rgb.mul(factor).mul(fixtureLight).mul(cloudSkyShadow), output.a)
  }

  const depthFade = dist.mul(-0.042).add(1).clamp(0.42, 1)
  const surfaceGainNode = photoperiod
    ? float(surfaceGain).mul(photoperiod.causticGainScale).mul(cloudAtten)
    : float(surfaceGain)

  const lit = modulateCaustics(
    output.rgb,
    diffuseColor.rgb,
    caustic,
    vec4(depthFade, focusMod, surfaceGainNode, float(darkening)),
    up,
    skyOpen,
    photoperiod ? photoperiod.causticShoulderTint : vec3(...DAYLIGHT_CAUSTIC_SHOULDER),
    photoperiod ? photoperiod.causticPeakTint : vec3(...DAYLIGHT_CAUSTIC_PEAK),
  ) as Node<'vec3'>

  const shaded = lit.mul(fixtureLight).mul(cloudSkyShadow)
  return vec4(biofluorescence ? shaded.add(biofluorescence) : shaded, output.a)
}
