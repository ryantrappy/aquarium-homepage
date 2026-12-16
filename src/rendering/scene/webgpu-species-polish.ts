import {
  Mesh,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl'

export const POLISHED_FISH_SPECIES = new Set<string>([
  'snowflake-moray-eel',
  'yellow-watchman-goby',
  'desjardins-sailfin-tang',
  'copperband-butterflyfish',
  'flame-angelfish',
  'royal-gramma',
  'six-line-wrasse',
])

export type PolishedFishSpeciesId =
  | 'snowflake-moray-eel'
  | 'yellow-watchman-goby'
  | 'desjardins-sailfin-tang'
  | 'copperband-butterflyfish'
  | 'flame-angelfish'
  | 'royal-gramma'
  | 'six-line-wrasse'

const speciesByMaterial = new WeakMap<Material, PolishedFishSpeciesId>()

/**
 * Pure TypeScript contrast-curve helper used by unit tests to verify the
 * species-specific tonal grading for Sailfin Tang, Moray Eel, and Watchman Goby.
 */
export function evaluateSpeciesContrastCurve(value: number, gamma: number, scale = 1): number {
  if (!Number.isFinite(value) || !Number.isFinite(gamma) || !Number.isFinite(scale)) return 0
  const clamped = Math.max(0, Math.min(1, value))
  return Math.max(0, Math.min(1.5, Math.pow(clamped, gamma) * scale))
}

/**
 * Tags template fish meshes during `gpu.prepareFish(id, model.scene)` so cloned
 * fish instances inherit their species ID cleanly across `SkeletonUtils.clone`.
 */
export function tagWebGPUFishSpecies(speciesId: string, root: Object3D): void {
  if (!POLISHED_FISH_SPECIES.has(speciesId)) return
  root.traverse(object => {
    if (object instanceof Mesh) {
      object.userData.webgpuFishSpecies = speciesId
    }
  })
}

/**
 * Registers cloned fish instance materials with their species ID during `gpu.prepare(model)`.
 */
export function registerWebGPUFishSpecies(object: Object3D): void {
  if (!(object instanceof Mesh)) return
  const id = object.userData.webgpuFishSpecies
  if (typeof id !== 'string' || !POLISHED_FISH_SPECIES.has(id)) return
  const mats = Array.isArray(object.material) ? object.material : [object.material]
  for (const mat of mats) {
    speciesByMaterial.set(mat, id as PolishedFishSpeciesId)
  }
}

export function getWebGPUFishSpecies(material?: Material): PolishedFishSpeciesId | undefined {
  return material ? speciesByMaterial.get(material) : undefined
}

/**
 * Applies species-specific WebGPU photorealism polish (`AQ-70.10.1`):
 * - Snowflake Moray Eel: glossy wet skin, crisp dark snowflake rosettes, golden eye warmth.
 * - Yellow Watchman Goby: olive-ochre dorsal banding & delicate iridescent pearlescent cheek spots.
 * - Desjardins' Sailfin Tang: balanced underwater tonal depth & subtle dorsal counter-shading (no paper cutout).
 * - Copperband, Flame Angel, Royal Gramma, Six-Line Wrasse: enriched underwater pigment & glossy sheen.
 */
export function applyWebGPUSpeciesPolish(
  node: MeshStandardNodeMaterial,
  species: PolishedFishSpeciesId,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const isEye = Boolean(node.defines?.FISH_EYE)
  const isFin = Boolean(node.defines?.FISH_FIN)
  const sun = smoothstep(-0.25, 0.65, up)
  const p = positionGeometry

  if (species === 'snowflake-moray-eel') {
    if (isEye) {
      // Vivid bright golden-amber moray iris catchlight.
      node.roughnessNode = float(0.06)
      return {
        color: mix(baseColor, vec3(1.0, 0.78, 0.14), 0.45),
        emission: emission.add(vec3(0.45, 0.34, 0.05).mul(rim.mul(0.5).add(0.5))),
      }
    }
    // Snowflake Moray (Echidna nebulosa) uses a single authored material (`Mat_SnowflakeMorayEel`)
    // without body-flex (`inputs.fish` is undefined). Preserve the authored pink inner mouth and
    // bright yellow iris while sharpening crisp charcoal snowflake rosettes and golden-ochre cores
    // across warm creamy-ivory wet skin.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const mouthMask = smoothstep(0.06, 0.18, baseColor.r.sub(baseColor.g))
    const irisMask = smoothstep(0.12, 0.30, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const skinMask = mouthMask.oneMinus().mul(irisMask.oneMinus())

    const ang = p.x.mul(54.0)
    const vert = p.y.mul(46.0)
    const len = p.z.mul(24.0)
    const primary = len.add(vert.sin().mul(1.7)).add(ang.cos().mul(1.4)).sin()
      .mul(vert.sub(ang.mul(0.8)).cos())
    const dendrite = p.z.mul(52.0).sin().mul(p.x.mul(96.0).cos()).mul(p.y.mul(84.0).sin())
    const field = primary.mul(0.55).add(0.45).add(dendrite.mul(0.26))
    const rosette = smoothstep(0.56, 0.78, field)
    const goldSpeck = smoothstep(0.79, 0.93, field)

    const creamySkin = baseColor.pow(vec3(1.12)).mul(vec3(1.06, 0.99, 0.84))
    const darkBlotch = vec3(0.025, 0.024, 0.028)
    const goldCenter = vec3(0.96, 0.74, 0.18)
    const spotted = mix(creamySkin, darkBlotch, rosette.mul(smoothstep(0.16, 0.52, luma)).mul(0.86))
    const skinColor = mix(spotted, goldCenter, goldSpeck.mul(0.55))

    const mouthColor = baseColor.mul(vec3(1.04, 0.88, 0.86))
    const irisColor = mix(baseColor, vec3(1.0, 0.82, 0.16), 0.55)
    let color = mix(baseColor, skinColor, skinMask)
    color = mix(color, mouthColor, mouthMask)
    color = mix(color, irisColor, irisMask).mul(sun.mul(0.20).add(0.80))

    node.roughnessNode = mix(float(0.18), float(0.06), irisMask)
    const wetSheen = vec3(0.68, 0.76, 0.74).mul(rim.pow(2.5)).mul(sun.mul(0.55).add(0.45)).mul(skinMask).mul(0.18)
    const irisGlow = vec3(0.58, 0.44, 0.06).mul(irisMask).mul(0.55)
    return { color, emission: emission.add(wetSheen).add(irisGlow) }
  }

  if (species === 'yellow-watchman-goby') {
    if (isEye) return { color: baseColor, emission }
    if (isFin) {
      // Soft semi-translucent pale amber-cream pectoral/dorsal fins.
      node.roughnessNode = float(0.20)
      const finColor = baseColor.mul(vec3(1.0, 0.92, 0.70))
      const finGlow = finColor.mul(rim.pow(1.9)).mul(0.24)
      return { color: finColor, emission: emission.add(finGlow) }
    }
    // Cryptocentrus cinctus: warm golden-mustard body with 4-5 muted olive-ochre vertical dorsal saddles
    // and delicate iridescent ice-blue cheek/flank flecks.
    const saddleWave = p.z.mul(12.5).add(p.y.mul(6.0).sin().mul(0.55)).sin().mul(0.5).add(0.5)
    const dorsalMask = smoothstep(-0.05, 0.68, up)
    const warmBody = baseColor.mul(vec3(0.98, 0.88, 0.56))
    const oliveSaddle = baseColor.mul(vec3(0.58, 0.56, 0.34))
    let color = mix(warmBody, oliveSaddle, dorsalMask.mul(saddleWave.mul(0.68).add(0.22)))

    // Crisp pale-blue pearlescent micro-spots along the cheek & upper flank.
    const dotSignal = p.z.mul(78.0).sin().mul(p.y.mul(84.0).cos()).mul(p.x.mul(62.0).sin())
    const pearlescentDot = smoothstep(0.58, 0.85, dotSignal).mul(smoothstep(-0.30, 0.25, up))
    color = mix(color, vec3(0.64, 0.92, 1.0), pearlescentDot.mul(0.48))
    node.roughnessNode = float(0.26)
    const sheen = vec3(0.46, 0.76, 0.88).mul(pearlescentDot.mul(0.24).add(rim.pow(2.6).mul(0.12)))
    return { color, emission: emission.add(sheen) }
  }

  if (species === 'desjardins-sailfin-tang') {
    if (isEye) return { color: baseColor, emission }
    // Calm paper-bright cutout exposure into grounded, high-contrast underwater velvet bars & golden flecks.
    const grounded = baseColor.pow(vec3(1.26)).mul(vec3(0.84, 0.83, 0.79))
    const counterShade = mix(vec3(0.86, 0.89, 0.96), vec3(0.78, 0.76, 0.72), smoothstep(0.25, 0.85, up))
    const color = grounded.mul(counterShade)
    node.roughnessNode = float(isFin ? 0.26 : 0.32)
    const finGlow = isFin ? color.mul(rim.pow(1.9)).mul(0.22) : vec3(0.36, 0.50, 0.62).mul(rim.pow(3.0)).mul(0.10)
    return { color, emission: emission.mul(0.68).add(finGlow) }
  }

  if (species === 'copperband-butterflyfish') {
    if (isEye) return { color: baseColor, emission }
    // Warm copper-amber vertical bars against cool pearlescent-silver wet scales.
    const warmBand = smoothstep(0.12, 0.42, baseColor.r.sub(baseColor.b))
    const silverFlank = baseColor.mul(vec3(0.86, 0.90, 0.95))
    const copperBar = baseColor.pow(vec3(1.14)).mul(vec3(1.06, 0.90, 0.74))
    const color = mix(silverFlank, copperBar, warmBand)
    node.roughnessNode = float(isFin ? 0.22 : 0.26)
    const pearl = vec3(0.55, 0.72, 0.86).mul(rim.pow(2.6)).mul(warmBand.oneMinus()).mul(0.16)
    return { color, emission: emission.add(pearl) }
  }

  if (species === 'flame-angelfish') {
    if (isEye) return { color: baseColor, emission }
    // Deep fiery vermilion velvet flank with glossy charcoal bars & cobalt fin accents.
    const color = baseColor.pow(vec3(1.15)).mul(vec3(1.08, 0.86, 0.78))
    node.roughnessNode = float(isFin ? 0.24 : 0.28)
    const velvet = vec3(0.95, 0.28, 0.14).mul(rim.pow(2.4)).mul(0.18)
    return { color, emission: emission.add(velvet) }
  }

  // Royal Gramma & Six-Line Wrasse: rich velvety bi-color iridescence & sleek wet sheen.
  if (isEye) return { color: baseColor, emission }
  const color = baseColor.pow(vec3(1.12)).mul(vec3(1.02, 0.98, 1.04))
  node.roughnessNode = float(isFin ? 0.22 : 0.26)
  const irid = color.mul(rim.pow(2.2)).mul(0.20)
  return { color, emission: emission.add(irid) }
}
