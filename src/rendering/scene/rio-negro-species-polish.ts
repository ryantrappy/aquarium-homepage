import {
  type MeshStandardNodeMaterial,
  type Node,
} from 'three/webgpu'
import { float, materialRoughness, mix, smoothstep, vec3 } from 'three/tsl'
import type { RioNegroSpeciesId } from '../../lib/rio-negro-species'
import type { WebGPUFishFinProfile } from './webgpu-fish-fins'

/** Warm tea-amber CDOM blackwater tint filtering through hyaline freshwater fin webs. */
export const RIO_NEGRO_HYALINE_WATER_TINT: readonly [number, number, number] = Object.freeze([0.42, 0.25, 0.08] as const)

/** All 14 Rio Negro blackwater species receiving bespoke WebGPU TSL biological polish (`AQ-230` / `AQ-237`). */
export const RIO_NEGRO_POLISHED_SPECIES: readonly RioNegroSpeciesId[] = Object.freeze([
  'heckel-discus',
  'alenquer-discus',
  'rio-negro-angelfish',
  'cardinal-tetra',
  'rummy-nose-tetra',
  'adolfos-cory',
  'starlight-bristlenose',
  'marbled-hatchetfish',
  'hockeystick-pencilfish',
  'flag-cichlid',
  'cupid-eartheater',
  'natterers-twig-catfish',
  'checkerboard-cichlid',
  'rio-negro-dwarf-cichlid',
] as const)

/**
 * Calibrated normal-map relief fractions for studio-profile Rio Negro models whose
 * shared body+eye atlases pack glossy corneas alongside embossed scale relief.
 */
export const RIO_NEGRO_SCALE_RELIEF: Readonly<Record<string, number>> = Object.freeze({
  'heckel-discus': 0.28,
  'alenquer-discus': 0.28,
  'rio-negro-angelfish': 0.24,
  'cardinal-tetra': 0.24,
  'rummy-nose-tetra': 0.24,
  'marbled-hatchetfish': 0.26,
  'hockeystick-pencilfish': 0.26,
  'flag-cichlid': 0.28,
  'cupid-eartheater': 0.28,
  'natterers-twig-catfish': 0.36,
  'checkerboard-cichlid': 0.26,
  'rio-negro-dwarf-cichlid': 0.26,
})

/**
 * Biologically tailored WebGPU fin translucency, measured pectoral pivot radii,
 * and blackwater guanine iridescence profiles for all 13 Rio Negro species (`AQ-230`).
 */
export const RIO_NEGRO_FISH_FIN_PROFILES: Readonly<Record<RioNegroSpeciesId, WebGPUFishFinProfile>> = Object.freeze({
  // Symphysodon discus: sweeping rounded dorsal/anal halo with electric turquoise striations,
  // warm translucent amber outer tail, and gossamer hyaline rowing pectorals.
  'heckel-discus': {
    pectoralRootZ: 0.43923,
    pectoralRootY: -0.141998,
    pectoralRadius: 0.39096,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.76,
    pectoralWebAlpha: 0.38,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.54,
    pectoralTexAlphaGain: 0.96,
    pectoralBacklight: 0.42,
    pectoralRimColor: [0.96, 0.80, 0.48],
    dorsalStartY: 0.54,
    dorsalEdgeY: 0.84,
    caudalStartS: 0.78,
    caudalEdgeS: 0.91,
    dorsalRayFreq: 22,
    caudalRayFreq: 30,
    dorsalAnalBacklight: 0.38,
    caudalBacklight: 0.48,
    rayContrast: 0.16,
    caudalHyalineClear: 0.22,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.28, 0.84, 0.94],
    iridescenceStrength: 0.16,
    iridescenceTint: [0.26, 0.82, 0.92],
  },
  // Symphysodon haraldi (Wild Alenquer discus): glowing warm honey-amber & copper-terracotta flanks,
  // ruby-red eye, subtle forehead/anal turquoise trim, and translucent golden-amber fins.
  'alenquer-discus': {
    pectoralRootZ: 0.457143,
    pectoralRootY: -0.148052,
    pectoralRadius: 0.390855,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.76,
    pectoralWebAlpha: 0.38,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.54,
    pectoralTexAlphaGain: 0.96,
    pectoralBacklight: 0.46,
    pectoralRimColor: [0.98, 0.78, 0.38],
    dorsalStartY: 0.54,
    dorsalEdgeY: 0.84,
    caudalStartS: 0.78,
    caudalEdgeS: 0.91,
    dorsalRayFreq: 22,
    caudalRayFreq: 30,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.50,
    rayContrast: 0.16,
    caudalHyalineClear: 0.22,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.96, 0.68, 0.30],
    iridescenceStrength: 0.14,
    iridescenceTint: [0.96, 0.74, 0.34],
  },
  // Pterophyllum scalare: dramatic tall translucent silver-amber veil banners,
  // delicate filamentous trailing rays, and strong mirror-silver flank guanine sheen.
  'rio-negro-angelfish': {
    pectoralRootZ: 0.433719,
    pectoralRootY: -0.123552,
    pectoralRadius: 0.336555,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.72,
    pectoralWebAlpha: 0.34,
    pectoralRayAlphaBoost: 0.28,
    pectoralEdgeFade: 0.58,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.46,
    pectoralRimColor: [0.98, 0.88, 0.66],
    dorsalStartY: 0.38,
    dorsalEdgeY: 0.74,
    caudalStartS: 0.72,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.46,
    caudalBacklight: 0.52,
    rayContrast: 0.18,
    caudalHyalineClear: 0.26,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.98, 0.86, 0.62],
    iridescenceStrength: 0.18,
    iridescenceTint: [0.96, 0.90, 0.74],
  },
  // Paracheirodon axelrodi: glass-clear pectorals & forked hyaline tail; iconic electric
  // neon-turquoise lateral guanine reflection slicing through dark blackwater.
  'cardinal-tetra': {
    pectoralRootZ: 0.531996,
    pectoralRootY: -0.160458,
    pectoralRadius: 0.272566,
    pectoralRayFreq: 22,
    pectoralBaseAlpha: 0.68,
    pectoralWebAlpha: 0.32,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.60,
    pectoralTexAlphaGain: 0.92,
    pectoralBacklight: 0.44,
    pectoralRimColor: [0.58, 0.92, 0.98],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.72,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.44,
    caudalBacklight: 0.54,
    rayContrast: 0.15,
    caudalHyalineClear: 0.30,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.88, 0.84, 0.72],
    iridescenceStrength: 0.24,
    iridescenceTint: [0.16, 0.88, 1.0],
  },
  // Petitella bleheri: crystal-clear hyaline pectorals, crisp white-and-black banded forked tail,
  // and brilliant platinum-silver flanks highlighting the glowing ruby snout.
  'rummy-nose-tetra': {
    pectoralRootZ: 0.529293,
    pectoralRootY: -0.137374,
    pectoralRadius: 0.272181,
    pectoralRayFreq: 22,
    pectoralBaseAlpha: 0.68,
    pectoralWebAlpha: 0.32,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.60,
    pectoralTexAlphaGain: 0.92,
    pectoralBacklight: 0.44,
    pectoralRimColor: [0.96, 0.90, 0.76],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.72,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.48,
    rayContrast: 0.16,
    caudalHyalineClear: 0.22,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.96, 0.92, 0.84],
    iridescenceStrength: 0.19,
    iridescenceTint: [0.96, 0.90, 0.78],
  },
  // Hoplisoma adolfoi: pale satin armored scutes with warm quartz-sand belly bounce,
  // translucent pale-ivory benthic pectorals & forked tail.
  'adolfos-cory': {
    pectoralRootZ: 0.506958,
    pectoralRootY: -0.159046,
    pectoralRadius: 0.318315,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.80,
    pectoralWebAlpha: 0.44,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.48,
    pectoralTexAlphaGain: 0.96,
    pectoralBacklight: 0.38,
    pectoralRimColor: [0.98, 0.84, 0.58],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.74,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.36,
    caudalBacklight: 0.44,
    rayContrast: 0.15,
    caudalHyalineClear: 0.16,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.98, 0.86, 0.64],
    iridescenceStrength: 0.09,
    iridescenceTint: [0.98, 0.82, 0.54],
  },
  // Ancistrus dolichopterus (L183): matte-velvet charcoal armored plates studded with crisp
  // starlight pinprick dots and bright white-seamed dorsal/caudal margins.
  'starlight-bristlenose': {
    pectoralRootZ: 0.48249,
    pectoralRootY: -0.132296,
    pectoralRadius: 0.444892,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.92,
    pectoralWebAlpha: 0.72,
    pectoralRayAlphaBoost: 0.20,
    pectoralEdgeFade: 0.30,
    pectoralTexAlphaGain: 1.0,
    pectoralBacklight: 0.26,
    pectoralRimColor: [0.88, 0.90, 0.92],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.75,
    caudalEdgeS: 0.90,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.24,
    caudalBacklight: 0.28,
    rayContrast: 0.14,
    caudalHyalineClear: 0.0,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.92, 0.94, 0.96],
    iridescenceStrength: 0.03,
    iridescenceTint: [0.76, 0.78, 0.80],
  },
  // Carnegiella strigata: broad high-set wing-like hyaline pectorals and metallic
  // silver-bronze ventral keel catching golden overhead waterline ripple shimmer.
  'marbled-hatchetfish': {
    pectoralRootZ: 0.552502,
    pectoralRootY: 0.070658,
    pectoralRadius: 0.557492,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.74,
    pectoralWebAlpha: 0.34,
    pectoralRayAlphaBoost: 0.28,
    pectoralEdgeFade: 0.56,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.46,
    pectoralRimColor: [0.98, 0.90, 0.68],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.74,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.48,
    rayContrast: 0.16,
    caudalHyalineClear: 0.22,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.98, 0.88, 0.64],
    iridescenceStrength: 0.20,
    iridescenceTint: [0.98, 0.88, 0.64],
  },
  // Nannostomus eques: delicate warm bronze-amber surface scales, sheer pectorals,
  // and oblique dark-lower-lobe / crystal-upper-lobe forked tail.
  'hockeystick-pencilfish': {
    pectoralRootZ: 0.556428,
    pectoralRootY: -0.133464,
    pectoralRadius: 0.266524,
    pectoralRayFreq: 22,
    pectoralBaseAlpha: 0.70,
    pectoralWebAlpha: 0.34,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.56,
    pectoralTexAlphaGain: 0.92,
    pectoralBacklight: 0.42,
    pectoralRimColor: [0.96, 0.82, 0.52],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.73,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.38,
    caudalBacklight: 0.44,
    rayContrast: 0.16,
    caudalHyalineClear: 0.18,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.96, 0.80, 0.48],
    iridescenceStrength: 0.14,
    iridescenceTint: [0.96, 0.82, 0.50],
  },
  // Mesonauta insignis: olive-gold flanks, crisp diagonal black mask-to-dorsal bar,
  // pearlescent gold-green cheek shimmer, and glowing translucent dorsal/anal rays.
  'flag-cichlid': {
    pectoralRootZ: 0.458292,
    pectoralRootY: -0.09421,
    pectoralRadius: 0.357989,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.76,
    pectoralWebAlpha: 0.40,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.50,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.40,
    pectoralRimColor: [0.96, 0.86, 0.56],
    dorsalStartY: 0.48,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.75,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 20,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.40,
    caudalBacklight: 0.46,
    rayContrast: 0.17,
    caudalHyalineClear: 0.16,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.96, 0.84, 0.52],
    iridescenceStrength: 0.13,
    iridescenceTint: [0.84, 0.90, 0.62],
  },
  // Biotodoma wavrini: satin sand-champagne eartheater flanks with pearlescent turquoise
  // cheek striae, crisp lateral spot, and warm peach-gold translucent fins.
  'cupid-eartheater': {
    pectoralRootZ: 0.458292,
    pectoralRootY: -0.082434,
    pectoralRadius: 0.357989,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.76,
    pectoralWebAlpha: 0.40,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.52,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.40,
    pectoralRimColor: [0.96, 0.82, 0.58],
    dorsalStartY: 0.48,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.75,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 20,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.38,
    caudalBacklight: 0.44,
    rayContrast: 0.16,
    caudalHyalineClear: 0.14,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.96, 0.76, 0.54],
    iridescenceStrength: 0.14,
    iridescenceTint: [0.64, 0.88, 0.86],
  },
  // Farlowella nattereri: matte submerged-twig armored scutes with subtle olive-amber
  // lichen highlights and gossamer filamentous whip-tail tips.
  'natterers-twig-catfish': {
    pectoralRootZ: 0.489696,
    pectoralRootY: -0.070658,
    pectoralRadius: 0.167694,
    pectoralRayFreq: 22,
    pectoralBaseAlpha: 0.84,
    pectoralWebAlpha: 0.50,
    pectoralRayAlphaBoost: 0.22,
    pectoralEdgeFade: 0.44,
    pectoralTexAlphaGain: 0.96,
    pectoralBacklight: 0.30,
    pectoralRimColor: [0.84, 0.72, 0.46],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.76,
    caudalEdgeS: 0.90,
    dorsalRayFreq: 18,
    caudalRayFreq: 24,
    dorsalAnalBacklight: 0.30,
    caudalBacklight: 0.36,
    rayContrast: 0.15,
    caudalHyalineClear: 0.12,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.88, 0.76, 0.50],
    iridescenceStrength: 0.03,
    iridescenceTint: [0.80, 0.72, 0.50],
  },
  // Dicrossus filamentosus: delicate translucent lyretail streamers glowing cyan-amber,
  // crisp checkerboard flank squares, and electric blue-gold cheek spangles.
  'checkerboard-cichlid': {
    pectoralRootZ: 0.540726,
    pectoralRootY: -0.05103,
    pectoralRadius: 0.341534,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.72,
    pectoralWebAlpha: 0.36,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.56,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.44,
    pectoralRimColor: [0.56, 0.90, 0.96],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.72,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 19,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.44,
    caudalBacklight: 0.52,
    rayContrast: 0.17,
    caudalHyalineClear: 0.20,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.46, 0.88, 0.96],
    iridescenceStrength: 0.17,
    iridescenceTint: [0.38, 0.88, 0.96],
  },
  // Apistogramma paucisquamis: jewel-like Barcelos dwarf cichlid with electric turquoise
  // facial spangles, glowing warm orange-crimson dorsal/caudal flags, and pearlescent belly.
  'rio-negro-dwarf-cichlid': {
    pectoralRootZ: 0.505397,
    pectoralRootY: -0.082434,
    pectoralRadius: 0.341534,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.74,
    pectoralWebAlpha: 0.38,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.54,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.44,
    pectoralRimColor: [0.98, 0.66, 0.34],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.73,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 19,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.44,
    caudalBacklight: 0.50,
    rayContrast: 0.17,
    caudalHyalineClear: 0.14,
    hyalineWaterTint: RIO_NEGRO_HYALINE_WATER_TINT,
    finMarginTint: [0.98, 0.56, 0.24],
    iridescenceStrength: 0.18,
    iridescenceTint: [0.28, 0.86, 0.96],
  },
})

/**
 * Applies blackwater-calibrated WebGPU TSL biological photorealism shaders to all 13 Rio Negro
 * species (`AQ-230`):
 * - Counter-balances warm CDOM amber lighting so structural blue/turquoise guanine stripes
 *   (Cardinal tetra, Heckel discus, Apistogramma, Dicrossus) shine naturally like live scales.
 * - Preserves velvety dark bars & mapped ORM cornea gloss (never washes out the eye atlas).
 * - Adds subtle warm quartz-sand belly bounce & translucent golden fin-edge backlight.
 */
export function applyRioNegroSpeciesPolish(
  node: MeshStandardNodeMaterial,
  species: RioNegroSpeciesId,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const isEye = Boolean(node.defines?.FISH_EYE)
  const isFin = Boolean(node.defines?.FISH_FIN)
  const sun = smoothstep(-0.22, 0.65, up)
  const below = up.negate().max(0)
  const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
  const eyeCornea = smoothstep(0.06, 0.14, materialRoughness).oneMinus()

  // Warm quartz silica sand upward reflection common across Rio Negro blackwater clearings
  const quartzBounceBase = vec3(0.96, 0.78, 0.48).mul(below.mul(0.14).add(sun.oneMinus().mul(0.05)))

  if (species === 'heckel-discus') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.30, 0.18).mul(sun.mul(0.24).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const turquoiseMask = smoothstep(0.03, 0.22, baseColor.b.max(baseColor.g).sub(baseColor.r))
    const redIrisMask = smoothstep(0.14, 0.38, baseColor.r.sub(baseColor.g)).mul(eyeCornea)
    const darkBarMask = smoothstep(0.20, 0.06, luma).mul(turquoiseMask.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(0.84, 1.12, 1.24)), turquoiseMask)
    color = mix(color, baseColor.pow(vec3(1.18)).mul(vec3(0.82, 0.80, 0.78)), darkBarMask)
    color = mix(color, baseColor.mul(vec3(1.18, 0.92, 0.84)), redIrisMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.38, 0.56)
    const turquoiseSheen = vec3(0.22, 0.86, 0.98).mul(rim.pow(1.9).mul(0.26).add(sun.mul(0.12)).add(0.06)).mul(turquoiseMask)
    const irisCatch = vec3(0.96, 0.28, 0.14).mul(redIrisMask).mul(0.36)
    const sandFill = quartzBounceBase.mul(darkBarMask.oneMinus()).mul(0.75)
    return { color, emission: emission.add(turquoiseSheen).add(irisCatch).add(sandFill) }
  }

  if (species === 'alenquer-discus') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.26, 0.14).mul(sun.mul(0.24).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const turquoiseMask = smoothstep(0.04, 0.24, baseColor.b.max(baseColor.g).sub(baseColor.r))
    const redIrisMask = smoothstep(0.16, 0.40, baseColor.r.sub(baseColor.g)).mul(eyeCornea)
    const darkBarMask = smoothstep(0.19, 0.06, luma).mul(turquoiseMask.oneMinus())
    const honeyFlankMask = smoothstep(0.06, 0.26, baseColor.r.sub(baseColor.b)).mul(turquoiseMask.oneMinus()).mul(darkBarMask.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(1.16, 1.04, 0.84)), honeyFlankMask)
    color = mix(color, baseColor.mul(vec3(0.84, 1.14, 1.24)), turquoiseMask)
    color = mix(color, baseColor.pow(vec3(1.16)).mul(vec3(0.84, 0.80, 0.76)), darkBarMask)
    color = mix(color, baseColor.mul(vec3(1.20, 0.90, 0.82)), redIrisMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.38, 0.56)
    const amberGlow = vec3(1.0, 0.64, 0.20).mul(sun.mul(0.14).add(rim.pow(2.0).mul(0.20)).add(0.08)).mul(honeyFlankMask)
    const turquoiseTrim = vec3(0.24, 0.84, 0.96).mul(rim.pow(1.9).mul(0.22).add(sun.mul(0.10)).add(0.05)).mul(turquoiseMask)
    const irisCatch = vec3(0.98, 0.24, 0.12).mul(redIrisMask).mul(0.38)
    const sandFill = quartzBounceBase.mul(darkBarMask.oneMinus()).mul(0.85)
    return { color, emission: emission.add(amberGlow).add(turquoiseTrim).add(irisCatch).add(sandFill) }
  }

  if (species === 'rio-negro-angelfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.28, 0.16).mul(sun.mul(0.24).add(rim.pow(3.0).mul(0.28)))),
      }
    }
    const darkBarMask = smoothstep(0.22, 0.06, luma)
    const silverMask = smoothstep(0.34, 0.68, luma).mul(darkBarMask.oneMinus())
    const redEyeMask = smoothstep(0.14, 0.36, baseColor.r.sub(baseColor.g)).mul(eyeCornea)
    let color = mix(baseColor, baseColor.mul(vec3(1.04, 1.02, 0.98)), silverMask)
    color = mix(color, baseColor.pow(vec3(1.22)).mul(vec3(0.76, 0.76, 0.78)), darkBarMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.36, 0.54)
    // Mirror-silver wild scalare scales reflecting golden overhead canopy shafts
    const silverMirror = vec3(0.98, 0.88, 0.68).mul(rim.pow(2.0).mul(0.24).add(sun.mul(0.10))).mul(silverMask)
    const rubyEye = vec3(0.98, 0.26, 0.14).mul(redEyeMask).mul(0.42)
    return { color, emission: emission.add(silverMirror).add(rubyEye).add(quartzBounceBase.mul(silverMask)) }
  }

  if (species === 'cardinal-tetra') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.28, 0.92, 1.0).mul(sun.mul(0.24).add(rim.pow(2.8).mul(0.28)))),
      }
    }
    // Iconic Paracheirodon axelrodi structural guanine neon-turquoise stripe + vivid ruby belly
    const neonBlueMask = smoothstep(0.04, 0.24, baseColor.b.max(baseColor.g).sub(baseColor.r))
    const crimsonMask = smoothstep(0.10, 0.34, baseColor.r.sub(baseColor.g)).mul(neonBlueMask.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(0.78, 1.18, 1.32)), neonBlueMask)
    color = mix(color, baseColor.pow(vec3(0.94, 1.04, 1.14)).mul(vec3(1.18, 0.88, 0.84)), crimsonMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.34, 0.52)
    const neonIridescence = vec3(0.10, 0.88, 1.0).mul(rim.pow(1.6).mul(0.32).add(sun.mul(0.18)).add(0.14)).mul(neonBlueMask)
    const crimsonGlow = vec3(0.96, 0.18, 0.12).mul(below.mul(0.16).add(sun.oneMinus().mul(0.12)).add(0.06)).mul(crimsonMask)
    return { color, emission: emission.add(neonIridescence).add(crimsonGlow) }
  }

  if (species === 'rummy-nose-tetra') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.24, 0.18).mul(sun.mul(0.24).add(rim.pow(3.0).mul(0.28)))),
      }
    }
    const rubySnoutMask = smoothstep(0.12, 0.36, baseColor.r.sub(baseColor.g))
    const darkTailBar = smoothstep(0.20, 0.06, luma).mul(rubySnoutMask.oneMinus())
    const platinumMask = smoothstep(0.36, 0.72, luma).mul(rubySnoutMask.oneMinus())
    let color = mix(baseColor, baseColor.pow(vec3(0.94, 1.06, 1.14)).mul(vec3(1.22, 0.86, 0.84)), rubySnoutMask)
    color = mix(color, baseColor.mul(vec3(1.04, 1.03, 1.0)), platinumMask)
    color = mix(color, baseColor.pow(vec3(1.24)).mul(vec3(0.76, 0.76, 0.78)), darkTailBar)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.34, 0.52)
    const rubyGlow = vec3(0.98, 0.20, 0.14).mul(sun.mul(0.14).add(rim.pow(2.0).mul(0.18)).add(0.12)).mul(rubySnoutMask)
    const platinumSheen = vec3(0.98, 0.90, 0.74).mul(rim.pow(1.9).mul(0.24).add(below.mul(0.10))).mul(platinumMask)
    return { color, emission: emission.add(rubyGlow).add(platinumSheen) }
  }

  if (species === 'adolfos-cory') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.84, 0.52).mul(sun.mul(0.22).add(rim.pow(3.2).mul(0.24)))),
      }
    }
    const tangerineNape = smoothstep(0.12, 0.34, baseColor.r.sub(baseColor.b)).mul(smoothstep(0.04, 0.22, baseColor.g.sub(baseColor.b)))
    const darkStripe = smoothstep(0.22, 0.06, luma)
    const ivoryArmor = smoothstep(0.42, 0.74, luma).mul(tangerineNape.oneMinus())
    let color = mix(baseColor, baseColor.pow(vec3(0.95, 1.0, 1.16)).mul(vec3(1.16, 1.02, 0.72)), tangerineNape)
    color = mix(color, baseColor.mul(vec3(1.06, 1.02, 0.94)), ivoryArmor)
    color = mix(color, baseColor.pow(vec3(1.20)).mul(vec3(0.76, 0.76, 0.78)), darkStripe)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.40, 0.58)
    const napeGlow = vec3(1.0, 0.54, 0.12).mul(sun.mul(0.12).add(rim.pow(2.2).mul(0.16)).add(0.06)).mul(tangerineNape)
    return { color, emission: emission.add(napeGlow).add(quartzBounceBase.mul(ivoryArmor).mul(1.15)) }
  }

  if (species === 'starlight-bristlenose') {
    if (isEye) {
      node.roughnessNode = float(0.06)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.92, 0.86, 0.68).mul(sun.mul(0.18).add(rim.pow(3.2).mul(0.22)))),
      }
    }
    // Crisp starlight white dots & white fin seams popping cleanly against matte velvety charcoal armor
    const starDotMask = smoothstep(0.40, 0.72, luma)
    const velvetMask = smoothstep(0.24, 0.08, luma)
    let color = mix(baseColor, baseColor.mul(vec3(1.14, 1.14, 1.16)), starDotMask)
    color = mix(color, baseColor.pow(vec3(1.14)).mul(vec3(0.84, 0.84, 0.86)), velvetMask)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.44, 0.64)
    const starSparkle = vec3(0.96, 0.96, 0.98).mul(starDotMask).mul(sun.mul(0.12).add(0.14))
    const wetEdge = vec3(0.86, 0.72, 0.48).mul(rim.pow(2.8)).mul(sun.mul(0.55).add(0.45)).mul(0.10)
    return { color, emission: emission.add(starSparkle).add(wetEdge) }
  }

  if (species === 'marbled-hatchetfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.90, 0.64).mul(sun.mul(0.24).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const darkMarble = smoothstep(0.24, 0.08, luma)
    const silverKeel = smoothstep(0.36, 0.70, luma)
    let color = mix(baseColor, baseColor.mul(vec3(1.06, 1.02, 0.92)), silverKeel)
    color = mix(color, baseColor.pow(vec3(1.18)).mul(vec3(0.80, 0.78, 0.74)), darkMarble)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.34, 0.52)
    // Bright waterline ceiling reflection glinting off the hatchetfish's deep ventral keel
    const surfaceKeelGlint = vec3(1.0, 0.90, 0.64).mul(rim.pow(1.8).mul(0.28).add(sun.mul(0.14))).mul(silverKeel)
    return { color, emission: emission.add(surfaceKeelGlint) }
  }

  if (species === 'hockeystick-pencilfish') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.84, 0.50).mul(sun.mul(0.22).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const warmBronze = smoothstep(0.06, 0.24, baseColor.r.sub(baseColor.b))
    const darkBand = smoothstep(0.20, 0.06, luma)
    let color = mix(baseColor, baseColor.mul(vec3(1.10, 1.02, 0.82)), warmBronze)
    color = mix(color, baseColor.pow(vec3(1.18)).mul(vec3(0.78, 0.76, 0.74)), darkBand)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.38, 0.56)
    const bronzeSheen = vec3(0.96, 0.80, 0.44).mul(rim.pow(2.0).mul(0.20).add(sun.mul(0.10))).mul(darkBand.oneMinus())
    return { color, emission: emission.add(bronzeSheen) }
  }

  if (species === 'flag-cichlid') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.54, 0.22).mul(sun.mul(0.22).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const darkDiagonal = smoothstep(0.20, 0.06, luma)
    const goldFlank = smoothstep(0.32, 0.66, luma).mul(darkDiagonal.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(1.06, 1.04, 0.88)), goldFlank)
    color = mix(color, baseColor.pow(vec3(1.22)).mul(vec3(0.76, 0.76, 0.76)), darkDiagonal)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.38, 0.56)
    const olivePearl = vec3(0.90, 0.86, 0.54).mul(rim.pow(2.1).mul(0.20).add(sun.mul(0.08))).mul(goldFlank)
    return { color, emission: emission.add(olivePearl).add(quartzBounceBase.mul(goldFlank)) }
  }

  if (species === 'cupid-eartheater') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.76, 0.44).mul(sun.mul(0.22).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const cheekCyan = smoothstep(0.03, 0.18, baseColor.g.max(baseColor.b).sub(baseColor.r))
    const darkSpot = smoothstep(0.20, 0.06, luma)
    const satinSand = smoothstep(0.34, 0.68, luma).mul(cheekCyan.oneMinus()).mul(darkSpot.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(1.06, 1.02, 0.94)), satinSand)
    color = mix(color, baseColor.mul(vec3(0.84, 1.12, 1.16)), cheekCyan)
    color = mix(color, baseColor.pow(vec3(1.20)).mul(vec3(0.78, 0.78, 0.80)), darkSpot)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.38, 0.56)
    const cheekSpangle = vec3(0.36, 0.88, 0.92).mul(rim.pow(2.0).mul(0.24).add(sun.mul(0.08))).mul(cheekCyan)
    return { color, emission: emission.add(cheekSpangle).add(quartzBounceBase.mul(satinSand).mul(1.15)) }
  }

  if (species === 'natterers-twig-catfish') {
    if (isEye) {
      node.roughnessNode = float(0.06)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.92, 0.78, 0.48).mul(sun.mul(0.18).add(rim.pow(3.2).mul(0.22)))),
      }
    }
    const oliveBark = smoothstep(0.04, 0.22, baseColor.r.max(baseColor.g).sub(baseColor.b))
    const color = mix(baseColor, baseColor.mul(vec3(1.06, 1.02, 0.86)), oliveBark)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.42, 0.62)
    const wetDriftwood = vec3(0.86, 0.72, 0.44).mul(rim.pow(2.6).mul(0.14)).mul(sun.mul(0.6).add(0.4))
    return { color, emission: emission.add(wetDriftwood).add(quartzBounceBase.mul(0.55)) }
  }

  if (species === 'checkerboard-cichlid') {
    if (isEye) {
      node.roughnessNode = float(0.05)
      return {
        color: baseColor,
        emission: emission.add(vec3(0.98, 0.66, 0.34).mul(sun.mul(0.22).add(rim.pow(3.0).mul(0.26)))),
      }
    }
    const spangleBlue = smoothstep(0.03, 0.20, baseColor.b.max(baseColor.g).sub(baseColor.r))
    const darkCheck = smoothstep(0.20, 0.06, luma).mul(spangleBlue.oneMinus())
    let color = mix(baseColor, baseColor.mul(vec3(0.84, 1.14, 1.24)), spangleBlue)
    color = mix(color, baseColor.pow(vec3(1.20)).mul(vec3(0.78, 0.78, 0.80)), darkCheck)
    if (isFin) node.roughnessNode = materialRoughness.clamp(0.36, 0.54)
    const lyreSpangle = vec3(0.32, 0.88, 0.98).mul(rim.pow(1.8).mul(0.26).add(sun.mul(0.10)).add(0.06)).mul(spangleBlue)
    return { color, emission: emission.add(lyreSpangle).add(quartzBounceBase.mul(darkCheck.oneMinus()).mul(0.8)) }
  }

  // rio-negro-dwarf-cichlid (Apistogramma paucisquamis): vibrant Barcelos blackwater jewel
  if (isEye) {
    node.roughnessNode = float(0.05)
    return {
      color: baseColor,
      emission: emission.add(vec3(0.98, 0.52, 0.24).mul(sun.mul(0.24).add(rim.pow(3.0).mul(0.28)))),
    }
  }
  const cheekTurquoise = smoothstep(0.03, 0.20, baseColor.b.max(baseColor.g).sub(baseColor.r))
  const flameFin = smoothstep(0.10, 0.34, baseColor.r.sub(baseColor.b)).mul(cheekTurquoise.oneMinus())
  let color = mix(baseColor, baseColor.mul(vec3(0.82, 1.16, 1.26)), cheekTurquoise)
  color = mix(color, baseColor.pow(vec3(0.96, 1.02, 1.14)).mul(vec3(1.16, 0.98, 0.78)), flameFin)
  if (isFin) node.roughnessNode = materialRoughness.clamp(0.36, 0.54)
  const spangleGlow = vec3(0.22, 0.88, 1.0).mul(rim.pow(1.8).mul(0.28).add(sun.mul(0.12)).add(0.08)).mul(cheekTurquoise)
  const flameGlow = vec3(0.98, 0.44, 0.14).mul(below.mul(0.14).add(rim.pow(2.0).mul(0.18)).add(0.06)).mul(flameFin)
  return { color, emission: emission.add(spangleGlow).add(flameGlow).add(quartzBounceBase.mul(0.65)) }
}
