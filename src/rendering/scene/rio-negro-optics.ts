import { Color } from 'three/webgpu'
import {
  normalizePhotoperiodWeights,
  type PhotoperiodWeights,
} from '../../lib/lighting-settings'
import {
  CLEAR_WEATHER_CLOUD_MODULATION,
  type WeatherCloudModulation,
} from './weather-clouds'
import type { EvaluatedWebGPUPhotoperiod, Vec3Tuple, WebGPUPhotoperiodPreset } from './webgpu-photoperiod'

/**
 * WebGPU blackwater optical constants calibrated directly from
 * `docs/rio-negro-freshwater-plan.md` §4.2 (CDOM blue-absorbing humic inversion,
 * warm sepia contact AO, golden canopy shafts, pale quartz silica sand grading).
 */
export const RIO_NEGRO_BEER_LAMBERT_COEFFS: Vec3Tuple = Object.freeze([0.045, 0.145, 0.340] as const)
export const RIO_NEGRO_BEER_LAMBERT_BLEND = 0.72
export const RIO_NEGRO_CONTACT_AO_TINT: Vec3Tuple = Object.freeze([0.96, 0.86, 0.72] as const)
export const RIO_NEGRO_SHAFT_TINT_RGB: Vec3Tuple = Object.freeze([1.12, 0.72, 0.24] as const)
export const RIO_NEGRO_SHAFT_DEPTH_DECAY = 0.42
export const RIO_NEGRO_DEPTH_HAZE_ALPHA = 0.14

/** Warm pale leached quartz silica sand grading (replaces marine reef-blue troughs). */
export const RIO_NEGRO_SAND_CREST_TINT: Vec3Tuple = Object.freeze([1.14, 1.02, 0.80] as const)
export const RIO_NEGRO_SAND_TROUGH_TINT: Vec3Tuple = Object.freeze([0.82, 0.68, 0.48] as const)
export const RIO_NEGRO_SAND_REAR_TINT: Vec3Tuple = Object.freeze([0.22, 0.125, 0.045] as const)
export const RIO_NEGRO_SAND_SHADOW_TINT: Vec3Tuple = Object.freeze([0.96, 0.84, 0.66] as const)

/**
 * Rio Negro WebGPU photoperiod presets (`daylight` = midday canopy sun ~5,600K,
 * `sunset` = equatorial late-afternoon golden amber ~3,800K,
 * `actinic` = dim silver-amber blackwater moonlight — zero marine blue!).
 */
export const RIO_NEGRO_PHOTOPERIOD_PRESETS: Readonly<{
  daylight: WebGPUPhotoperiodPreset
  sunset: WebGPUPhotoperiodPreset
  actinic: WebGPUPhotoperiodPreset
}> = Object.freeze({
  daylight: Object.freeze<WebGPUPhotoperiodPreset>({
    fixtureShade: [0.44, 0.28, 0.12],
    fixtureCrown: [1.14, 0.94, 0.64],
    fixtureFishShade: [0.76, 0.64, 0.48],
    fixtureFishCrown: [1.08, 0.98, 0.84],
    // Translucent cognac/rooibos tea backdrop: luminous honey-amber canopy spotlight tapering into deep umber flanks (AQ-232)
    rearBottom: [0.024, 0.011, 0.0028],
    rearMid: [0.068, 0.031, 0.0076],
    rearUpper: [0.144, 0.069, 0.0165],
    rearCrown: [0.248, 0.134, 0.034],
    rearArch: [0.094, 0.045, 0.0112],
    rearEmissiveGain: 0.095,
    hazeBottom: [0.030, 0.013, 0.0030],
    hazeTop: [0.104, 0.050, 0.012],
    // Scales base cyan shaft RGB [0.18, 0.74, 1.06] -> rich golden-amber canopy sunbeams piercing the clearing
    shaftTintScale: [7.20, 1.10, 0.25],
    ledTint: [1.72, 1.10, 0.34],
    surfaceBaseTint: [0.048, 0.023, 0.005],
    surfaceSkyTint: [0.40, 0.27, 0.10],
    surfaceLampTint: [1.50, 1.02, 0.44],
    causticShoulderTint: [1.12, 0.85, 0.42],
    causticPeakTint: [1.42, 1.10, 0.62],
    causticGainScale: 0.80,
    rockBounceScale: [1.22, 0.84, 0.42],
    sandEdgeTint: [1.06, 0.88, 0.62],
    particleTint: [1.0, 0.74, 0.38],
    fluorescenceGain: 0.0,
    exposure: 0.90,
    backgroundHex: '#150902',
    fogHex: '#261204',
    hemiSkyHex: '#f6bf6c',
    hemiGroundHex: '#3c200b',
    hemiIntensity: 0.56,
    keyColorHex: '#ffebd0',
    keyIntensityScale: 1.02,
    keyPositionOffset: [0.35, 0, 0.15],
    fillColorHex: '#a66d2e',
    fillIntensityScale: 1.38,
    rimColorHex: '#e2a656',
    rimIntensity: 0.44,
  }),
  sunset: Object.freeze<WebGPUPhotoperiodPreset>({
    fixtureShade: [0.36, 0.19, 0.07],
    fixtureCrown: [1.26, 0.78, 0.40],
    fixtureFishShade: [0.68, 0.52, 0.34],
    fixtureFishCrown: [1.14, 0.86, 0.58],
    rearBottom: [0.018, 0.006, 0.0015],
    rearMid: [0.056, 0.020, 0.0045],
    rearUpper: [0.116, 0.044, 0.0095],
    rearCrown: [0.195, 0.082, 0.018],
    rearArch: [0.070, 0.026, 0.006],
    rearEmissiveGain: 0.10,
    hazeBottom: [0.028, 0.010, 0.002],
    hazeTop: [0.086, 0.034, 0.007],
    shaftTintScale: [6.8, 0.82, 0.16],
    ledTint: [1.44, 0.76, 0.34],
    surfaceBaseTint: [0.032, 0.012, 0.0025],
    surfaceSkyTint: [0.32, 0.18, 0.06],
    surfaceLampTint: [1.42, 0.78, 0.36],
    causticShoulderTint: [1.14, 0.68, 0.26],
    causticPeakTint: [1.38, 0.88, 0.42],
    causticGainScale: 0.64,
    rockBounceScale: [1.18, 0.64, 0.24],
    sandEdgeTint: [1.08, 0.78, 0.48],
    particleTint: [1.12, 0.68, 0.28],
    fluorescenceGain: 0.0,
    exposure: 0.86,
    backgroundHex: '#0d0501',
    fogHex: '#1c0b02',
    hemiSkyHex: '#e89642',
    hemiGroundHex: '#1b0b03',
    hemiIntensity: 0.34,
    keyColorHex: '#ffc478',
    keyIntensityScale: 0.86,
    keyPositionOffset: [1.45, -0.85, 0.55],
    fillColorHex: '#6c3810',
    fillIntensityScale: 0.86,
    rimColorHex: '#e28838',
    rimIntensity: 0.32,
  }),
  actinic: Object.freeze<WebGPUPhotoperiodPreset>({
    // Equatorial moonlit blackwater night (dim warm silver-amber, zero marine blue!)
    fixtureShade: [0.10, 0.08, 0.05],
    fixtureCrown: [0.46, 0.39, 0.28],
    fixtureFishShade: [0.34, 0.30, 0.24],
    fixtureFishCrown: [0.64, 0.58, 0.48],
    rearBottom: [0.007, 0.004, 0.0018],
    rearMid: [0.018, 0.011, 0.005],
    rearUpper: [0.034, 0.022, 0.011],
    rearCrown: [0.056, 0.038, 0.020],
    rearArch: [0.022, 0.014, 0.0065],
    rearEmissiveGain: 0.06,
    hazeBottom: [0.008, 0.005, 0.002],
    hazeTop: [0.022, 0.014, 0.007],
    shaftTintScale: [2.1, 0.44, 0.18],
    ledTint: [0.62, 0.52, 0.36],
    surfaceBaseTint: [0.010, 0.007, 0.003],
    surfaceSkyTint: [0.10, 0.085, 0.055],
    surfaceLampTint: [0.68, 0.58, 0.42],
    causticShoulderTint: [0.64, 0.54, 0.36],
    causticPeakTint: [0.84, 0.74, 0.54],
    causticGainScale: 0.36,
    rockBounceScale: [0.42, 0.34, 0.22],
    sandEdgeTint: [0.56, 0.48, 0.36],
    particleTint: [0.62, 0.50, 0.32],
    fluorescenceGain: 0.0,
    exposure: 0.84,
    backgroundHex: '#070402',
    fogHex: '#100904',
    hemiSkyHex: '#8a7656',
    hemiGroundHex: '#120a04',
    hemiIntensity: 0.22,
    keyColorHex: '#c8b490',
    keyIntensityScale: 0.46,
    keyPositionOffset: [0, 0, 0],
    fillColorHex: '#48321c',
    fillIntensityScale: 0.65,
    rimColorHex: '#8a724e',
    rimIntensity: 0.20,
  }),
})

function hexToLinearRgb(hex: string): Vec3Tuple {
  const c = new Color(hex)
  return [c.r, c.g, c.b]
}

const RN_LINEAR_COLORS = Object.freeze({
  daylight: Object.freeze({
    background: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.backgroundHex),
    fog: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.fogHex),
    hemiSky: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.hemiSkyHex),
    hemiGround: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.hemiGroundHex),
    keyColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.keyColorHex),
    fillColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.fillColorHex),
    rimColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight.rimColorHex),
  }),
  sunset: Object.freeze({
    background: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.backgroundHex),
    fog: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.fogHex),
    hemiSky: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.hemiSkyHex),
    hemiGround: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.hemiGroundHex),
    keyColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.keyColorHex),
    fillColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.fillColorHex),
    rimColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset.rimColorHex),
  }),
  actinic: Object.freeze({
    background: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.backgroundHex),
    fog: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.fogHex),
    hemiSky: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.hemiSkyHex),
    hemiGround: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.hemiGroundHex),
    keyColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.keyColorHex),
    fillColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.fillColorHex),
    rimColor: hexToLinearRgb(RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic.rimColorHex),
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

function scaleVec3(v: Vec3Tuple, factor: number): Vec3Tuple {
  return factor === 1 ? v : [v[0] * factor, v[1] * factor, v[2] * factor]
}

/**
 * Pure TypeScript mirror of Rio Negro blackwater CDOM Beer-Lambert transmission at positive
 * camera distance `distanceMeters`. Absorbs short-wavelength blue ~7.5x faster than red,
 * keeping foreground fish crisp (`<= 6.3 m`) while bathing rear roots in translucent cognac-tea depth.
 */
export function evaluateRioNegroBeerLambertTransmission(distanceMeters: number): Vec3Tuple {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 6.3) return [1, 1, 1]
  const waterSpan = Math.min(6.0, distanceMeters - 6.3)
  const blend = RIO_NEGRO_BEER_LAMBERT_BLEND
  return [
    1 - blend * (1 - Math.exp(-waterSpan * RIO_NEGRO_BEER_LAMBERT_COEFFS[0])),
    1 - blend * (1 - Math.exp(-waterSpan * RIO_NEGRO_BEER_LAMBERT_COEFFS[1])),
    1 - blend * (1 - Math.exp(-waterSpan * RIO_NEGRO_BEER_LAMBERT_COEFFS[2])),
  ]
}

/**
 * Evaluates Rio Negro blackwater WebGPU photoperiod lighting & shader uniforms
 * (zero marine blue, zero coral biofluorescence across all photoperiod phases).
 */
export function evaluateRioNegroPhotoperiod(
  weights: PhotoperiodWeights,
  weather?: WeatherCloudModulation,
): EvaluatedWebGPUPhotoperiod {
  const w = normalizePhotoperiodWeights(weights)
  const d = RIO_NEGRO_PHOTOPERIOD_PRESETS.daylight
  const s = RIO_NEGRO_PHOTOPERIOD_PRESETS.sunset
  const a = RIO_NEGRO_PHOTOPERIOD_PRESETS.actinic
  const dc = RN_LINEAR_COLORS.daylight
  const sc = RN_LINEAR_COLORS.sunset
  const ac = RN_LINEAR_COLORS.actinic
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
    fluorescenceGain: 0,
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
