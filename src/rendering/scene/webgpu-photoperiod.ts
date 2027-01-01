import { Color, Vector3, Vector4 } from 'three/webgpu'
import { uniform } from 'three/tsl'
import type { HabitatPreset } from '../../lib/habitat-preset'
import {
  normalizePhotoperiodWeights,
  type PhotoperiodWeights,
} from '../../lib/lighting-settings'
import { evaluateRioNegroPhotoperiod } from './rio-negro-optics'
import {
  CLEAR_WEATHER_CLOUD_MODULATION,
  type WeatherCloudModulation,
} from './weather-clouds'
import { WEBGPU_FIXTURE } from './webgpu-fixture'

export type Vec3Tuple = readonly [number, number, number]

export type WebGPUPhotoperiodPreset = Readonly<{
  // Overhead fixture shader (reefFixture)
  fixtureShade: Vec3Tuple
  fixtureCrown: Vec3Tuple
  fixtureFishShade: Vec3Tuple
  fixtureFishCrown: Vec3Tuple
  // Rear water gradient (rearWater)
  rearBottom: Vec3Tuple
  rearMid: Vec3Tuple
  rearUpper: Vec3Tuple
  rearCrown: Vec3Tuple
  rearArch: Vec3Tuple
  rearEmissiveGain: number
  // Depth haze & volumetric light shafts
  hazeBottom: Vec3Tuple
  hazeTop: Vec3Tuple
  shaftTintScale: Vec3Tuple
  // Water surface underside & LED reflection
  ledTint: Vec3Tuple
  surfaceBaseTint: Vec3Tuple
  surfaceSkyTint: Vec3Tuple
  surfaceLampTint: Vec3Tuple
  // Post-shadow refracted caustics
  causticShoulderTint: Vec3Tuple
  causticPeakTint: Vec3Tuple
  causticGainScale: number
  // Secondary surface harmony
  rockBounceScale: Vec3Tuple
  sandEdgeTint: Vec3Tuple
  particleTint: Vec3Tuple
  // Post-fixture linear-HDR coral biofluorescence excitation (0 in daylight!)
  fluorescenceGain: number
  // Scene-level Three.js lights, background, fog & exposure
  exposure: number
  backgroundHex: string
  fogHex: string
  hemiSkyHex: string
  hemiGroundHex: string
  hemiIntensity: number
  keyColorHex: string
  keyIntensityScale: number
  keyPositionOffset: Vec3Tuple
  fillColorHex: string
  fillIntensityScale: number
  rimColorHex: string
  rimIntensity: number
}>

/**
 * Photoperiod spectrum presets for native WebGPU reef LED simulation (AQ-171).
 *
 * CRITICAL INVARIANT: `daylight` reproduces the exact origin/main WebGPU reef tank
 * appearance mathematically (all scale multipliers = 1, fluorescenceGain = 0,
 * rearEmissiveGain = 0, keyPositionOffset = [0, 0, 0], and every literal color/intensity
 * identical to `WEBGPU_FIXTURE` and `aquarium.ts`).
 */
export const WEBGPU_PHOTOPERIOD_PRESETS: Readonly<{
  daylight: WebGPUPhotoperiodPreset
  sunset: WebGPUPhotoperiodPreset
  actinic: WebGPUPhotoperiodPreset
}> = Object.freeze({
  daylight: Object.freeze<WebGPUPhotoperiodPreset>({
    fixtureShade: [0.32, 0.41, 0.60],
    fixtureCrown: [0.99, 1.10, 1.28],
    fixtureFishShade: [0.63, 0.69, 0.83],
    fixtureFishCrown: [0.99, 1.10, 1.28],
    rearBottom: [0.0085, 0.028, 0.062],
    rearMid: [0.010, 0.048, 0.096],
    rearUpper: [0.013, 0.075, 0.122],
    rearCrown: [0.014, 0.095, 0.145],
    rearArch: [0.010, 0.044, 0.088],
    rearEmissiveGain: 0.0,
    hazeBottom: [0.004, 0.016, 0.052],
    hazeTop: [0.012, 0.048, 0.12],
    shaftTintScale: [1.0, 1.0, 1.0],
    ledTint: [1.0, 1.0, 1.0],
    surfaceBaseTint: [0.003, 0.024, 0.072],
    surfaceSkyTint: [0.07, 0.34, 0.63],
    surfaceLampTint: [1.0, 1.0, 1.0],
    causticShoulderTint: [0.82, 0.96, 1.06],
    causticPeakTint: [1.09, 1.05, 0.95],
    causticGainScale: 1.0,
    rockBounceScale: [1.0, 1.0, 1.0],
    sandEdgeTint: [1.0, 1.0, 1.0],
    particleTint: [1.0, 1.0, 1.0],
    fluorescenceGain: 0.0,
    exposure: WEBGPU_FIXTURE.exposure,
    backgroundHex: WEBGPU_FIXTURE.background,
    fogHex: '#052548',
    hemiSkyHex: '#38aef0',
    hemiGroundHex: '#0d1e3b',
    hemiIntensity: WEBGPU_FIXTURE.hemisphere,
    keyColorHex: WEBGPU_FIXTURE.keyColor,
    keyIntensityScale: 1.0,
    keyPositionOffset: [0, 0, 0],
    fillColorHex: '#1a58e8',
    fillIntensityScale: 1.0,
    rimColorHex: '#24a8ee',
    rimIntensity: WEBGPU_FIXTURE.rim,
  }),
  sunset: Object.freeze<WebGPUPhotoperiodPreset>({
    // Warm golden-champagne overhead LED ramp (~5,800 K) paired with deep twilight-sapphire water and cool indigo shadows.
    fixtureShade: [0.16, 0.28, 0.62],
    fixtureCrown: [1.18, 0.94, 0.72],
    fixtureFishShade: [0.42, 0.48, 0.76],
    fixtureFishCrown: [1.18, 0.94, 0.74],
    rearBottom: [0.008, 0.020, 0.072],
    rearMid: [0.012, 0.036, 0.118],
    rearUpper: [0.024, 0.056, 0.152],
    rearCrown: [0.044, 0.078, 0.175],
    rearArch: [0.014, 0.034, 0.105],
    rearEmissiveGain: 0.06,
    hazeBottom: [0.004, 0.012, 0.052],
    hazeTop: [0.014, 0.028, 0.092],
    shaftTintScale: [2.8, 0.96, 0.86],
    ledTint: [1.38, 0.92, 0.62],
    surfaceBaseTint: [0.004, 0.016, 0.062],
    surfaceSkyTint: [0.12, 0.24, 0.48],
    surfaceLampTint: [1.36, 0.86, 0.54],
    causticShoulderTint: [0.76, 0.84, 1.08],
    causticPeakTint: [1.36, 0.98, 0.68],
    causticGainScale: 1.08,
    rockBounceScale: [1.06, 0.92, 0.86],
    sandEdgeTint: [1.04, 0.94, 0.86],
    particleTint: [1.18, 0.92, 0.74],
    fluorescenceGain: 0.36,
    exposure: 0.94,
    backgroundHex: '#040d24',
    fogHex: '#081b40',
    hemiSkyHex: '#7bb4f0',
    hemiGroundHex: '#0c1c42',
    hemiIntensity: 0.20,
    keyColorHex: '#ffd2a0',
    keyIntensityScale: 0.88,
    keyPositionOffset: [1.55, -0.95, 0.60],
    fillColorHex: '#1c52e8',
    fillIntensityScale: 1.28,
    rimColorHex: '#e8a4bc',
    rimIntensity: 0.26,
  }),
  actinic: Object.freeze<WebGPUPhotoperiodPreset>({
    // Deep 450 nm royal-blue actinic night: dark indigo live-rock shadows, crisp royal-blue canopy pools,
    // moonlight-readable fish, and full linear-HDR GFP/RFP coral biofluorescence.
    fixtureShade: [0.016, 0.036, 0.165],
    fixtureCrown: [0.072, 0.165, 0.78],
    fixtureFishShade: [0.16, 0.24, 0.48],
    fixtureFishCrown: [0.44, 0.56, 0.96],
    rearBottom: [0.003, 0.010, 0.052],
    rearMid: [0.004, 0.018, 0.092],
    rearUpper: [0.006, 0.032, 0.175],
    rearCrown: [0.012, 0.056, 0.255],
    rearArch: [0.004, 0.018, 0.096],
    rearEmissiveGain: 0.12,
    hazeBottom: [0.0015, 0.006, 0.034],
    hazeTop: [0.005, 0.020, 0.096],
    shaftTintScale: [0.38, 0.34, 1.05],
    ledTint: [0.18, 0.36, 1.48],
    surfaceBaseTint: [0.002, 0.010, 0.052],
    surfaceSkyTint: [0.034, 0.125, 0.46],
    surfaceLampTint: [0.36, 0.76, 1.78],
    causticShoulderTint: [0.22, 0.56, 1.48],
    causticPeakTint: [0.56, 0.96, 1.92],
    causticGainScale: 0.85,
    rockBounceScale: [0.22, 0.34, 0.88],
    sandEdgeTint: [0.24, 0.34, 0.74],
    particleTint: [0.26, 0.44, 1.12],
    fluorescenceGain: 1.0,
    exposure: 0.96,
    backgroundHex: '#010514',
    fogHex: '#030c2b',
    hemiSkyHex: '#1648e8',
    hemiGroundHex: '#050c2a',
    hemiIntensity: 0.13,
    keyColorHex: '#1e56ff',
    keyIntensityScale: 0.50,
    keyPositionOffset: [0, 0, 0],
    fillColorHex: '#163ef0',
    fillIntensityScale: 1.45,
    rimColorHex: '#2a68ff',
    rimIntensity: 0.26,
  }),
})

function hexToLinearRgb(hex: string): Vec3Tuple {
  const c = new Color(hex)
  return [c.r, c.g, c.b]
}

const PRESET_LINEAR_COLORS = Object.freeze({
  daylight: Object.freeze({
    background: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.backgroundHex),
    fog: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.fogHex),
    hemiSky: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.hemiSkyHex),
    hemiGround: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.hemiGroundHex),
    keyColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.keyColorHex),
    fillColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.fillColorHex),
    rimColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.daylight.rimColorHex),
  }),
  sunset: Object.freeze({
    background: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.backgroundHex),
    fog: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.fogHex),
    hemiSky: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.hemiSkyHex),
    hemiGround: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.hemiGroundHex),
    keyColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.keyColorHex),
    fillColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.fillColorHex),
    rimColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.sunset.rimColorHex),
  }),
  actinic: Object.freeze({
    background: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.backgroundHex),
    fog: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.fogHex),
    hemiSky: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.hemiSkyHex),
    hemiGround: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.hemiGroundHex),
    keyColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.keyColorHex),
    fillColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.fillColorHex),
    rimColor: hexToLinearRgb(WEBGPU_PHOTOPERIOD_PRESETS.actinic.rimColorHex),
  }),
})

function blendNumber(d: number, s: number, a: number, w: PhotoperiodWeights): number {
  return d * w.daylight + s * w.sunset + a * w.actinic
}

function blendVec3(d: Vec3Tuple, s: Vec3Tuple, a: Vec3Tuple, w: PhotoperiodWeights): Vec3Tuple {
  return [
    d[0] * w.daylight + s[0] * w.sunset + a[0] * w.actinic,
    d[1] * w.daylight + s[1] * w.sunset + a[1] * w.actinic,
    d[2] * w.daylight + s[2] * w.sunset + a[2] * w.actinic,
  ]
}

export type EvaluatedWebGPUPhotoperiod = Readonly<{
  fixtureShade: Vec3Tuple
  fixtureCrown: Vec3Tuple
  fixtureFishShade: Vec3Tuple
  fixtureFishCrown: Vec3Tuple
  rearBottom: Vec3Tuple
  rearMid: Vec3Tuple
  rearUpper: Vec3Tuple
  rearCrown: Vec3Tuple
  rearArch: Vec3Tuple
  rearEmissiveGain: number
  hazeBottom: Vec3Tuple
  hazeTop: Vec3Tuple
  shaftTintScale: Vec3Tuple
  ledTint: Vec3Tuple
  surfaceBaseTint: Vec3Tuple
  surfaceSkyTint: Vec3Tuple
  surfaceLampTint: Vec3Tuple
  causticShoulderTint: Vec3Tuple
  causticPeakTint: Vec3Tuple
  causticGainScale: number
  rockBounceScale: Vec3Tuple
  sandEdgeTint: Vec3Tuple
  particleTint: Vec3Tuple
  fluorescenceGain: number
  exposure: number
  backgroundLinear: Vec3Tuple
  fogLinear: Vec3Tuple
  hemiSkyLinear: Vec3Tuple
  hemiGroundLinear: Vec3Tuple
  hemiIntensity: number
  keyColorLinear: Vec3Tuple
  keyIntensityScale: number
  keyPositionOffset: Vec3Tuple
  fillColorLinear: Vec3Tuple
  fillIntensityScale: number
  rimColorLinear: Vec3Tuple
  rimIntensity: number
}>

function scaleVec3(v: Vec3Tuple, factor: number): Vec3Tuple {
  return factor === 1 ? v : [v[0] * factor, v[1] * factor, v[2] * factor]
}

/**
 * Pure TypeScript evaluator for all WebGPU photoperiod parameters from normalized
 * `{ daylight, sunset, actinic }` blend weights and optional daytime Auto Weather Mode
 * passing-cloud modulation (AQ-200).
 */
export function evaluateWebGPUPhotoperiod(
  weights: PhotoperiodWeights,
  weather?: WeatherCloudModulation,
): EvaluatedWebGPUPhotoperiod {
  const w = normalizePhotoperiodWeights(weights)
  const d = WEBGPU_PHOTOPERIOD_PRESETS.daylight
  const s = WEBGPU_PHOTOPERIOD_PRESETS.sunset
  const a = WEBGPU_PHOTOPERIOD_PRESETS.actinic
  const dc = PRESET_LINEAR_COLORS.daylight
  const sc = PRESET_LINEAR_COLORS.sunset
  const ac = PRESET_LINEAR_COLORS.actinic
  const cloud = weather && (weather.cloudCover > 0 || weather.spatialDepth > 0)
    ? weather
    : CLEAR_WEATHER_CLOUD_MODULATION

  return {
    fixtureShade: blendVec3(d.fixtureShade, s.fixtureShade, a.fixtureShade, w),
    fixtureCrown: scaleVec3(blendVec3(d.fixtureCrown, s.fixtureCrown, a.fixtureCrown, w), cloud.crownScale),
    fixtureFishShade: blendVec3(d.fixtureFishShade, s.fixtureFishShade, a.fixtureFishShade, w),
    fixtureFishCrown: scaleVec3(blendVec3(d.fixtureFishCrown, s.fixtureFishCrown, a.fixtureFishCrown, w), cloud.crownScale),
    rearBottom: blendVec3(d.rearBottom, s.rearBottom, a.rearBottom, w),
    rearMid: blendVec3(d.rearMid, s.rearMid, a.rearMid, w),
    rearUpper: blendVec3(d.rearUpper, s.rearUpper, a.rearUpper, w),
    rearCrown: blendVec3(d.rearCrown, s.rearCrown, a.rearCrown, w),
    rearArch: blendVec3(d.rearArch, s.rearArch, a.rearArch, w),
    rearEmissiveGain: blendNumber(d.rearEmissiveGain, s.rearEmissiveGain, a.rearEmissiveGain, w),
    hazeBottom: blendVec3(d.hazeBottom, s.hazeBottom, a.hazeBottom, w),
    hazeTop: blendVec3(d.hazeTop, s.hazeTop, a.hazeTop, w),
    shaftTintScale: scaleVec3(blendVec3(d.shaftTintScale, s.shaftTintScale, a.shaftTintScale, w), cloud.shaftScale),
    ledTint: scaleVec3(blendVec3(d.ledTint, s.ledTint, a.ledTint, w), cloud.ledScale),
    surfaceBaseTint: blendVec3(d.surfaceBaseTint, s.surfaceBaseTint, a.surfaceBaseTint, w),
    surfaceSkyTint: blendVec3(d.surfaceSkyTint, s.surfaceSkyTint, a.surfaceSkyTint, w),
    surfaceLampTint: scaleVec3(blendVec3(d.surfaceLampTint, s.surfaceLampTint, a.surfaceLampTint, w), cloud.ledScale),
    causticShoulderTint: blendVec3(d.causticShoulderTint, s.causticShoulderTint, a.causticShoulderTint, w),
    causticPeakTint: blendVec3(d.causticPeakTint, s.causticPeakTint, a.causticPeakTint, w),
    causticGainScale: blendNumber(d.causticGainScale, s.causticGainScale, a.causticGainScale, w) * cloud.causticScale,
    rockBounceScale: blendVec3(d.rockBounceScale, s.rockBounceScale, a.rockBounceScale, w),
    sandEdgeTint: blendVec3(d.sandEdgeTint, s.sandEdgeTint, a.sandEdgeTint, w),
    particleTint: blendVec3(d.particleTint, s.particleTint, a.particleTint, w),
    fluorescenceGain: blendNumber(d.fluorescenceGain, s.fluorescenceGain, a.fluorescenceGain, w),
    exposure: blendNumber(d.exposure, s.exposure, a.exposure, w),
    backgroundLinear: blendVec3(dc.background, sc.background, ac.background, w),
    fogLinear: blendVec3(dc.fog, sc.fog, ac.fog, w),
    hemiSkyLinear: blendVec3(dc.hemiSky, sc.hemiSky, ac.hemiSky, w),
    hemiGroundLinear: blendVec3(dc.hemiGround, sc.hemiGround, ac.hemiGround, w),
    hemiIntensity: blendNumber(d.hemiIntensity, s.hemiIntensity, a.hemiIntensity, w),
    keyColorLinear: blendVec3(dc.keyColor, sc.keyColor, ac.keyColor, w),
    keyIntensityScale: blendNumber(d.keyIntensityScale, s.keyIntensityScale, a.keyIntensityScale, w) * cloud.keyScale,
    keyPositionOffset: blendVec3(d.keyPositionOffset, s.keyPositionOffset, a.keyPositionOffset, w),
    fillColorLinear: blendVec3(dc.fillColor, sc.fillColor, ac.fillColor, w),
    fillIntensityScale: blendNumber(d.fillIntensityScale, s.fillIntensityScale, a.fillIntensityScale, w),
    rimColorLinear: blendVec3(dc.rimColor, sc.rimColor, ac.rimColor, w),
    rimIntensity: blendNumber(d.rimIntensity, s.rimIntensity, a.rimIntensity, w),
  }
}

function vec3Uniform(initial: Vec3Tuple) {
  return uniform(new Vector3(initial[0], initial[1], initial[2]))
}

/**
 * Per-renderer reactive TSL uniform bag driving all WebGPU photoperiod shaders in real time
 * with zero shader recompilation or pipeline rebuild when switching lighting modes.
 */
export function createWebGPUPhotoperiodUniforms(
  initialWeights: PhotoperiodWeights = { daylight: 1, sunset: 0, actinic: 0 },
) {
  const init = evaluateWebGPUPhotoperiod(initialWeights)
  const reefDaylight = uniform(normalizePhotoperiodWeights(initialWeights).daylight)
  const fixtureShade = vec3Uniform(init.fixtureShade)
  const fixtureCrown = vec3Uniform(init.fixtureCrown)
  const fixtureFishShade = vec3Uniform(init.fixtureFishShade)
  const fixtureFishCrown = vec3Uniform(init.fixtureFishCrown)
  const rearBottom = vec3Uniform(init.rearBottom)
  const rearMid = vec3Uniform(init.rearMid)
  const rearUpper = vec3Uniform(init.rearUpper)
  const rearCrown = vec3Uniform(init.rearCrown)
  const rearArch = vec3Uniform(init.rearArch)
  const rearEmissiveGain = uniform(init.rearEmissiveGain)
  const hazeBottom = vec3Uniform(init.hazeBottom)
  const hazeTop = vec3Uniform(init.hazeTop)
  const shaftTintScale = vec3Uniform(init.shaftTintScale)
  const ledTint = vec3Uniform(init.ledTint)
  const surfaceBaseTint = vec3Uniform(init.surfaceBaseTint)
  const surfaceSkyTint = vec3Uniform(init.surfaceSkyTint)
  const surfaceLampTint = vec3Uniform(init.surfaceLampTint)
  const causticShoulderTint = vec3Uniform(init.causticShoulderTint)
  const causticPeakTint = vec3Uniform(init.causticPeakTint)
  const causticGainScale = uniform(init.causticGainScale)
  const fishCausticGainScale = uniform(init.causticGainScale * init.keyIntensityScale)
  const rockBounceScale = vec3Uniform(init.rockBounceScale)
  const sandEdgeTint = vec3Uniform(init.sandEdgeTint)
  const particleTint = vec3Uniform(init.particleTint)
  const fluorescenceGain = uniform(init.fluorescenceGain)
  // Live simulation clock (freezes cleanly on Pause / reduced motion) for nocturnal bioluminescence (AQ-235).
  const bioluminescenceTime = uniform(0)
  // 0 = Reef Tank (exact origin/main optics), 1 = Rio Negro Blackwater CDOM optics (`AQ-211`).
  const blackwaterMix = uniform(0)
  // Packed passing-cloud band: x=cloudCenterX, y=cloudHalfWidth, z=spatialDepth, w=cloudCover
  const weatherCloud = uniform(
    new Vector4(
      CLEAR_WEATHER_CLOUD_MODULATION.cloudCenterX,
      CLEAR_WEATHER_CLOUD_MODULATION.cloudHalfWidth,
      CLEAR_WEATHER_CLOUD_MODULATION.spatialDepth,
      CLEAR_WEATHER_CLOUD_MODULATION.cloudCover,
    ),
  )

  return {
    fixtureShade,
    fixtureCrown,
    fixtureFishShade,
    fixtureFishCrown,
    rearBottom,
    rearMid,
    rearUpper,
    rearCrown,
    rearArch,
    rearEmissiveGain,
    hazeBottom,
    hazeTop,
    shaftTintScale,
    ledTint,
    surfaceBaseTint,
    surfaceSkyTint,
    surfaceLampTint,
    causticShoulderTint,
    causticPeakTint,
    causticGainScale,
    fishCausticGainScale,
    rockBounceScale,
    sandEdgeTint,
    particleTint,
    fluorescenceGain,
    bioluminescenceTime,
    reefDaylight,
    blackwaterMix,
    weatherCloud,
    apply(
      weights: PhotoperiodWeights,
      weather?: WeatherCloudModulation,
      habitatPreset: HabitatPreset = 'reef',
    ): EvaluatedWebGPUPhotoperiod {
      const next = habitatPreset === 'rio-negro'
        ? evaluateRioNegroPhotoperiod(weights, weather)
        : evaluateWebGPUPhotoperiod(weights, weather)
      const cloud = weather && (weather.cloudCover > 0 || weather.spatialDepth > 0)
        ? weather
        : CLEAR_WEATHER_CLOUD_MODULATION
      blackwaterMix.value = habitatPreset === 'rio-negro' ? 1 : 0
      reefDaylight.value = habitatPreset === 'reef' ? normalizePhotoperiodWeights(weights).daylight : 0
      fixtureShade.value.set(next.fixtureShade[0], next.fixtureShade[1], next.fixtureShade[2])
      fixtureCrown.value.set(next.fixtureCrown[0], next.fixtureCrown[1], next.fixtureCrown[2])
      fixtureFishShade.value.set(next.fixtureFishShade[0], next.fixtureFishShade[1], next.fixtureFishShade[2])
      fixtureFishCrown.value.set(next.fixtureFishCrown[0], next.fixtureFishCrown[1], next.fixtureFishCrown[2])
      rearBottom.value.set(next.rearBottom[0], next.rearBottom[1], next.rearBottom[2])
      rearMid.value.set(next.rearMid[0], next.rearMid[1], next.rearMid[2])
      rearUpper.value.set(next.rearUpper[0], next.rearUpper[1], next.rearUpper[2])
      rearCrown.value.set(next.rearCrown[0], next.rearCrown[1], next.rearCrown[2])
      rearArch.value.set(next.rearArch[0], next.rearArch[1], next.rearArch[2])
      rearEmissiveGain.value = next.rearEmissiveGain
      hazeBottom.value.set(next.hazeBottom[0], next.hazeBottom[1], next.hazeBottom[2])
      hazeTop.value.set(next.hazeTop[0], next.hazeTop[1], next.hazeTop[2])
      shaftTintScale.value.set(next.shaftTintScale[0], next.shaftTintScale[1], next.shaftTintScale[2])
      ledTint.value.set(next.ledTint[0], next.ledTint[1], next.ledTint[2])
      surfaceBaseTint.value.set(next.surfaceBaseTint[0], next.surfaceBaseTint[1], next.surfaceBaseTint[2])
      surfaceSkyTint.value.set(next.surfaceSkyTint[0], next.surfaceSkyTint[1], next.surfaceSkyTint[2])
      surfaceLampTint.value.set(next.surfaceLampTint[0], next.surfaceLampTint[1], next.surfaceLampTint[2])
      causticShoulderTint.value.set(next.causticShoulderTint[0], next.causticShoulderTint[1], next.causticShoulderTint[2])
      causticPeakTint.value.set(next.causticPeakTint[0], next.causticPeakTint[1], next.causticPeakTint[2])
      causticGainScale.value = next.causticGainScale
      fishCausticGainScale.value = next.causticGainScale * next.keyIntensityScale
      rockBounceScale.value.set(next.rockBounceScale[0], next.rockBounceScale[1], next.rockBounceScale[2])
      sandEdgeTint.value.set(next.sandEdgeTint[0], next.sandEdgeTint[1], next.sandEdgeTint[2])
      particleTint.value.set(next.particleTint[0], next.particleTint[1], next.particleTint[2])
      fluorescenceGain.value = next.fluorescenceGain
      weatherCloud.value.set(cloud.cloudCenterX, cloud.cloudHalfWidth, cloud.spatialDepth, cloud.cloudCover)
      return next
    },
  }
}

export type WebGPUPhotoperiodUniforms = ReturnType<typeof createWebGPUPhotoperiodUniforms>
