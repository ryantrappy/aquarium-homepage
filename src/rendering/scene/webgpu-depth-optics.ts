import type { DepthTexture, Node } from 'three/webgpu'
import { Fn, If, float, ivec2, mix, perspectiveDepthToViewZ, screenSize, screenUV, smoothstep, textureLoad, uniform, vec2, vec3 } from 'three/tsl'
import {
  RIO_NEGRO_BEER_LAMBERT_BLEND,
  RIO_NEGRO_BEER_LAMBERT_COEFFS,
  RIO_NEGRO_CONTACT_AO_TINT,
} from './rio-negro-optics'
import type { WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'

/** Tight meter bounds for short-range contact AO (grounds crabs/snails/pebbles without halos behind fish). */
export const WEBGPU_CONTACT_AO_MIN_DZ_M = 0.012
export const WEBGPU_CONTACT_AO_PEAK_DZ_M = 0.085
export const WEBGPU_CONTACT_AO_MAX_DZ_M = 0.34
export const WEBGPU_CONTACT_AO_STRENGTH = 0.44

/** Restrained Pope & Fry wavelength absorption per meter beyond the foreground fish plane. */
export const WEBGPU_BEER_LAMBERT_START_M = 6.3
export const WEBGPU_BEER_LAMBERT_COEFFS = Object.freeze([0.082, 0.020, 0.004] as const)

/**
 * Pure TypeScript mirror of the short-range depth contact AO step kernel.
 * Returns occlusion contribution in `[0, 1]` for a neighbor that is `dz` meters closer.
 */
export function evaluateDepthContactContribution(dzMeters: number): number {
  if (!Number.isFinite(dzMeters) || dzMeters <= WEBGPU_CONTACT_AO_MIN_DZ_M) return 0
  if (dzMeters >= WEBGPU_CONTACT_AO_MAX_DZ_M) return 0
  const riseT = Math.min(
    1,
    Math.max(0, (dzMeters - WEBGPU_CONTACT_AO_MIN_DZ_M) / (WEBGPU_CONTACT_AO_PEAK_DZ_M - WEBGPU_CONTACT_AO_MIN_DZ_M)),
  )
  const rise = riseT * riseT * (3 - 2 * riseT)
  const fallStart = 0.16
  const fallT = Math.min(
    1,
    Math.max(0, (dzMeters - fallStart) / (WEBGPU_CONTACT_AO_MAX_DZ_M - fallStart)),
  )
  const fall = 1 - fallT * fallT * (3 - 2 * fallT)
  return rise * fall
}

/**
 * Pure TypeScript mirror of Beer-Lambert linear optical transmission at positive
 * camera distance `distanceMeters`. Keeps foreground fish untouched while subtly
 * cooling deeper rear reef geometry.
 */
export function evaluateBeerLambertTransmission(distanceMeters: number): readonly [number, number, number] {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= WEBGPU_BEER_LAMBERT_START_M) {
    return [1, 1, 1]
  }
  const waterSpan = Math.min(6.0, distanceMeters - WEBGPU_BEER_LAMBERT_START_M)
  const blend = 0.56
  return [
    1 - blend * (1 - Math.exp(-waterSpan * WEBGPU_BEER_LAMBERT_COEFFS[0])),
    1 - blend * (1 - Math.exp(-waterSpan * WEBGPU_BEER_LAMBERT_COEFFS[1])),
    1 - blend * (1 - Math.exp(-waterSpan * WEBGPU_BEER_LAMBERT_COEFFS[2])),
  ]
}

/**
 * Pure TypeScript mirror of a bilateral symmetric tap pair `(dzA, dzB)` where
 * `dz = centerDist - neighborDist`. Subtracting the opposite side's receding slope
 * `clamp(-dzOpposite, 0, 0.16)` cancels flat tilted planes (such as a receding sand
 * floor) to exact zero while preserving true 3D concave contacts under crabs, snails,
 * pebbles, coral folds, and rock bases.
 */
export function evaluatePairedContactContribution(dzA: number, dzB: number): number {
  if (!Number.isFinite(dzA) || !Number.isFinite(dzB)) return 0
  const slopeForA = Math.max(0, Math.min(0.16, -dzB))
  const slopeForB = Math.max(0, Math.min(0.16, -dzA))
  const cA = evaluateDepthContactContribution(dzA - slopeForA)
  const cB = evaluateDepthContactContribution(dzB - slopeForB)
  return 0.5 * (cA + cB)
}

/**
 * Symmetric tap pairs in logical pixels at a 900 px reference height.
 * Scaled dynamically by `screenSize.y / 900` and divided by `screenSize`
 * so the 8-tap kernel stays circular on every aspect ratio (e.g. 1440×900 and 402×874).
 */
const CONTACT_TAP_PAIRS_REF_PX: readonly (readonly [number, number, number])[] = [
  // Inner cardinal pairs (~2.8 ref px) for crisp invertebrate, pebble, and coral-fold contacts.
  [2.8, 0, 1.0],
  [0, 2.8, 1.0],
  // Outer diagonal pairs (~6.8 ref px) for softer under-body & crevice contact grounding.
  [4.8, 4.8, 0.72],
  [4.8, -4.8, 0.72],
]

/**
 * Pure TypeScript reference for viewport-derived UV tap offsets (`ox, oy` in 900 px
 * reference units) verifying circular physical-pixel spacing outside 16:10.
 */
export function evaluateContactTapUvOffset(
  refOx: number,
  refOy: number,
  viewportWidth: number,
  viewportHeight: number,
): readonly [number, number] {
  const safeW = Math.max(1, Number.isFinite(viewportWidth) ? viewportWidth : 1)
  const safeH = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 1)
  const scalePx = safeH / 900
  return [(refOx * scalePx) / safeW, (refOy * scalePx) / safeH]
}

/**
 * Applies native WebGPU linear-HDR short-range `viewZ` contact AO and physically
 * restrained Beer-Lambert optical depth separation directly from the bound scene
 * depth buffer with zero extra geometry passes (AQ-70.5.1).
 */
export function applyWebGPUDepthOptics(
  linearColor: Node<'vec3'>,
  depth: DepthTexture,
  cameraNear: number,
  cameraFar: number,
  photoperiod?: WebGPUPhotoperiodUniforms,
): Node<'vec3'> {
  const nearU = uniform(cameraNear)
  const farU = uniform(cameraFar)
  const bw = photoperiod ? photoperiod.blackwaterMix : float(0)
  // Early-out via `textureLoad` (legal inside non-uniform WGSL control flow) so
  // open water & rear glass (~42% of pixels on 2880x1800 Max) skip all 8 neighbor
  // depth fetches, bilateral contact AO, and Beer-Lambert exponentials (`AQ-182`).
  return Fn(() => {
    const maxPx = screenSize.sub(1)
    const centerPx = screenUV.mul(screenSize).floor().clamp(vec2(0), maxPx)
    const centerDist = perspectiveDepthToViewZ(textureLoad(depth, ivec2(centerPx)).r, nearU, farU).negate()
    const result = linearColor.toVar()
    If(centerDist.lessThan(13.4), () => {
      const validGeometry = smoothstep(13.4, 12.2, centerDist)
      const scalePx = screenSize.y.div(900.0)
      let occlusion: Node<'float'> = float(0)
      let weightSum = 0
      for (const [ox, oy, weight] of CONTACT_TAP_PAIRS_REF_PX) {
        weightSum += weight * 2
        const deltaPx = vec2(ox, oy).mul(scalePx).round()
        const coordA = ivec2(centerPx.add(deltaPx).clamp(vec2(0), maxPx))
        const coordB = ivec2(centerPx.sub(deltaPx).clamp(vec2(0), maxPx))
        const distA = perspectiveDepthToViewZ(textureLoad(depth, coordA).r, nearU, farU).negate()
        const distB = perspectiveDepthToViewZ(textureLoad(depth, coordB).r, nearU, farU).negate()
        const dzA = centerDist.sub(distA)
        const dzB = centerDist.sub(distB)
        // Bilateral slope cancellation removes flat-plane self-occlusion on the tilted sand bed.
        const effA = dzA.sub(dzB.negate().clamp(0, 0.16))
        const effB = dzB.sub(dzA.negate().clamp(0, 0.16))
        const cA = smoothstep(WEBGPU_CONTACT_AO_MIN_DZ_M, WEBGPU_CONTACT_AO_PEAK_DZ_M, effA)
          .mul(smoothstep(0.16, WEBGPU_CONTACT_AO_MAX_DZ_M, effA).oneMinus())
        const cB = smoothstep(WEBGPU_CONTACT_AO_MIN_DZ_M, WEBGPU_CONTACT_AO_PEAK_DZ_M, effB)
          .mul(smoothstep(0.16, WEBGPU_CONTACT_AO_MAX_DZ_M, effB).oneMinus())
        occlusion = occlusion.add(cA.add(cB).mul(weight))
      }

      const aoRatio = occlusion.div(weightSum).mul(1.95).clamp(0, 1)
      const contactShade = float(1).sub(aoRatio.mul(WEBGPU_CONTACT_AO_STRENGTH).mul(validGeometry))
      // Cool marine contact fill in Reef mode (`bw=0`); warm peat-sepia shadow in Rio Negro mode (`bw=1`).
      const aoLowTint = mix(vec3(0.86, 0.92, 1.02), vec3(...RIO_NEGRO_CONTACT_AO_TINT), bw)
      const aoTint = mix(aoLowTint, vec3(1.0, 1.0, 1.0), contactShade)

      // Physically restrained Beer-Lambert wavelength separation beyond foreground fish plane
      // (Pope & Fry red-absorbing marine water at `bw=0`, CDOM blue-absorbing blackwater at `bw=1`).
      const waterSpan = centerDist.sub(WEBGPU_BEER_LAMBERT_START_M).clamp(0, 6.0)
      const coeffs = mix(
        vec3(WEBGPU_BEER_LAMBERT_COEFFS[0], WEBGPU_BEER_LAMBERT_COEFFS[1], WEBGPU_BEER_LAMBERT_COEFFS[2]),
        vec3(RIO_NEGRO_BEER_LAMBERT_COEFFS[0], RIO_NEGRO_BEER_LAMBERT_COEFFS[1], RIO_NEGRO_BEER_LAMBERT_COEFFS[2]),
        bw,
      )
      const absorption = vec3(
        waterSpan.mul(coeffs.x.negate()).exp(),
        waterSpan.mul(coeffs.y.negate()).exp(),
        waterSpan.mul(coeffs.z.negate()).exp(),
      )
      const depthBlend = mix(float(0.68), float(RIO_NEGRO_BEER_LAMBERT_BLEND), bw)
      const depthTint = mix(vec3(1.0, 1.0, 1.0), absorption, validGeometry.mul(depthBlend))
      // Subtle underwater marine aerial in-scattering (veiling luminance) lifts distant black levels
      // slightly so rear fish & corals separate cleanly in depth without fogging foreground subjects.
      const aerialScatter = smoothstep(0.6, 5.4, waterSpan).mul(validGeometry).mul(bw.oneMinus()).mul(0.085)
      const veilingColor = vec3(0.014, 0.056, 0.132)
      const attenuated = linearColor.mul(contactShade).mul(aoTint).mul(depthTint)
      result.assign(mix(attenuated, veilingColor, aerialScatter))
    })
    return result
  })() as Node<'vec3'>
}
