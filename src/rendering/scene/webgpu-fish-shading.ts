import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import {
  float, materialRoughness, mix, positionWorld, reference, smoothstep, vec3,
} from 'three/tsl'
import type { SurfaceInputs } from './surface-inputs'

/** Target wet-mucus flank roughness range replacing the legacy 0.54 matte chalk floor. */
export const WEBGPU_FISH_EYE_ROUGHNESS_RANGE = Object.freeze([0.04, 0.14] as const)
export const WEBGPU_FISH_SKIN_ROUGHNESS_RANGE = Object.freeze([0.24, 0.38] as const)
export const WEBGPU_FISH_FIN_ROUGHNESS_RANGE = Object.freeze([0.18, 0.34] as const)

/**
 * Pure TypeScript mirror of the wet-mucus fish skin roughness response.
 * Clamps glassy eyes into `[0.04, 0.14]` (matching `shadeWebGPUFish`), drops
 * chalky 0.54 clamping on scaled flanks into `[0.24, 0.38]`, and gives fins
 * sleek `[0.18, 0.34]` sheen.
 */
export function evaluateWebGPUFishRoughness(
  baseRoughness: number,
  isEye: boolean,
  isFin: boolean,
): number {
  if (!Number.isFinite(baseRoughness)) return 0.34
  const r = Math.max(0.04, Math.min(1, baseRoughness))
  if (isEye) {
    return Math.max(WEBGPU_FISH_EYE_ROUGHNESS_RANGE[0], Math.min(WEBGPU_FISH_EYE_ROUGHNESS_RANGE[1], r))
  }
  if (isFin) {
    return Math.max(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[0], Math.min(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[1], r * 0.55))
  }
  const skinT = Math.max(0, Math.min(1, (r - 0.09) / (0.23 - 0.09)))
  const skin = skinT * skinT * (3 - 2 * skinT)
  const wetFlank = Math.max(
    WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[0],
    Math.min(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[1], r * 0.56),
  )
  return r + (wetFlank - r) * skin
}

/**
 * Upgrades fish surface shading exclusively on WebGPU (`AQ-70.8.4`):
 * - Replaces the chalky `0.54` roughness floor with wet mucus over scales (`0.24–0.38`).
 * - Adds delicate backlit translucent fin-margin transmission across all roster species.
 * - Adds subtle dorsal LED water-shimmer coupled to `uCausticTime` (freezes on pause/reduced-motion).
 */
export function shadeWebGPUFish(
  node: MeshStandardNodeMaterial,
  inputs: SurfaceInputs,
  color: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  alpha: Node<'float'>,
  emission: Node<'vec3'>,
): Node<'vec3'> {
  const isEye = Boolean(node.defines?.FISH_EYE)
  const isFin = Boolean(node.defines?.FISH_FIN)
  const skin = isEye ? float(0) : smoothstep(0.09, 0.23, materialRoughness)

  if (isEye) {
    node.roughnessNode = materialRoughness.clamp(
      WEBGPU_FISH_EYE_ROUGHNESS_RANGE[0],
      WEBGPU_FISH_EYE_ROUGHNESS_RANGE[1],
    )
  } else if (isFin) {
    node.roughnessNode = materialRoughness
      .mul(0.55)
      .clamp(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[0], WEBGPU_FISH_FIN_ROUGHNESS_RANGE[1])
  } else {
    const wetFlank = materialRoughness
      .mul(0.56)
      .clamp(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[0], WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[1])
    node.roughnessNode = mix(materialRoughness, wetFlank, skin)
  }

  // Natural sand-bounce fill beneath the belly + delicate backlit translucent fin transmission.
  const below = up.negate().max(0)
  const bounce = below.mul(0.38).add(0.08)
  const sandBounceTint = mix(vec3(1.0, 1.0, 1.0), vec3(0.84, 0.96, 1.06), below.mul(0.75))
  const sun = smoothstep(-0.18, 0.62, up)

  let nextEmission = emission
  if (isEye) {
    // Crisp wet corneal catchlight from overhead reef LEDs + subtle aqueous lens rim.
    const corneaCatch = vec3(0.78, 0.90, 1.0).mul(
      smoothstep(0.28, 0.88, up).mul(0.22).add(rim.pow(3.6).mul(0.24)),
    )
    nextEmission = nextEmission.add(corneaCatch)
  } else if (isFin) {
    const finBacklight = bounce.add(0.28).add(below.mul(0.24)).add(rim.pow(1.65).mul(0.32)).add(sun.mul(0.12))
    const aquaRim = vec3(0.22, 0.36, 0.46).mul(rim.pow(2.4)).mul(sun.mul(0.55).add(0.45)).mul(0.24)
    nextEmission = nextEmission.add(color.mul(sandBounceTint).mul(skin).mul(finBacklight)).add(aquaRim)
  } else {
    // Subtle wet mucus grazing catchlight along arched dorsal & flank silhouettes.
    const wetRim = vec3(0.56, 0.74, 0.88).mul(rim.pow(3.0)).mul(sun.mul(0.65).add(0.35)).mul(skin).mul(0.16)
    nextEmission = nextEmission.add(color.mul(sandBounceTint).mul(skin).mul(bounce)).add(wetRim)
  }

  // Subtle living dorsal water-shimmer across sunlit fish backs (freezes cleanly with uCausticTime).
  if (!isEye && inputs.caustics) {
    const t = reference('value', 'float', inputs.caustics.uCausticTime)
    const p = positionWorld
    const shimmerA = p.x.mul(5.8).add(p.z.mul(4.3)).add(t.mul(1.85)).sin()
    const shimmerB = p.x.mul(9.2).sub(p.z.mul(6.7)).sub(t.mul(2.35)).cos()
    const dapple = smoothstep(0.28, 0.92, shimmerA.mul(shimmerB).mul(0.5).add(0.5))
    const dorsalMask = smoothstep(0.22, 0.86, up).mul(skin)
    nextEmission = nextEmission.add(color.mul(vec3(0.92, 1.02, 1.08)).mul(dapple).mul(dorsalMask).mul(0.20))
  }

  if (node.defines?.CARDINAL_FIN) {
    const finAlpha = alpha.mul(2.15).min(0.78)
    node.opacityNode = finAlpha
    nextEmission = nextEmission.add(vec3(0.24, 0.28, 0.32).mul(finAlpha))
  }

  return nextEmission
}
