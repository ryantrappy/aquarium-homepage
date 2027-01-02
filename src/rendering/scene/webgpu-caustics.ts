import { MathUtils, type Node } from 'three/webgpu'
import {
  cameraPosition, diffuseColor, texture, float, Fn, If, mix, normalWorldGeometry, output, positionWorld,
  reference, smoothstep, texture3D, vec2, vec3, vec4, wgsl, wgslFn,
} from 'three/tsl'
import { CAUSTIC_VORONOI_CELLS, evaluateCausticTextureValue, type CausticUniforms } from './caustics'
import { CAUSTIC_SAMPLE_WARP } from './underwater-optics'
import type { SurfaceInputs } from './surface-inputs'
import { WEBGPU_PHOTOPERIOD_PRESETS, type WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { waveField } from './webgpu-water'
import { surfaceDisturbances } from './webgpu-water-disturbances'
import { REAR_SAND, shaftFootprintShader, WEBGPU_FIXTURE } from './webgpu-fixture'

/** World-space scale multiplier converting per-material tile scale to organic caustic cells/m. */
export const WEBGPU_CAUSTIC_SAND_SCALE = 6.5
export const WEBGPU_CAUSTIC_REEF_SCALE = 3.2
const WEBGPU_CAUSTIC_FISH_SCALE = 7.2
// Cells per metre at the water surface. Every reef receiver samples the
// same two projected layers, regardless of the mesh's own texture density.
const REEF_CAUSTIC_FREQUENCY = [0.235 * WEBGPU_CAUSTIC_SAND_SCALE, 0.72 * WEBGPU_CAUSTIC_REEF_SCALE * 0.84] as const
/** Subtle chromatic dispersion offset in caustic-field units along sun slant + wave slope (sand). */
export const WEBGPU_CAUSTIC_DISPERSION = 0.055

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
  let skirt = 0.09 * a;
  let core = 0.56 * pow(a, 2.75);
  let filaments = 0.38 * smoothstep(0.26, 0.90, a) * (0.42 + 0.58 * b);
  let cusps = 1.92 * pow(max(a * b, 0.0), 1.15);
  return clamp(skirt + core + filaments + bTerm + cusps, 0.0, 1.85);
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

const modulateCaustics = wgslFn<[Node, Node, Node, Node, Node, Node, Node, Node, Node]>(`
fn applyCausticLight(
  lit: vec3f,
  albedo: vec3f,
  caustic: vec4f,
  params: vec4f,
  up: f32,
  skyOpen: f32,
  shoulderTint: vec3f,
  peakTint: vec3f,
  reef: vec2f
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
  let archGate = mix(skyOpen, pow(skyOpen, 2.05), reef.y);
  let receiverUp = mix(pow(max(up, 0.0), 0.80), max(up, 0.0), reef.y);
  let mask = receiverUp * depthFade * shadowGate * archGate;
  // The narrow white beams focus on the sand. Between ridges the broad
  // royal-blue LED channel and scattered light dominate shaded overhangs,
  // while sunlit open aragonite sand stays clean pale cream-white.
  let daylight = reef.x;
  let sand = reef.y;
  let crown = smoothstep(0.14, 0.87, up) * skyOpen;
  let tissue = mix(vec3f(0.46, 0.50, 0.78), vec3f(1.00, 0.96, 1.06), crown);
  let archShadowTint = mix(vec3f(0.19, 0.28, 0.58), vec3f(0.74, 0.79, 0.89), archGate);
  let scatter = mix(tissue, archShadowTint, sand);
  let ambient = mix(vec3f(1.0), scatter, daylight);
  // Light diffused by pale aragonite reaches the shadow of the rock arch,
  // attenuated deeper inside the shadowed tunnel so overhangs keep rich depth.
  let bounce = albedo * vec3f(0.055, 0.112, 0.235) * (sand * daylight * (1.0 - shadowGate * archGate) * (0.40 + 0.60 * skyOpen));
  if (mask <= 0.0005) { return lit * ambient + bounce; }

  // Crisp trough contrast between filaments, cleanly extinguished in cast shadows.
  let trough = 1.0 - darkening * (1.0 - caustic.w) * mask;
  let troughTint = mix(vec3f(1.0), vec3f(0.80, 0.91, 1.06), darkening * (1.0 - caustic.w) * mask);

  // Photoperiod-reactive cusp highlights & shoulders (daylight = 16,000K reef LEDs).
  let ridgeColor = mix(shoulderTint, peakTint, clamp(caustic.g, 0.0, 1.0));
  let gain = surfaceGain * focusMod * mask;
  let concentration = mix(1.78, 1.95, sand) * daylight;
  let causticBoost = ambient + caustic.rgb * ridgeColor * gain * (1.0 + concentration);
  let boosted = lit * trough * troughTint * causticBoost + bounce;
  // Soft physical highlight shoulder on rock/coral crests prevents pure-white circular
  // HDR bloom orbs on bright branching tips while keeping sand caustics blazing crisp (AQ-240).
  let softRoll = boosted / (vec3f(1.0) + max(boosted - vec3f(0.90), vec3f(0.0)) * 0.78);
  return mix(softRoll, boosted, sand);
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
const FISH_CAUSTIC_BELLY = -0.22
const FISH_CAUSTIC_SHOULDER = 0.34
const FISH_CAUSTIC_NEAR = 0.25
const FISH_CAUSTIC_FAR = 7.0
const FISH_CAUSTIC_DEPTH_LOSS = 0.88
const FISH_CAUSTIC_RIDGE_START = 0.08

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
  let shimmer = pow(ridge, 1.25) * 0.48;
  return 1.0 + strength * ((${FISH_CAUSTIC_MAX_BOOST} * ridge + shimmer) - ${FISH_CAUSTIC_MAX_TROUGH} * 1.45 * (1.0 - field.w));
}
`)

const DAYLIGHT_CAUSTIC_SHOULDER = WEBGPU_PHOTOPERIOD_PRESETS.daylight.causticShoulderTint
const DAYLIGHT_CAUSTIC_PEAK = WEBGPU_PHOTOPERIOD_PRESETS.daylight.causticPeakTint

function primaryUV(surf: Node<'vec2'>, warp: Node<'vec2'>, frequency: Node<'float'>, t: Node<'float'>) {
  const point = surf.add(warp).mul(frequency).add(vec2(0.085, -0.055).mul(t))
  return warpedUV(point, t) as Node<'vec2'>
}

// The wide tank exposes the two corners beyond the outer LED panels.
function rearSpill() {
  const edge = WEBGPU_FIXTURE.spacing
  return smoothstep(edge, edge * 2.15, positionWorld.x.abs()).mul(-.46).add(1)
}

/** A glancing reflection of the principal sand caustic on the lower back glass. */
export function reflectedSandLight(u: CausticUniforms, photoperiod: WebGPUPhotoperiodUniforms) {
  const t = reference('value', 'float', u.uReefShimmerTime ?? u.uCausticTime)
  const waveTime = reference('value', 'float', u.uReefWaveTime ?? u.uCausticTime)
  const sun = u.uSunDir.value
  const dist = (u.uSurfaceY.value - REAR_SAND.y) / Math.max(.2, sun.y)
  // Reference the same softness at both 256 and 512 texels. Use an
  // explicit mip in the conditional so derivatives are never undefined.
  const level = Math.max(0, Math.log2(u.uCausticMap.value.width / 64))
  return Fn(() => {
    const gain = float(0).toVar()
    const rise = positionWorld.y.sub(REAR_SAND.y)
    const view = cameraPosition.sub(positionWorld)
    If(rise.lessThan(.38).and(view.y.greaterThan(.15)).and(photoperiod.reefDaylight.greaterThan(0)), () => {
      // Trace the reflected ray to the rear lip of the sand. Its rippled
      // profile matters here because the camera sees it at a shallow angle.
      let ripple: Node<'float'> = float(0)
      for (const { frequency, phase, amplitude } of REAR_SAND.ripples) {
        ripple = ripple.add(positionWorld.x.mul(frequency).add(phase).sin().mul(amplitude))
      }
      const height = rise.sub(ripple).max(0)
      const hit = positionWorld.xz.add(vec2(view.x.negate(), view.z).mul(height.div(view.y)))
      const surf = hit.add(vec2(sun.x, sun.z).mul(dist))
      const warp = waveField(surf, waveTime).yz.mul(CAUSTIC_SAMPLE_WARP)
      const uv = primaryUV(surf, warp, float(REEF_CAUSTIC_FREQUENCY[0]), t)
      const spill = rearSpill()
      const mip = height.mul(5).add(level).add(spill.oneMinus())
      const ridge = texture(u.uCausticMap.value, uv).level(mip).g
      const reach = smoothstep(.15, .8, view.y).mul(smoothstep(-3.4, -2, hit.y).oneMinus())
      gain.assign(smoothstep(0, .29, height).oneMinus().mul(ridge).mul(spill).mul(reach))
    })
    return vec3(.06, .09, .106).mul(gain).mul(photoperiod.reefDaylight).mul(photoperiod.fixtureCrown)
  })()
}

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
  // Transport the same wave and pump phases through the reef. Pellet
  // impulses remain local to the bed. Freshwater keeps its own projection.
  const disturbances = inputs.waterDisturbances
  const bw = photoperiod?.blackwaterMix ?? float(0)
  const clock = (reef: { value: number } | undefined, local: { value: number } | undefined) => {
    const time = reference('value', 'float', local ?? u.uCausticTime)
    return reef && !local ? mix(reference('value', 'float', reef), time, bw) : time
  }
  const t = clock(u.uReefShimmerTime, disturbances?.shimmerTime)
  const waveTime = clock(u.uReefWaveTime, disturbances?.time)
  const sun = u.uSunDir.value
  const dist = positionWorld.y.negate().add(u.uSurfaceY.value).max(0).div(Math.max(0.2, sun.y))
  const surf = positionWorld.xz.add(vec2(sun.x, sun.z).mul(dist))
  const baseWave = waveField(surf, waveTime)
  const wave = disturbances ? baseWave.add(surfaceDisturbances(surf, waveTime, disturbances)).toVar() : baseWave

  const scaleMult = isSand ? WEBGPU_CAUSTIC_SAND_SCALE : inputs.fish ? WEBGPU_CAUSTIC_FISH_SCALE : WEBGPU_CAUSTIC_REEF_SCALE
  const frequency = mix(vec2(...REEF_CAUSTIC_FREQUENCY),
    vec2(u.uCausticScaleA.value * scaleMult, u.uCausticScaleB.value * scaleMult * .84), bw)
  const warp = wave.yz.mul(CAUSTIC_SAMPLE_WARP)
  const q = surf.sub(warp.mul(0.82))
  const pB = vec2(q.x.mul(0.82).sub(q.y.mul(0.57)), q.x.mul(0.57).add(q.y.mul(0.82)))
    .mul(frequency.y).add(vec2(-0.072, 0.064).mul(t)).add(vec2(3.1, -1.7))
  const sample = (uv: Node<'vec2'>, mipBias?: Node<'float'>) => {
    const texel = mipBias ? texture(u.uCausticMap.value, uv).level(mipBias) : texture(u.uCausticMap.value, uv)
    return mix(texel.g, texel.r, bw)
  }
  const uvA = primaryUV(surf, warp, frequency.x, t)
  // Keep crisp multi-scale caustic cusps across sunlit sand while gently softening only deep rear water.
  const sandMip = isSand ? dist.sub(2.4).mul(0.18).clamp(0.02, 0.52) : undefined
  const green = sample(uvA, sandMip)
  const accent = sample(warpedUV(pB, t.mul(-0.82)) as Node<'vec2'>, isSand ? sandMip?.add(0.16) : undefined)
  // Sand gets subtle depth-scaled optical chromatic dispersion; rock, coral, and fish share two lookups.
  const caustic = isSand
    ? (() => {
      const dispScale = dist.div(4.6).clamp(0.65, 1.45)
      const dispersion = vec2(sun.x, sun.z).add(wave.yz.mul(2.15))
        .mul(dispScale)
        .mul(WEBGPU_CAUSTIC_DISPERSION / CAUSTIC_VORONOI_CELLS)
      return evaluateCausticRgb(sample(uvA.add(dispersion), sandMip), green, sample(uvA.sub(dispersion), sandMip), accent) as Node<'vec4'>
    })()
    : evaluateCausticMono(green, accent) as Node<'vec4'>

  const focusMod = wave.w.mul(u.uFocusGain.value).add(0.84).clamp(0.42, 1.38)
  const darkening = isSand ? Math.min(u.uCausticDarkening.value + 0.04, 0.28) : Math.min(u.uCausticDarkening.value, 0.18)
  const surfaceGain = u.uCausticMaxAdd.value * (isSand ? 2.18 : 2.02)

  let skyOpen: Node<'float'> = float(1)
  if (visibilitySample) {
    skyOpen = isSand
      ? smoothstep(0.14, 0.88, visibilitySample.b.mul(0.76).add(visibilitySample.g.mul(0.24)))
      : smoothstep(0.18, 0.72, visibilitySample.b.mul(0.65).add(visibilitySample.g.mul(0.35)))
  } else if (inputs.visibility) {
    const { grid, layout: { origin, scale } } = inputs.visibility
    const point = positionWorld.sub(vec3(origin.x, origin.y, origin.z)).div(scale)
    const probe = point.add(normalWorldGeometry.mul(0.018)).add(vec3(2.5, 0.125, 1)).div(vec3(5, 2.5, 2))
    const vis = texture3D(grid, probe)
    skyOpen = isSand
      ? smoothstep(0.14, 0.88, vis.b.mul(0.76).add(vis.g.mul(0.24)))
      : smoothstep(0.18, 0.72, vis.b.mul(0.65).add(vis.g.mul(0.35)))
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
    vec2(photoperiod?.reefDaylight ?? float(1), float(isSand ? 1 : 0)),
  ) as Node<'vec3'>

  let shaded = lit.mul(fixtureLight).mul(cloudSkyShadow)
  if (isSand && photoperiod) {
    // The last strip of sand sees the illuminated back pane even when
    // it falls outside the direct pool. Keep this return out of the
    // direct-light shadow gate, or every ripple becomes a white ridge.
    const nearGlass = smoothstep(REAR_SAND.z, -1.95, positionWorld.z).oneMinus().mul(rearSpill())
    const scatter = mix(vec3(.019, .077, .161), vec3(.076, .131, .214),
      smoothstep(REAR_SAND.z, REAR_SAND.z + .9, positionWorld.z))
    const returnLight = scatter.mul(photoperiod.fixtureCrown).mul(nearGlass).mul(photoperiod.reefDaylight)
    const pigment = diffuseColor.rgb.mul(1.65).add(.72)
    shaded = shaded.add(returnLight.mul(pigment).mul(cloudSkyShadow))
  }
  return vec4(biofluorescence ? shaded.add(biofluorescence) : shaded, output.a)
}
