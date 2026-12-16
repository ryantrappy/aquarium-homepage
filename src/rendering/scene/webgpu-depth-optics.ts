import type { DepthTexture, Node } from 'three/webgpu'
import { float, mix, perspectiveDepthToViewZ, screenUV, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'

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

const CONTACT_TAPS: readonly (readonly [number, number, number])[] = [
  // Inner ring (~2.8 CSS px at 1440x900) for crisp invertebrate, pebble, and coral-fold contacts.
  [2.8 / 1440, 0, 1.0],
  [-2.8 / 1440, 0, 1.0],
  [0, 2.8 / 900, 1.0],
  [0, -2.8 / 900, 1.0],
  // Outer rotated ring (~6.6 CSS px) for softer under-body & crevice contact grounding.
  [4.8 / 1440, 4.8 / 900, 0.72],
  [-4.8 / 1440, 4.8 / 900, 0.72],
  [4.8 / 1440, -4.8 / 900, 0.72],
  [-4.8 / 1440, -4.8 / 900, 0.72],
]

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
): Node<'vec3'> {
  const depthTex = texture(depth)
  const nearU = uniform(cameraNear)
  const farU = uniform(cameraFar)
  const centerDist = perspectiveDepthToViewZ(depthTex.r, nearU, farU).negate()

  // Gate out far backdrop/sky beyond the rear glass so open water stays untouched.
  const validGeometry = smoothstep(13.4, 12.2, centerDist)

  let occlusion: Node<'float'> = float(0)
  let weightSum = 0
  for (const [ox, oy, weight] of CONTACT_TAPS) {
    weightSum += weight
    const neighborDist = perspectiveDepthToViewZ(
      depthTex.sample(screenUV.add(vec2(ox, oy))).r,
      nearU,
      farU,
    ).negate()
    const dz = centerDist.sub(neighborDist)
    const rise = smoothstep(WEBGPU_CONTACT_AO_MIN_DZ_M, WEBGPU_CONTACT_AO_PEAK_DZ_M, dz)
    const fall = smoothstep(0.16, WEBGPU_CONTACT_AO_MAX_DZ_M, dz).oneMinus()
    occlusion = occlusion.add(rise.mul(fall).mul(weight))
  }

  const aoRatio = occlusion.div(weightSum).mul(1.95).clamp(0, 1)
  const contactShade = float(1).sub(aoRatio.mul(WEBGPU_CONTACT_AO_STRENGTH).mul(validGeometry))
  // Slightly cool-tinted contact shadow matching ambient marine fill.
  const aoTint = mix(vec3(0.86, 0.92, 1.02), vec3(1.0, 1.0, 1.0), contactShade)

  // Physically restrained Beer-Lambert wavelength separation beyond foreground fish plane.
  const waterSpan = centerDist.sub(WEBGPU_BEER_LAMBERT_START_M).clamp(0, 6.0)
  const absorption = vec3(
    waterSpan.mul(-WEBGPU_BEER_LAMBERT_COEFFS[0]).exp(),
    waterSpan.mul(-WEBGPU_BEER_LAMBERT_COEFFS[1]).exp(),
    waterSpan.mul(-WEBGPU_BEER_LAMBERT_COEFFS[2]).exp(),
  )
  const depthTint = mix(vec3(1.0, 1.0, 1.0), absorption, validGeometry.mul(0.56))

  return linearColor.mul(contactShade).mul(aoTint).mul(depthTint)
}
