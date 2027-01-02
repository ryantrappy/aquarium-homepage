import {
  Mesh,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { float, materialRoughness, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl'
import { isRioNegroSpeciesId, type RioNegroSpeciesId } from '../../lib/rio-negro-species'
import { CLOWNFISH_ORANGE } from './fish-flex-material'
import {
  RIO_NEGRO_POLISHED_SPECIES,
  applyRioNegroSpeciesPolish,
} from './rio-negro-species-polish'

export const POLISHED_FISH_SPECIES = new Set<string>([
  'ocellaris-clownfish',
  'yellow-tang',
  'blue-tang',
  'snowflake-moray-eel',
  'yellow-watchman-goby',
  'desjardins-sailfin-tang',
  'copperband-butterflyfish',
  'flame-angelfish',
  'mandarin-dragonet',
  'lyretail-anthias',
  'royal-gramma',
  'banggai-cardinalfish',
  'six-line-wrasse',
  'flagtail-grouper',
  'spotted-garden-eel',
  'blue-green-chromis',
  'firefish',
  'mccoskers-flasher-wrasse',
  'tailspot-blenny',
  'longnose-hawkfish',
  ...RIO_NEGRO_POLISHED_SPECIES,
])

export type PolishedFishSpeciesId =
  | 'ocellaris-clownfish'
  | 'yellow-tang'
  | 'blue-tang'
  | 'snowflake-moray-eel'
  | 'yellow-watchman-goby'
  | 'desjardins-sailfin-tang'
  | 'copperband-butterflyfish'
  | 'flame-angelfish'
  | 'mandarin-dragonet'
  | 'lyretail-anthias'
  | 'royal-gramma'
  | 'banggai-cardinalfish'
  | 'six-line-wrasse'
  | 'flagtail-grouper'
  | 'spotted-garden-eel'
  | 'blue-green-chromis'
  | 'firefish'
  | 'mccoskers-flasher-wrasse'
  | 'tailspot-blenny'
  | 'longnose-hawkfish'
  | RioNegroSpeciesId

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
  if (isRioNegroSpeciesId(species)) {
    return applyRioNegroSpeciesPolish(node, species, baseColor, up, rim, emission)
  }
  const isEye = Boolean(node.defines?.FISH_EYE)
  const isFin = Boolean(node.defines?.FISH_FIN)
  const sun = smoothstep(-0.25, 0.65, up)
  const below = up.negate().max(0)
  const p = positionGeometry

  if (species === 'ocellaris-clownfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.96, 0.80, 0.36).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))),
      }
    }
    // Match the WebGL pigment mask with delicate velvety scale micro-variation so white/orange
    // bars avoid a glossy vinyl-sticker look while preserving exact bounce emission.
    const orange = smoothstep(0.08, 0.32, baseColor.r.sub(baseColor.g))
    const scaleMicro = p.z.mul(152.0).add(p.y.mul(128.0)).sin().mul(p.y.mul(142.0).sub(p.z.mul(96.0)).cos()).mul(0.028)
    const pigment = baseColor.mul(vec3(...CLOWNFISH_ORANGE)).mul(float(1.0).add(scaleMicro))
    return { color: mix(baseColor.mul(float(1.0).add(scaleMicro.mul(0.55))), pigment, orange), emission }
  }

  if (species === 'yellow-tang') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.86, 0.90, 0.96).mul(sun.mul(0.20).add(rim.pow(3.4).mul(0.24)))),
      }
    }
    // Zebrasoma flavescens: counter 16,000K blue-cyan shadow shift while adding fine leathery
    // surgeonfish skin micro-texture, subtle recessed ivory caudal scalpel blade,
    // and luminous backlit translucency along thin dorsal/anal/caudal membranes.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const yellowMask = smoothstep(0.08, 0.34, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const leatherGrain = p.z.mul(154.0).add(p.y.mul(126.0).sin().mul(1.8)).sin()
      .mul(p.y.mul(138.0).sub(p.z.mul(94.0)).cos()).mul(0.056)
    const canary = baseColor.pow(vec3(0.96, 1.02, 1.18)).mul(vec3(1.16, 1.01, 0.72))
      .mul(float(1.0).add(leatherGrain))
    // Slender recessed ivory caudal scalpel ridge (crisp narrow groove instead of a flat painted smudge).
    const scalpelGroove = smoothstep(-0.61, -0.55, p.z).mul(smoothstep(-0.42, -0.48, p.z))
      .mul(smoothstep(0.026, 0.010, p.y.abs()))
      .mul(smoothstep(0.03, 0.08, p.x.abs()))
    const scalpelRidge = smoothstep(-0.59, -0.54, p.z).mul(smoothstep(-0.44, -0.49, p.z))
      .mul(smoothstep(0.014, 0.004, p.y.abs()))
      .mul(smoothstep(0.03, 0.08, p.x.abs()))
    let color = mix(baseColor, canary, yellowMask)
    color = color.mul(scalpelGroove.mul(-0.22).add(1.0))
    color = mix(color, vec3(0.96, 0.94, 0.84), scalpelRidge.mul(0.68))
    if (isFin) node.roughnessNode = float(0.20)
    // Warm golden subsurface scattering in shadow + luminous thin-margin fin translucency.
    const warmSss = vec3(0.98, 0.78, 0.14).mul(sun.oneMinus().mul(0.18).add(below.mul(0.14))).mul(yellowMask)
    const finRim = mix(vec3(1.0, 0.92, 0.34), vec3(1.0, 0.92, 0.84), rim.pow(1.3).mul(0.50))
      .mul(rim.pow(1.65)).mul(isFin ? 0.44 : 0.24).mul(yellowMask)
    const pearlescentEyeRing = vec3(0.85, 0.92, 0.96).mul(smoothstep(0.45, 0.85, luma)).mul(rim.pow(3.2)).mul(0.07)
    return { color, emission: emission.add(warmSss).add(finRim).add(pearlescentEyeRing) }
  }

  if (species === 'blue-tang') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.84, 0.92, 1.0).mul(sun.mul(0.20).add(rim.pow(3.4).mul(0.24)))),
      }
    }
    // Paracanthurus hepatus: velvety micro-textured cobalt skin (eliminating painted-vinyl sheen),
    // crisp jet-black palette transitions, glossy cornea, and translucent backlit yellow caudal wedge.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const blueMask = smoothstep(0.09, 0.32, baseColor.b.sub(baseColor.r))
    const tailMask = smoothstep(0.12, 0.36, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const darkPaletteMask = smoothstep(0.11, 0.24, luma).oneMinus().mul(blueMask.oneMinus()).mul(tailMask.oneMinus())
    const eyeCornea = smoothstep(0.07, 0.14, materialRoughness).oneMinus()
    const velvetGrain = p.z.mul(162.0).add(p.y.mul(148.0)).sin()
      .mul(p.y.mul(132.0).sub(p.z.mul(104.0)).cos()).mul(0.082)

    const satinTarget = mix(
      materialRoughness.add(velvetGrain).clamp(0.58, 0.82),
      float(0.74),
      tailMask.max(darkPaletteMask.mul(0.90)),
    )
    node.roughnessNode = isFin
      ? materialRoughness.clamp(0.26, 0.46)
      : mix(satinTarget, float(0.05), eyeCornea)

    const cobaltBody = baseColor.pow(vec3(1.04, 0.99, 0.93)).mul(vec3(0.88, 1.03, 1.13))
      .mul(float(1.0).add(velvetGrain.mul(0.55)))
    const canaryTail = baseColor.pow(vec3(0.95, 1.01, 1.22)).mul(vec3(1.16, 1.03, 0.64))
    const deepVelvet = baseColor.pow(vec3(1.28)).mul(vec3(0.74, 0.75, 0.80))
    let color = mix(baseColor, cobaltBody, blueMask)
    color = mix(color, canaryTail, tailMask)
    color = mix(color, deepVelvet, darkPaletteMask)

    const bellyBounce = vec3(0.08, 0.34, 0.72).mul(below.mul(0.24).add(sun.oneMinus().mul(0.07))).mul(blueMask)
    const cobaltSheen = vec3(0.22, 0.58, 0.96).mul(rim.pow(3.0)).mul(blueMask).mul(0.15)
    // Sunlit fibrous translucency along the thin yellow caudal trailing edge.
    const tailGlow = vec3(1.0, 0.86, 0.24).mul(rim.pow(2.0).mul(0.24).add(sun.mul(0.10)).add(below.mul(0.06))).mul(tailMask)
    return { color, emission: emission.add(bellyBounce).add(cobaltSheen).add(tailGlow) }
  }

  if (species === 'snowflake-moray-eel') {
    if (isEye) {
      // Vivid bright golden-amber moray iris catchlight.
      node.roughnessNode = float(0.06)
      return {
        color: mix(baseColor, vec3(1.0, 0.78, 0.14), 0.45),
        emission: emission.add(vec3(0.45, 0.34, 0.05).mul(rim.mul(0.5).add(0.5))),
      }
    }
    // Snowflake Moray (Echidna nebulosa) uses a single authored Cycles-baked material
    // (`Mat_SnowflakeMorayEel`) with authentic dendritic black-and-gold rosettes, creamy-ivory
    // flanks, pink inner mouth mucosa, and bright golden iris. Enhance contrast directly on the
    // authored Cycles bake (zero procedural plaid overlay!) while giving wet mucus sheen & eye glint.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const mouthMask = smoothstep(0.06, 0.16, baseColor.r.sub(baseColor.g)).mul(smoothstep(0.45, 0.15, luma))
    const goldMask = smoothstep(0.14, 0.34, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const irisMask = goldMask.mul(smoothstep(0.32, 0.52, luma))
    const darkRosetteMask = smoothstep(0.34, 0.12, luma).mul(mouthMask.oneMinus())
    const ivoryMask = smoothstep(0.42, 0.68, luma).mul(goldMask.oneMinus())

    const crispIvory = baseColor.mul(vec3(1.06, 1.02, 0.90))
    const crispRosette = baseColor.pow(vec3(1.38)).mul(vec3(0.62, 0.60, 0.64))
    const richGold = baseColor.pow(vec3(0.95, 1.02, 1.24)).mul(vec3(1.18, 1.02, 0.56))
    const mouthColor = baseColor.mul(vec3(1.12, 0.86, 0.88))

    let color = mix(baseColor, crispIvory, ivoryMask)
    color = mix(color, crispRosette, darkRosetteMask)
    color = mix(color, richGold, goldMask)
    color = mix(color, mouthColor, mouthMask).mul(sun.mul(0.18).add(0.84))

    node.roughnessNode = mix(float(0.22), float(0.05), irisMask)
    const wetSheen = vec3(0.74, 0.82, 0.84).mul(rim.pow(2.4)).mul(sun.mul(0.55).add(0.45)).mul(mouthMask.oneMinus()).mul(0.18)
    const irisGlow = vec3(0.72, 0.54, 0.08).mul(irisMask).mul(0.42)
    return { color, emission: emission.add(wetSheen).add(irisGlow) }
  }

  if (species === 'yellow-watchman-goby') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.96, 0.90, 0.36).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-192 Cryptocentrus cinctus: preserve authored golden-mustard scales and
    // electric ice-blue cheek/dorsal dots verbatim while countering 16,000K blue shift.
    const goldMask = smoothstep(0.08, 0.34, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const blueSpotMask = smoothstep(0.04, 0.22, baseColor.b.sub(baseColor.r))
    let color = mix(baseColor, baseColor.pow(vec3(0.96, 1.01, 1.16)).mul(vec3(1.14, 1.04, 0.74)), goldMask)
    color = mix(color, baseColor.mul(vec3(0.84, 1.08, 1.24)), blueSpotMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.42, 0.60)
    const warmBounce = vec3(0.94, 0.78, 0.16).mul(sun.oneMinus().mul(0.16).add(below.mul(0.18))).mul(goldMask)
    const spotSparkle = vec3(0.46, 0.88, 1.0).mul(rim.pow(1.8).mul(0.24).add(0.16)).mul(blueSpotMask)
    return { color, emission: emission.add(warmBounce).add(spotSparkle) }
  }

  if (species === 'desjardins-sailfin-tang') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.84, 0.92, 1.0).mul(sun.mul(0.24).add(rim.pow(3.2).mul(0.28)))),
      }
    }
    // Original AQ-168 studio-profile Zebrasoma desjardinii: preserve authored ORM glossy
    // eye cornea (~0.11) and velvety matte-satin surgeonfish skin/sail fins verbatim via
    // materialRoughness while gently enriching warm golden-amber vertical stripes & belly dots.
    const warmStripe = smoothstep(0.07, 0.28, baseColor.r.sub(baseColor.b))
    const goldenLift = baseColor.pow(vec3(0.98, 1.01, 1.12)).mul(vec3(1.10, 1.03, 0.86))
    const color = mix(baseColor, goldenLift, warmStripe)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.48, 0.66)
    const warmBounce = vec3(0.76, 0.56, 0.18).mul(below.mul(0.14).add(sun.oneMinus().mul(0.06))).mul(warmStripe)
    const marineWrap = vec3(0.16, 0.42, 0.60).mul(rim.pow(2.6).mul(0.12).add(below.mul(0.08)))
    const finGlow = isFin ? color.mul(rim.pow(2.1)).mul(0.16) : vec3(0.0)
    return { color, emission: emission.add(warmBounce).add(marineWrap).add(finGlow) }
  }

  if (species === 'copperband-butterflyfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.86, 0.92, 1.0).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-169 Chelmon rostratus: preserve authored ORM glossy eye cornea (~0.10),
    // luminous pearlescent-white scales, jet-black dorsal ocellus, and warm copper-amber bars.
    const warmBand = smoothstep(0.10, 0.36, baseColor.r.sub(baseColor.b))
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const silverMask = smoothstep(0.45, 0.72, luma).mul(warmBand.oneMinus())
    const silverFlank = baseColor.mul(vec3(0.96, 0.99, 1.03))
    const copperBar = baseColor.pow(vec3(0.98, 1.02, 1.14)).mul(vec3(1.12, 0.98, 0.76))
    const color = mix(mix(baseColor, silverFlank, silverMask), copperBar, warmBand)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.42, 0.62)
    const pearl = vec3(0.68, 0.84, 0.96).mul(rim.pow(2.4)).mul(silverMask).mul(0.16)
    const warmBounce = vec3(0.86, 0.56, 0.16).mul(below.mul(0.14).add(sun.oneMinus().mul(0.06))).mul(warmBand)
    return { color, emission: emission.add(pearl).add(warmBounce) }
  }

  if (species === 'flame-angelfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.96, 0.78, 0.36).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-169 Centropyge loricula: counter 16,000K blue shift on fiery vermilion-orange
    // flanks while preserving jet-black vertical bars, electric-cobalt rear fin rims, and glossy cornea.
    const flameMask = smoothstep(0.10, 0.36, baseColor.r.sub(baseColor.b))
    const cobaltRim = smoothstep(0.10, 0.32, baseColor.b.sub(baseColor.r))
    const fiery = baseColor.pow(vec3(0.96, 1.03, 1.16)).mul(vec3(1.14, 0.96, 0.76))
    const cobalt = baseColor.mul(vec3(0.92, 1.04, 1.18))
    let color = mix(baseColor, fiery, flameMask)
    color = mix(color, cobalt, cobaltRim)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.48, 0.66)
    const warmSss = vec3(0.96, 0.36, 0.08).mul(sun.oneMinus().mul(0.16).add(below.mul(0.14))).mul(flameMask)
    const cobaltGlow = vec3(0.24, 0.48, 1.0).mul(rim.pow(2.2).mul(0.24)).mul(cobaltRim)
    return { color, emission: emission.add(warmSss).add(cobaltGlow) }
  }

  if (species === 'mandarin-dragonet') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.96, 0.34, 0.24).mul(sun.mul(0.22).add(rim.pow(3.0).mul(0.28)))) }
    }
    // Original AQ-169 Synchiropus splendidus: scaleless satin psychedelic skin with structural
    // turquoise-cobalt iridescence, vivid orange labyrinth bands, and glossy crimson-ringed cornea.
    const warmOrange = smoothstep(0.08, 0.30, baseColor.r.sub(baseColor.b))
    const cyanBlue = smoothstep(0.06, 0.26, baseColor.b.max(baseColor.g).sub(baseColor.r))
    const vividOrange = baseColor.pow(vec3(0.96, 1.02, 1.16)).mul(vec3(1.16, 0.98, 0.74))
    const jewelCyan = baseColor.mul(vec3(0.90, 1.08, 1.14))
    let color = mix(baseColor, vividOrange, warmOrange)
    color = mix(color, jewelCyan, cyanBlue)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.44, 0.62)
    const structuralSheen = vec3(0.22, 0.78, 0.98).mul(rim.pow(2.2).mul(0.22).add(below.mul(0.10))).mul(cyanBlue)
    const orangeGlow = vec3(0.92, 0.44, 0.12).mul(sun.oneMinus().mul(0.14).add(below.mul(0.12))).mul(warmOrange)
    return { color, emission: emission.add(structuralSheen).add(orangeGlow) }
  }

  if (species === 'lyretail-anthias') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.86, 0.54, 0.98).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-169 Pseudanthias squamipinnis: warm coral-tangerine scales & lunate lyre tail
    // balanced under 16,000K reef light with shimmering violet eye ring & cheek stripe.
    const warmCoral = smoothstep(0.08, 0.30, baseColor.r.sub(baseColor.b))
    const violetCheek = smoothstep(0.06, 0.22, baseColor.b.sub(baseColor.g))
    const coralGold = baseColor.pow(vec3(0.96, 1.01, 1.14)).mul(vec3(1.14, 1.02, 0.80))
    const violet = baseColor.mul(vec3(1.06, 0.92, 1.18))
    let color = mix(baseColor, coralGold, warmCoral)
    color = mix(color, violet, violetCheek)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.46, 0.64)
    const sunlitCoral = vec3(0.98, 0.52, 0.18).mul(sun.oneMinus().mul(0.16).add(below.mul(0.14))).mul(warmCoral)
    const cheekIridescence = vec3(0.82, 0.46, 0.98).mul(rim.pow(2.0).mul(0.24)).mul(violetCheek)
    return { color, emission: emission.add(sunlitCoral).add(cheekIridescence) }
  }

  if (species === 'flagtail-grouper') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.95, 0.78, 0.32).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))),
      }
    }
    // Cephalopholis urodeta: rich vermilion-crimson anterior fading to deep wine-red posterior,
    // crisp white broomtail V-stripes preserved cleanly against 16,000K reef light.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const whiteMask = smoothstep(0.58, 0.82, luma)
    const warmRedMask = smoothstep(0.08, 0.32, baseColor.r.sub(baseColor.b))
    const enriched = baseColor.pow(vec3(1.06, 1.08, 1.12)).mul(vec3(1.16, 0.94, 0.90))
    const color = mix(mix(baseColor, enriched, warmRedMask), baseColor.mul(vec3(0.98, 1.0, 1.02)), whiteMask)
    // The eye shares the skin atlas. Preserve its lower mapped roughness
    // from shadeWebGPUFish instead of flattening the whole body to one value.
    const warmSss = vec3(0.86, 0.20, 0.12).mul(sun.oneMinus().mul(0.18).add(below.mul(0.14))).mul(warmRedMask)
    const wetRim = vec3(0.62, 0.76, 0.88).mul(rim.pow(2.8)).mul(isFin ? 0.10 : 0.05)
    return { color, emission: emission.add(warmSss).add(wetRim) }
  }

  if (species === 'royal-gramma') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.86, 0.88, 1.0).mul(sun.mul(0.18).add(rim.pow(3.2).mul(0.22)))) }
    }
    // Gramma loreto: preserve luminous royal purple-magenta anterior and warm sunshine-gold
    // posterior under 16,000K reef light with subtle reflective scale micro-glint.
    const yellowTailMask = smoothstep(0.10, 0.36, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const purpleFrontMask = smoothstep(0.08, 0.32, baseColor.r.min(baseColor.b).sub(baseColor.g))
    const scaleSparkle = p.z.mul(174.0).sin().mul(p.y.mul(158.0).cos()).mul(0.5).add(0.5)
    const scaleSpeckle = scaleSparkle.sub(0.5).mul(0.11)
    const scaleGlint = smoothstep(0.74, 0.96, scaleSparkle).mul(sun.mul(0.78).add(0.22)).mul(0.055)
    const magentaFront = baseColor.pow(vec3(1.02, 1.08, 0.98)).mul(vec3(1.12, 0.94, 1.10)).mul(float(1.0).add(scaleSpeckle))
    const goldBack = baseColor.pow(vec3(0.96, 1.02, 1.18)).mul(vec3(1.14, 1.01, 0.72)).mul(float(1.0).add(scaleSpeckle))
    let color = mix(baseColor, magentaFront, purpleFrontMask)
    color = mix(color, goldBack, yellowTailMask)
    // Restrained subsurface scatter lets the Royal Gramma inherit local reef overhang shadows
    // instead of glowing flatly against dark coral crevices (AQ-241).
    const warmSss = vec3(0.94, 0.70, 0.14).mul(sun.oneMinus().mul(0.055).add(below.mul(0.055))).mul(yellowTailMask)
    const magentaGlow = vec3(0.72, 0.22, 0.84).mul(rim.pow(2.4).mul(0.075).add(below.mul(0.035))).mul(purpleFrontMask)
    const tinyScaleRim = vec3(0.90, 0.86, 0.98).mul(scaleGlint)
    return { color, emission: emission.add(warmSss).add(magentaGlow).add(tinyScaleRim) }
  }

  if (species === 'banggai-cardinalfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.88, 0.94, 1.0).mul(sun.mul(0.20).add(rim.pow(3.2).mul(0.24)))) }
    }
    // Pterapogon kauderni: crisp jet-black vertical bars, luminous silvery-platinum scales,
    // and shimmering pearlescent white fin dots while preserving the mapped ORM roughness.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const silverMask = smoothstep(0.32, 0.68, luma)
    const darkBarMask = smoothstep(0.24, 0.08, luma)
    let color = mix(baseColor, baseColor.mul(vec3(0.98, 1.01, 1.06)), silverMask)
    color = mix(color, baseColor.pow(vec3(1.25)).mul(vec3(0.78, 0.80, 0.84)), darkBarMask)
    const pearlSheen = vec3(0.78, 0.88, 0.98).mul(rim.pow(2.2).mul(0.20).add(below.mul(0.10))).mul(silverMask)
    return { color, emission: emission.add(pearlSheen) }
  }

  if (species === 'spotted-garden-eel') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.98, 0.92, 0.18).mul(sun.mul(0.28).add(rim.pow(2.8).mul(0.32)))) }
    }
    // Original AQ-170 Heteroconger hassi: luminous bright warm ivory-cream skin reflecting bright
    // aragonite sand bounce underneath, crisp olive-black polka spots & 3 chocolate blotches,
    // vivid canary-yellow iris, and glossy cornea preserved via authored ORM materialRoughness.
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const eyeCornea = smoothstep(0.06, 0.14, materialRoughness).oneMinus()
    const yellowIris = smoothstep(0.16, 0.42, baseColor.r.min(baseColor.g).sub(baseColor.b)).mul(eyeCornea)
    const ivoryMask = smoothstep(0.34, 0.68, luma).mul(yellowIris.oneMinus())
    const darkSpotMask = smoothstep(0.26, 0.08, luma).mul(eyeCornea.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(1.18, 1.15, 1.06)), ivoryMask)
    color = mix(color, baseColor.pow(vec3(1.18)).mul(vec3(0.74, 0.76, 0.72)), darkSpotMask)
    color = mix(color, baseColor.mul(vec3(1.18, 1.12, 0.58)), yellowIris)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.46, 0.64)
    // Bright white aragonite sand directly underneath illuminates the slender ivory body evenly
    // so spots and lateral blotches read crisply even against the deep arch shadow behind them.
    const sandBounce = vec3(0.84, 0.82, 0.74).mul(below.mul(0.32).add(sun.oneMinus().mul(0.26)).add(0.14)).mul(ivoryMask)
    const wetSheen = vec3(0.78, 0.88, 0.94).mul(rim.pow(2.4)).mul(sun.mul(0.55).add(0.45)).mul(0.18)
    const irisCatch = vec3(0.98, 0.92, 0.16).mul(yellowIris).mul(0.42)
    return { color, emission: emission.add(sandBounce).add(wetSheen).add(irisCatch) }
  }

  if (species === 'blue-green-chromis') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.76, 0.96, 1.0).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-191 Chromis viridis: shimmering aqua-mint iridescent dorsal scales transitioning
    // to silvery-pearl belly, keeping the authored ORM cornea gloss and subtle dark axil intact.
    const aquaMask = smoothstep(0.02, 0.20, baseColor.g.max(baseColor.b).sub(baseColor.r))
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const silverMask = smoothstep(0.42, 0.72, luma).mul(aquaMask.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(0.88, 1.08, 1.08)), aquaMask)
    color = mix(color, baseColor.mul(vec3(0.96, 1.0, 1.04)), silverMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.42, 0.60)
    const guanineSheen = vec3(0.32, 0.90, 0.92).mul(rim.pow(2.0).mul(0.24).add(sun.mul(0.08))).mul(aquaMask)
    const pearlBounce = vec3(0.74, 0.88, 0.92).mul(below.mul(0.18)).mul(silverMask.max(aquaMask.mul(0.4)))
    return { color, emission: emission.add(guanineSheen).add(pearlBounce) }
  }

  if (species === 'firefish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.98, 0.94, 0.42).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-191 Nemateleotris magnifica: counter 16,000K blue shift on lemon-yellow snout
    // and fiery scarlet-orange rear while keeping the pearl-white forebody & black fin borders crisp.
    const yellowHead = smoothstep(0.10, 0.34, baseColor.r.min(baseColor.g).sub(baseColor.b))
    const fieryTail = smoothstep(0.12, 0.36, baseColor.r.sub(baseColor.g)).mul(yellowHead.oneMinus())
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const pearlFront = smoothstep(0.44, 0.72, luma).mul(yellowHead.oneMinus()).mul(fieryTail.oneMinus())
    let color = mix(baseColor, baseColor.pow(vec3(0.96, 1.0, 1.18)).mul(vec3(1.14, 1.06, 0.72)), yellowHead)
    color = mix(color, baseColor.pow(vec3(0.96, 1.04, 1.16)).mul(vec3(1.18, 0.94, 0.76)), fieryTail)
    color = mix(color, baseColor.mul(vec3(0.98, 0.99, 1.03)), pearlFront)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.44, 0.62)
    const scarletSss = vec3(0.98, 0.34, 0.12).mul(sun.oneMinus().mul(0.16).add(below.mul(0.14))).mul(fieryTail)
    const pearlSheen = vec3(0.84, 0.88, 0.98).mul(rim.pow(2.2).mul(0.18).add(below.mul(0.10))).mul(pearlFront)
    return { color, emission: emission.add(scarletSss).add(pearlSheen) }
  }

  if (species === 'mccoskers-flasher-wrasse') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(1.0, 0.52, 0.32).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-191 Paracheilinus mccoskeri: luminous coral-vermilion scales & flashing display
    // dorsal sail balanced against electric-blue/violet iridescent stripes and caudal submarginal band.
    const coralMask = smoothstep(0.10, 0.34, baseColor.r.sub(baseColor.b))
    const blueStripe = smoothstep(0.05, 0.22, baseColor.b.sub(baseColor.g))
    let color = mix(baseColor, baseColor.pow(vec3(0.96, 1.02, 1.14)).mul(vec3(1.16, 0.98, 0.78)), coralMask)
    color = mix(color, baseColor.mul(vec3(0.96, 1.04, 1.24)), blueStripe)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.44, 0.62)
    const coralGlow = vec3(0.98, 0.40, 0.16).mul(sun.oneMinus().mul(0.16).add(below.mul(0.14))).mul(coralMask)
    const stripeFlash = vec3(0.46, 0.66, 1.0).mul(rim.pow(2.0).mul(0.26).add(sun.mul(0.08))).mul(blueStripe)
    return { color, emission: emission.add(coralGlow).add(stripeFlash) }
  }

  if (species === 'tailspot-blenny') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.96, 0.74, 0.42).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
    }
    // Original AQ-192 Ecsenius stigmatura: scaleless satin bronze-taupe body with vivid
    // orange-cyan facial markings, crisp jet-black blue-rimmed tailspot, and pale translucent fins.
    const orangeAccent = smoothstep(0.12, 0.34, baseColor.r.sub(baseColor.b))
    const cyanLine = smoothstep(0.04, 0.20, baseColor.g.max(baseColor.b).sub(baseColor.r))
    const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
    const tailspotMask = smoothstep(0.14, 0.04, luma)
    let color = mix(baseColor, baseColor.mul(vec3(1.14, 0.98, 0.80)), orangeAccent)
    color = mix(color, baseColor.mul(vec3(0.86, 1.10, 1.16)), cyanLine)
    color = mix(color, baseColor.pow(vec3(1.22)).mul(vec3(0.76, 0.78, 0.82)), tailspotMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.44, 0.62)
    const warmBounce = vec3(0.76, 0.62, 0.42).mul(below.mul(0.16).add(sun.oneMinus().mul(0.08))).mul(tailspotMask.oneMinus())
    const facialSheen = vec3(0.32, 0.84, 0.96).mul(rim.pow(2.0).mul(0.22)).mul(cyanLine)
    return { color, emission: emission.add(warmBounce).add(facialSheen) }
  }

  if (species === 'longnose-hawkfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return { color: baseColor, emission: emission.add(vec3(0.98, 0.34, 0.20).mul(sun.mul(0.24).add(rim.pow(3.2).mul(0.28)))) }
    }
    // Original AQ-196 Oxycirrhites typus: crisp crimson-scarlet plaid lattice over satin pearl-white scales.
    const redPlaid = smoothstep(0.10, 0.36, baseColor.r.sub(baseColor.g))
    const pearlBase = smoothstep(0.55, 0.82, baseColor.g.min(baseColor.b)).mul(redPlaid.oneMinus())
    let color = mix(baseColor, baseColor.pow(vec3(0.95, 1.05, 1.12)).mul(vec3(1.16, 0.94, 0.86)), redPlaid)
    color = mix(color, baseColor.mul(vec3(1.02, 1.03, 1.06)), pearlBase)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.42, 0.62)
    const plaidGlow = vec3(0.96, 0.28, 0.16).mul(sun.oneMinus().mul(0.14).add(below.mul(0.12))).mul(redPlaid)
    const pearlSheen = vec3(0.90, 0.94, 1.0).mul(rim.pow(2.0).mul(0.20)).mul(pearlBase)
    return { color, emission: emission.add(plaidGlow).add(pearlSheen) }
  }

  // Original AQ-192 Pseudocheilinus hexataenia (Six-Line Wrasse): fiery tangerine stripes,
  // iridescent indigo-violet scales, emerald caudal fan, and glossy twin-striped ruby eye.
  if (isEye) {
    node.roughnessNode = float(0.05)
    return { color: baseColor, emission: emission.add(vec3(0.98, 0.42, 0.34).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.26)))) }
  }
  const orangeStripe = smoothstep(0.12, 0.36, baseColor.r.sub(baseColor.b))
  const emeraldTail = smoothstep(0.05, 0.22, baseColor.g.sub(baseColor.r))
  const indigoScale = smoothstep(0.05, 0.22, baseColor.b.sub(baseColor.g)).mul(orangeStripe.oneMinus())
  let color = mix(baseColor, baseColor.pow(vec3(0.96, 1.02, 1.18)).mul(vec3(1.18, 0.98, 0.72)), orangeStripe)
  color = mix(color, baseColor.mul(vec3(0.88, 1.12, 1.04)), emeraldTail)
  color = mix(color, baseColor.mul(vec3(0.96, 0.96, 1.16)), indigoScale)
  if (isFin) node.roughnessNode = materialRoughness.clamp(0.42, 0.60)
  const stripeGlow = vec3(0.98, 0.46, 0.12).mul(sun.oneMinus().mul(0.14).add(below.mul(0.12))).mul(orangeStripe)
  const indigoSheen = vec3(0.48, 0.56, 1.0).mul(rim.pow(2.0).mul(0.22)).mul(indigoScale)
  const tailSheen = vec3(0.30, 0.92, 0.72).mul(rim.pow(2.0).mul(0.18)).mul(emeraldTail)
  return { color, emission: emission.add(stripeGlow).add(indigoSheen).add(tailSheen) }
}
