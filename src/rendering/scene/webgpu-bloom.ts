import type { Node } from 'three/webgpu'
import { vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'

/** Selective linear-HDR bloom parameters targeting only peak glints, caustic cusps, and actinic tips. */
export const WEBGPU_BLOOM_CONFIG = Object.freeze({
  strength: 0.22,
  radius: 0.38,
  threshold: 1.05,
  maxInputRadiance: 6.0,
} as const)

/**
 * Pure TypeScript check mirroring the high-pass luminance gate so unit tests
 * can assert that midtones (fish skin, live rock, unlit sand) receive zero bloom
 * while linear-HDR highlights (> threshold) trigger selective optical halation.
 */
export function evaluateSelectiveBloomActivation(linearLuma: number): number {
  if (!Number.isFinite(linearLuma) || linearLuma <= WEBGPU_BLOOM_CONFIG.threshold) return 0
  const capped = Math.min(linearLuma, WEBGPU_BLOOM_CONFIG.maxInputRadiance)
  const t = Math.min(1, Math.max(0, (capped - WEBGPU_BLOOM_CONFIG.threshold) / 0.15))
  return t * t * (3 - 2 * t)
}

/**
 * Builds a finite-clamped selective linear-HDR bloom node (`AQ-70.5.2`) for the
 * native WebGPU render pipeline so only super-white LED glints, peak caustic cusps,
 * and glowing actinic coral tips acquire subtle photographic halation.
 */
export function createWebGPUBloomPass(linearSourceRgb: Node<'vec3'>) {
  const clamped = vec4(linearSourceRgb.clamp(0, WEBGPU_BLOOM_CONFIG.maxInputRadiance), 1)
  return bloom(
    clamped,
    WEBGPU_BLOOM_CONFIG.strength,
    WEBGPU_BLOOM_CONFIG.radius,
    WEBGPU_BLOOM_CONFIG.threshold,
  )
}
