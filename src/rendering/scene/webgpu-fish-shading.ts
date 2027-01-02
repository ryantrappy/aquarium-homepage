import { MeshPhysicalNodeMaterial, type MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import {
  float, materialRoughness, mix, normalMap, positionGeometry, smoothstep, texture, vec2, vec3,
} from 'three/tsl'
import type { SurfaceInputs } from './surface-inputs'
import { isRioNegroSpeciesId } from '../../lib/rio-negro-species'
import { RIO_NEGRO_SCALE_RELIEF } from './rio-negro-species-polish'
import { applyWebGPUFishFinOptics } from './webgpu-fish-fins'
import { reefCornealLight } from './webgpu-fish-cornea'

// These atlases pack a glossy cornea and a satin flank into the same mesh.
// Their embossed scales have much steeper normals than the studio models.
// Keep the texture UVs and handedness. Values are fractions of the original relief.
const scaleRelief: Readonly<Record<string, number>> = {
  'blue-green-chromis': .24,
  'mandarin-dragonet': .35,
  'mccoskers-flasher-wrasse': .24,
  'lyretail-anthias': .24,
  'flame-angelfish': .20,
  'six-line-wrasse': .24,
  'copperband-butterflyfish': .22,
  firefish: .35,
  'yellow-watchman-goby': .35,
  'tailspot-blenny': .35,
  'desjardins-sailfin-tang': .22,
  'ocellaris-clownfish': .35,
  ...RIO_NEGRO_SCALE_RELIEF,
}

/** Target wet-mucus flank roughness range replacing the legacy 0.54 matte chalk floor. */
export const WEBGPU_FISH_EYE_ROUGHNESS_RANGE = Object.freeze([0.04, 0.14] as const)
export const WEBGPU_FISH_SKIN_ROUGHNESS_RANGE = Object.freeze([0.24, 0.38] as const)
export const WEBGPU_FISH_FIN_ROUGHNESS_RANGE = Object.freeze([0.18, 0.34] as const)

/**
 * Pure TypeScript mirror of the default roughness response for fish without calibrated maps.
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
 * Upgrades fish surface shading exclusively on WebGPU (`AQ-70.8.4` / `AQ-72`):
 * - Preserves calibrated roughness maps and otherwise uses the default wet flank response.
 * - Applies species-authentic translucent rayed pectoral, dorsal, anal, and caudal fin
 *   optics plus restrained view-angle guanine iridescence (`webgpu-fish-fins.ts`).
 * - Leaves dorsal water caustics to the shared wave-coupled caustic field (`webgpu-caustics.ts`).
 */
export function shadeWebGPUFish(
  node: MeshStandardNodeMaterial,
  inputs: SurfaceInputs,
  color: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  alpha: Node<'float'>,
  emission: Node<'vec3'>,
  speciesId?: string,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const isEye = Boolean(node.defines?.FISH_EYE)
  const isFin = Boolean(node.defines?.FISH_FIN)
  const skin = isEye ? float(0) : smoothstep(0.09, 0.23, materialRoughness)
  const relief = speciesId && Object.hasOwn(scaleRelief, speciesId) ? scaleRelief[speciesId] : undefined
  // Subtle high-frequency biological scale/dermis micro-roughness breaks up smooth vinyl PBR sheen.
  const gp = positionGeometry
  const dermisGrain = gp.z.mul(112.0).add(gp.y.mul(96.0).sin().mul(1.9)).sin()
    .mul(gp.y.mul(122.0).sub(gp.z.mul(74.0)).cos()).mul(0.078)

  if (isEye) {
    node.roughnessNode = materialRoughness.clamp(
      WEBGPU_FISH_EYE_ROUGHNESS_RANGE[0],
      WEBGPU_FISH_EYE_ROUGHNESS_RANGE[1],
    )
  } else if (isFin) {
    node.roughnessNode = materialRoughness
      .mul(0.55)
      .clamp(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[0], WEBGPU_FISH_FIN_ROUGHNESS_RANGE[1])
  } else if (relief && node.roughnessMap) {
    node.roughnessNode = materialRoughness
    if (node instanceof MeshPhysicalNodeMaterial) {
      node.specularIntensityNode = mix(float(1), float(.65), skin).mul(node.specularIntensity)
    }
    if (node.normalMap) {
      // Three shares the material vectors during conversion. Keep the source
      // scales intact so a second conversion cannot attenuate them again.
      const scale = vec2(node.normalScale).mul(mix(float(1), float(relief), skin))
      node.normalNode = normalMap(texture(node.normalMap), scale)
      if (node instanceof MeshPhysicalNodeMaterial && node.clearcoatNormalMap === node.normalMap) {
        node.clearcoatNormalNode = node.normalNode
      }
    }
  } else {
    const wetFlank = materialRoughness
      .mul(0.56)
      .add(dermisGrain)
      .clamp(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[0], WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[1])
    node.roughnessNode = mix(materialRoughness, wetFlank, skin)
  }

  // Natural sand-bounce fill beneath the belly + delicate wet-mucus grazing catchlight.
  // Rio Negro blackwater species receive warm quartz-sand bounce & golden canopy rim instead of marine cyan.
  const isRioNegro = Boolean(speciesId && isRioNegroSpeciesId(speciesId))
  const below = up.negate().max(0)
  const bounce = below.mul(0.22).add(0.03)
  const sandBounceTint = isRioNegro
    ? mix(vec3(1.0, 0.96, 0.88), vec3(1.10, 0.92, 0.64), below.mul(0.75))
    : mix(vec3(1.0, 1.0, 1.0), vec3(0.84, 0.96, 1.06), below.mul(0.75))
  const sun = smoothstep(-0.18, 0.62, up)

  let nextColor = color
  let nextEmission = emission
  if (isEye) {
    // Crisp wet corneal catchlight from overhead canopy / reef LEDs + subtle aqueous lens rim.
    const corneaTint = isRioNegro ? vec3(1.0, 0.88, 0.64) : vec3(0.78, 0.90, 1.0)
    const corneaCatch = corneaTint.mul(
      smoothstep(0.28, 0.88, up).mul(0.22).add(rim.pow(3.6).mul(0.24)),
    )
    nextEmission = nextEmission.add(corneaCatch)
  } else if (!isFin) {
    // Subtle wet mucus grazing catchlight + crisp upper-flank overhead highlight.
    const rimTint = isRioNegro ? vec3(0.94, 0.70, 0.36) : vec3(0.62, 0.80, 0.94)
    const wetRim = rimTint.mul(rim.pow(2.8)).mul(sun.mul(0.68).add(0.32)).mul(skin).mul(isRioNegro ? 0.14 : 0.18)
    const dorsalWet = rimTint.mul(smoothstep(0.38, 0.88, up)).mul(rim.pow(1.8).mul(0.65).add(0.35)).mul(skin).mul(isRioNegro ? 0.05 : 0.07)
    nextEmission = nextEmission.add(color.mul(sandBounceTint).mul(skin).mul(bounce)).add(wetRim).add(dorsalWet)
  }

  // Apply species-accurate translucent rayed fin optics & guanine iridescence (AQ-72).
  if (inputs.fish) {
    const finned = applyWebGPUFishFinOptics(
      node,
      inputs.fish,
      speciesId,
      isEye,
      isFin,
      nextColor,
      up,
      below,
      sun,
      rim,
      skin,
      alpha,
      sandBounceTint,
      nextEmission,
    )
    nextColor = finned.color
    nextEmission = finned.emission
  } else if (isFin && node.defines?.CARDINAL_FIN) {
    const finAlpha = alpha.mul(2.15).min(0.78)
    node.opacityNode = finAlpha
    nextEmission = nextEmission.add(vec3(0.24, 0.28, 0.32).mul(finAlpha))
  }

  const cornea = reefCornealLight(node, speciesId, color)
  return { color: nextColor, emission: cornea ? nextEmission.add(cornea) : nextEmission }
}
