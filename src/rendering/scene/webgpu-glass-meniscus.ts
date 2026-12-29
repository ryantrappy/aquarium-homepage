import type { Vec3Tuple } from './webgpu-photoperiod'

/**
 * Pure optical parameters & CPU reference evaluators for the WebGPU low-iron
 * front-glass waterline meniscus and side-glass internal reflection polish (AQ-219).
 *
 * Kept strictly WebGPU-only (consumed by `webgpu-water.ts`); the WebGL fallback
 * glass and water shaders remain unchanged.
 */

export const REEF_MENISCUS_TINT: Vec3Tuple = Object.freeze([0.74, 0.94, 1.0])
export const RIO_NEGRO_MENISCUS_TINT: Vec3Tuple = Object.freeze([1.0, 0.80, 0.44])

export const REEF_GLASS_EDGE_TINT: Vec3Tuple = Object.freeze([0.64, 0.88, 0.96])
export const RIO_NEGRO_GLASS_EDGE_TINT: Vec3Tuple = Object.freeze([0.92, 0.74, 0.44])

export const SIDE_GLASS_TIR_PARAMS = Object.freeze({
  reefBaseAlpha: 0.09,
  reefGrazingBoost: 0.22,
  rioNegroBaseAlpha: 0.06,
  rioNegroGrazingBoost: 0.14,
  grazingPower: 2.3,
})

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

export type GlassMeniscusPalette = Readonly<{
  meniscusTint: Vec3Tuple
  glassEdgeTint: Vec3Tuple
  intensityScale: number
}>

/**
 * Evaluates habitat- and photoperiod-aware meniscus and low-iron glass edge tints:
 * - Marine Reef Daylight (`blackwaterMix = 0`): crisp silver-cyan meniscus & pale aquamarine glass bevel.
 * - Rio Negro Blackwater (`blackwaterMix = 1`): warm honey-gold meniscus & tea-champagne glass bevel.
 * - Sunset / Actinic photoperiods: tinted by `surfaceLampTint` and scaled smoothly by `ledTint` luminance.
 */
export function evaluateGlassMeniscusPalette(
  blackwaterMix: number,
  surfaceLampTint: Vec3Tuple = [1, 1, 1],
  ledTint: Vec3Tuple = [1, 1, 1],
): GlassMeniscusPalette {
  const bw = clamp01(blackwaterMix)
  const ledLuma = Math.min(1.15, Math.max(0.24, ledTint[0] * 0.28 + ledTint[1] * 0.54 + ledTint[2] * 0.18))
  const lampR = Number.isFinite(surfaceLampTint[0]) ? Math.max(0.15, surfaceLampTint[0]) : 1
  const lampG = Number.isFinite(surfaceLampTint[1]) ? Math.max(0.15, surfaceLampTint[1]) : 1
  const lampB = Number.isFinite(surfaceLampTint[2]) ? Math.max(0.15, surfaceLampTint[2]) : 1

  const meniscusTint: Vec3Tuple = [
    lerp(REEF_MENISCUS_TINT[0], RIO_NEGRO_MENISCUS_TINT[0], bw) * lampR,
    lerp(REEF_MENISCUS_TINT[1], RIO_NEGRO_MENISCUS_TINT[1], bw) * lampG,
    lerp(REEF_MENISCUS_TINT[2], RIO_NEGRO_MENISCUS_TINT[2], bw) * lampB,
  ]
  const glassEdgeTint: Vec3Tuple = [
    lerp(REEF_GLASS_EDGE_TINT[0], RIO_NEGRO_GLASS_EDGE_TINT[0], bw) * lampR,
    lerp(REEF_GLASS_EDGE_TINT[1], RIO_NEGRO_GLASS_EDGE_TINT[1], bw) * lampG,
    lerp(REEF_GLASS_EDGE_TINT[2], RIO_NEGRO_GLASS_EDGE_TINT[2], bw) * lampB,
  ]
  return Object.freeze({
    meniscusTint: Object.freeze(meniscusTint),
    glassEdgeTint: Object.freeze(glassEdgeTint),
    intensityScale: ledLuma,
  })
}

/**
 * Evaluates grazing-angle side-glass Total Internal Reflection (TIR) alpha on
 * LeftClearGlass / RightClearGlass, softly feathered at top/bottom seams.
 */
export function evaluateSideGlassTirAlpha(
  absNormalDotView: number,
  uvY: number,
  blackwaterMix: number,
): number {
  const bw = clamp01(blackwaterMix)
  const grazing = clamp01(1 - clamp01(absNormalDotView))
  const vEdge = smoothstep(0.0, 0.025, uvY) * (1 - smoothstep(0.975, 1.0, uvY))
  const base = lerp(SIDE_GLASS_TIR_PARAMS.reefBaseAlpha, SIDE_GLASS_TIR_PARAMS.rioNegroBaseAlpha, bw)
  const boost = lerp(SIDE_GLASS_TIR_PARAMS.reefGrazingBoost, SIDE_GLASS_TIR_PARAMS.rioNegroGrazingBoost, bw)
  return (base + boost * Math.pow(grazing, SIDE_GLASS_TIR_PARAMS.grazingPower)) * vEdge
}
