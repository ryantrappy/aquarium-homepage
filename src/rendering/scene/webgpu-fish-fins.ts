import {
  Euler,
  Mesh,
  Quaternion,
  type AnimationClip,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import {
  float, mix, positionGeometry, smoothstep, vec3, vec4, wgslFn,
} from 'three/tsl'
import type { FishFlexUniforms } from './fish-flex-material'
import { RIO_NEGRO_FISH_FIN_PROFILES } from './rio-negro-species-polish'

/**
 * Biologically tailored WebGPU fin translucency, radial fin-ray structure,
 * and guanine iridescence profiles across all 17 swimming reef fish (`AQ-72`).
 *
 * - Pectoral fins (`FISH_FIN` transparent primitives): species-authentic hyaline
 *   clarity vs pigmented web opacity, radial ray-count ridge relief fanning from
 *   the pectoral shoulder joint, and feathered trailing-edge fade.
 * - Dorsal, anal, pelvic & caudal fins (median-plane thin regions on the
 *   depth-writing body primitive): backlit subsurface transmission, anatomical
 *   radial/swept fin-ray structure, dark-border pigment gating (so black rims and
 *   bars never wash out), and subtle hyaline water transmittance on genuinely
 *   glassy-tailed species (e.g. Copperband butterflyfish, Blue-green chromis,
 *   Banggai cardinalfish, Six-line wrasse).
 * - Body scales: restrained, species-selective view-angle guanine iridescence
 *   (no rainbow overlay).
 */
export type WebGPUFishFinProfile = Readonly<{
  /** Pectoral insertion pivot along bind-space +Z (snout = +1, tail = -1). */
  pectoralRootZ: number
  /** Pectoral insertion pivot along bind-space +Y. */
  pectoralRootY: number
  /** Longest indexed membrane ray in the bind-space YZ plane. */
  pectoralRadius: number
  /** Outward bias in radians for clips whose recovery stroke crosses the flank. */
  pectoralSweepCenter?: number
  /** Angular cosine frequency producing the species' anatomical pectoral ray spacing. */
  pectoralRayFreq: number
  /** Pectoral opacity scale near the fleshy shoulder insertion. */
  pectoralBaseAlpha: number
  /** Pectoral inter-ray membrane opacity scale (lower = crystal-clear hyaline glass). */
  pectoralWebAlpha: number
  /** Additional opacity on cartilaginous pectoral fin rays above the web. */
  pectoralRayAlphaBoost: number
  /** Fraction of opacity faded out along the outermost gossamer trailing rim. */
  pectoralEdgeFade: number
  /** Multiplier applied to incoming texture alpha (boosts faint silver-ray atlases). */
  pectoralTexAlphaGain: number
  /** Backlit subsurface glow intensity on the pectoral membrane. */
  pectoralBacklight: number
  /** Natural backlit rim tint for the pectoral fin. */
  pectoralRimColor: readonly [number, number, number]

  /** Normalized |Y| start / full thresholds isolating dorsal & anal fins on the body mesh. */
  dorsalStartY: number
  dorsalEdgeY: number
  /** Normalized snout-to-tail s start / full thresholds isolating the caudal fin. */
  caudalStartS: number
  caudalEdgeS: number
  /** Slanted dorsal/anal fin-ray cycle density along the body length. */
  dorsalRayFreq: number
  /** Radial angular frequency for caudal fin rays fanning from the peduncle. */
  caudalRayFreq: number
  /** Backlit translucency strength through dorsal & anal membranes. */
  dorsalAnalBacklight: number
  /** Backlit translucency strength through the caudal fin membrane. */
  caudalBacklight: number
  /** Subtle albedo light/dark contrast between bony rays and inter-ray web. */
  rayContrast: number
  /** Delicate underwater transmittance blend at the outer web of glassy tails (0 = opaque pigment). */
  caudalHyalineClear: number
  /** Optional habitat-calibrated water tint filtering through hyaline tails (defaults to marine aqua). */
  hyalineWaterTint?: readonly [number, number, number]
  /** Species-authentic backlit edge/margin glow tint. */
  finMarginTint: readonly [number, number, number]

  /** View-angle guanine iridescence intensity on body scales (0.02..0.24; never rainbow). */
  iridescenceStrength: number
  /** Biological guanine iridescence reflection tint. */
  iridescenceTint: readonly [number, number, number]
}>

export const DEFAULT_WEBGPU_FISH_FIN_PROFILE: WebGPUFishFinProfile = Object.freeze<WebGPUFishFinProfile>({
  pectoralRootZ: 0.44,
  pectoralRootY: -0.02,
  pectoralRadius: 0.32,
  pectoralRayFreq: 26,
  pectoralBaseAlpha: 0.86,
  pectoralWebAlpha: 0.56,
  pectoralRayAlphaBoost: 0.22,
  pectoralEdgeFade: 0.42,
  pectoralTexAlphaGain: 1.0,
  pectoralBacklight: 0.34,
  pectoralRimColor: [0.68, 0.84, 0.92],
  dorsalStartY: 0.52,
  dorsalEdgeY: 0.84,
  caudalStartS: 0.76,
  caudalEdgeS: 0.90,
  dorsalRayFreq: 18,
  caudalRayFreq: 28,
  dorsalAnalBacklight: 0.30,
  caudalBacklight: 0.34,
  rayContrast: 0.14,
  caudalHyalineClear: 0.08,
  finMarginTint: [0.58, 0.76, 0.88],
  iridescenceStrength: 0.08,
  iridescenceTint: [0.62, 0.82, 0.94],
})

export const WEBGPU_FISH_FIN_PROFILES: Readonly<Record<string, WebGPUFishFinProfile>> = Object.freeze({
  // Zebrasoma flavescens: crystal-clear hyaline pale-lemon pectorals (15 fine golden rays)
  // and tall sunlit translucent lemon-gold dorsal, anal & caudal sails with warm backlit margins.
  'yellow-tang': {
    pectoralRootZ: 0.439234,
    pectoralRootY: -0.170335,
    pectoralRadius: 0.406896,
    pectoralRayFreq: 30,
    pectoralBaseAlpha: 0.74,
    pectoralWebAlpha: 0.34,
    pectoralRayAlphaBoost: 0.34,
    pectoralEdgeFade: 0.62,
    pectoralTexAlphaGain: 0.95,
    pectoralBacklight: 0.62,
    pectoralRimColor: [1.0, 0.95, 0.62],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.76,
    caudalStartS: 0.75,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 24,
    caudalRayFreq: 34,
    dorsalAnalBacklight: 0.72,
    caudalBacklight: 0.76,
    rayContrast: 0.34,
    caudalHyalineClear: 0.20,
    finMarginTint: [1.0, 0.94, 0.68],
    iridescenceStrength: 0.06,
    iridescenceTint: [0.98, 0.94, 0.66],
  },
  // Paracanthurus hepatus: dark-based yellow-tipped 16-ray pectoral paddle with narrow clear rim,
  // scalloped cobalt dorsal/anal fins, and thin rayed canary-yellow caudal wedge.
  'blue-tang': {
    pectoralRootZ: 0.496377,
    pectoralRootY: -0.134058,
    pectoralRadius: 0.315966,
    pectoralRayFreq: 32,
    pectoralBaseAlpha: 0.92,
    pectoralWebAlpha: 0.54,
    pectoralRayAlphaBoost: 0.30,
    pectoralEdgeFade: 0.52,
    pectoralTexAlphaGain: 1.15,
    pectoralBacklight: 0.56,
    pectoralRimColor: [1.0, 0.92, 0.38],
    dorsalStartY: 0.48,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.76,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 22,
    caudalRayFreq: 34,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.58,
    rayContrast: 0.28,
    caudalHyalineClear: 0.18,
    finMarginTint: [0.50, 0.80, 1.0],
    iridescenceStrength: 0.12,
    iridescenceTint: [0.34, 0.72, 0.98],
  },
  // Amphiprion ocellaris: rounded tangerine-orange fins bordered by crisp jet-black rims
  // and a fine gossamer pale hyaline outermost tip; warm orange subsurface glow, black rim stays dense.
  'ocellaris-clownfish': {
    pectoralRootZ: 0.432306,
    pectoralRootY: -0.095238,
    pectoralRadius: 0.304852,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.90,
    pectoralWebAlpha: 0.62,
    pectoralRayAlphaBoost: 0.22,
    pectoralEdgeFade: 0.48,
    pectoralTexAlphaGain: 1.0,
    pectoralBacklight: 0.46,
    pectoralRimColor: [1.0, 0.78, 0.54],
    dorsalStartY: 0.48,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.75,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 20,
    caudalRayFreq: 30,
    dorsalAnalBacklight: 0.44,
    caudalBacklight: 0.46,
    rayContrast: 0.22,
    caudalHyalineClear: 0.16,
    finMarginTint: [1.0, 0.76, 0.50],
    iridescenceStrength: 0.05,
    iridescenceTint: [0.98, 0.80, 0.60],
  },
  // Gramma loreto: sheer hyaline golden pectorals; magenta anterior dorsal (dark spot kept crisp)
  // transitioning to translucent sunlit sunshine-gold rear dorsal, anal, and rounded caudal rays.
  'royal-gramma': {
    pectoralRootZ: 0.420956,
    pectoralRootY: -0.097426,
    pectoralRadius: 0.356921,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.70,
    pectoralWebAlpha: 0.32,
    pectoralRayAlphaBoost: 0.30,
    pectoralEdgeFade: 0.62,
    pectoralTexAlphaGain: 0.95,
    pectoralBacklight: 0.58,
    pectoralRimColor: [1.0, 0.90, 0.54],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.76,
    caudalStartS: 0.73,
    caudalEdgeS: 0.87,
    dorsalRayFreq: 22,
    caudalRayFreq: 32,
    dorsalAnalBacklight: 0.62,
    caudalBacklight: 0.68,
    rayContrast: 0.26,
    caudalHyalineClear: 0.28,
    finMarginTint: [1.0, 0.88, 0.60],
    iridescenceStrength: 0.17,
    iridescenceTint: [0.84, 0.64, 0.98],
  },
  // Pterapogon kauderni: ultra-delicate frosted-silver hyaline pectorals, elongated dorsal
  // banners, and deeply forked streamers with crisp pearlescent spots and jet-black leading rays.
  'banggai-cardinalfish': {
    pectoralRootZ: 0.460061,
    pectoralRootY: -0.16178,
    pectoralRadius: 0.327778,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.74,
    pectoralWebAlpha: 0.42,
    pectoralRayAlphaBoost: 0.30,
    pectoralEdgeFade: 0.48,
    pectoralTexAlphaGain: 1.75,
    pectoralBacklight: 0.46,
    pectoralRimColor: [0.84, 0.92, 0.98],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.76,
    caudalStartS: 0.70,
    caudalEdgeS: 0.86,
    dorsalRayFreq: 16,
    caudalRayFreq: 24,
    dorsalAnalBacklight: 0.46,
    caudalBacklight: 0.48,
    rayContrast: 0.18,
    caudalHyalineClear: 0.24,
    finMarginTint: [0.82, 0.90, 0.98],
    iridescenceStrength: 0.15,
    iridescenceTint: [0.80, 0.90, 1.0],
  },
  // Chromis viridis: glassy-clear hyaline cyan-mint pectorals and deeply forked aquamarine tail
  // with strong natural blue-green guanine iridescence across the flanks.
  'blue-green-chromis': {
    pectoralRootZ: 0.516544,
    pectoralRootY: -0.095588,
    pectoralRadius: 0.403156,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.72,
    pectoralWebAlpha: 0.38,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.56,
    pectoralTexAlphaGain: 0.92,
    pectoralBacklight: 0.44,
    pectoralRimColor: [0.58, 0.94, 0.96],
    dorsalStartY: 0.50,
    dorsalEdgeY: 0.82,
    caudalStartS: 0.73,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 19,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.52,
    rayContrast: 0.17,
    caudalHyalineClear: 0.30,
    finMarginTint: [0.54, 0.92, 0.96],
    iridescenceStrength: 0.24,
    iridescenceTint: [0.42, 0.94, 0.96],
  },
  // Nemateleotris magnifica: gossamer clear pectorals, whip-like translucent peach-ivory first
  // dorsal pennant, and scarlet-to-dark-rimmed translucent rear fins.
  firefish: {
    pectoralRootZ: 0.522073,
    pectoralRootY: -0.047985,
    pectoralRadius: 0.331226,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.70,
    pectoralWebAlpha: 0.36,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.58,
    pectoralTexAlphaGain: 0.90,
    pectoralBacklight: 0.42,
    pectoralRimColor: [0.98, 0.86, 0.82],
    dorsalStartY: 0.42,
    dorsalEdgeY: 0.74,
    caudalStartS: 0.75,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 20,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.44,
    caudalBacklight: 0.46,
    rayContrast: 0.16,
    caudalHyalineClear: 0.16,
    finMarginTint: [1.0, 0.64, 0.54],
    iridescenceStrength: 0.10,
    iridescenceTint: [0.94, 0.86, 0.96],
  },
  // Cryptocentrus cinctus: gossamer pale honey-amber translucent pectorals and tall scalloped
  // rounded dorsal/caudal fins with crisp fine rays and subtle pale-blue sheen.
  'yellow-watchman-goby': {
    pectoralRootZ: 0.437104,
    pectoralRootY: -0.074208,
    pectoralRadius: 0.395217,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.76,
    pectoralWebAlpha: 0.44,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.50,
    pectoralTexAlphaGain: 0.95,
    pectoralBacklight: 0.42,
    pectoralRimColor: [0.96, 0.90, 0.58],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.75,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 20,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.46,
    rayContrast: 0.18,
    caudalHyalineClear: 0.22,
    finMarginTint: [0.94, 0.88, 0.56],
    iridescenceStrength: 0.05,
    iridescenceTint: [0.64, 0.90, 0.98],
  },
  // Synchiropus splendidus: fan-like gossamer teal-and-amber rowing pectorals and electric-cyan
  // rimmed dorsal flag & patterned caudal fan with structural blue iridescence.
  'mandarin-dragonet': {
    pectoralRootZ: 0.413208,
    pectoralRootY: -0.060377,
    pectoralRadius: 0.411321,
    pectoralRayFreq: 28,
    pectoralBaseAlpha: 0.82,
    pectoralWebAlpha: 0.52,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.44,
    pectoralTexAlphaGain: 1.0,
    pectoralBacklight: 0.40,
    pectoralRimColor: [0.46, 0.88, 0.98],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.74,
    caudalEdgeS: 0.88,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.40,
    caudalBacklight: 0.42,
    rayContrast: 0.17,
    caudalHyalineClear: 0.10,
    finMarginTint: [0.36, 0.82, 1.0],
    iridescenceStrength: 0.18,
    iridescenceTint: [0.36, 0.84, 1.0],
  },
  // Ecsenius stigmatura: sheer smoky-amber hyaline pectorals and continuous delicate warm-honey
  // dorsal/anal & rounded caudal fin keeping the diagnostic dark tail-base spot crisp.
  'tailspot-blenny': {
    pectoralRootZ: 0.527239,
    pectoralRootY: -0.088643,
    pectoralRadius: 0.354648,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.74,
    pectoralWebAlpha: 0.42,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.52,
    pectoralTexAlphaGain: 0.94,
    pectoralBacklight: 0.38,
    pectoralRimColor: [0.88, 0.82, 0.72],
    dorsalStartY: 0.46,
    dorsalEdgeY: 0.78,
    caudalStartS: 0.78,
    caudalEdgeS: 0.91,
    dorsalRayFreq: 22,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.40,
    caudalBacklight: 0.46,
    rayContrast: 0.16,
    caudalHyalineClear: 0.22,
    finMarginTint: [0.86, 0.80, 0.70],
    iridescenceStrength: 0.04,
    iridescenceTint: [0.76, 0.84, 0.90],
  },
  // Pseudocheilinus hexataenia: nearly glass-clear rowing labrid pectorals, diagnostic
  // translucent emerald-mint rayed tail, and pale electric-blue dorsal/anal rim.
  'six-line-wrasse': {
    pectoralRootZ: 0.444142,
    pectoralRootY: -0.065395,
    pectoralRadius: 0.336603,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.68,
    pectoralWebAlpha: 0.34,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.58,
    pectoralTexAlphaGain: 0.90,
    pectoralBacklight: 0.38,
    pectoralRimColor: [0.68, 0.90, 0.96],
    dorsalStartY: 0.50,
    dorsalEdgeY: 0.82,
    caudalStartS: 0.76,
    caudalEdgeS: 0.90,
    dorsalRayFreq: 20,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.36,
    caudalBacklight: 0.48,
    rayContrast: 0.17,
    caudalHyalineClear: 0.20,
    finMarginTint: [0.46, 0.94, 0.78],
    iridescenceStrength: 0.14,
    iridescenceTint: [0.52, 0.86, 0.98],
  },
  // Oxycirrhites typus: broad coral-perching fan pectorals with thickened lower rays,
  // tufted spiny dorsal crown, and translucent pale-crimson crosshatched tail.
  'longnose-hawkfish': {
    pectoralRootZ: 0.279492,
    pectoralRootY: -0.108893,
    pectoralRadius: 0.302057,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.84,
    pectoralWebAlpha: 0.48,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.44,
    pectoralTexAlphaGain: 0.96,
    pectoralBacklight: 0.36,
    pectoralRimColor: [0.96, 0.76, 0.66],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.84,
    caudalStartS: 0.78,
    caudalEdgeS: 0.91,
    dorsalRayFreq: 20,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.38,
    caudalBacklight: 0.42,
    rayContrast: 0.16,
    caudalHyalineClear: 0.14,
    finMarginTint: [0.96, 0.56, 0.44],
    iridescenceStrength: 0.08,
    iridescenceTint: [0.92, 0.86, 0.88],
  },
  // Paracheilinus mccoskeri: crystal-clear rowing pectorals and diaphanous crimson-orange &
  // electric-blue-rimmed display dorsal sail & translucent ruby caudal fin.
  'mccoskers-flasher-wrasse': {
    pectoralRootZ: 0.488543,
    pectoralRootY: -0.047663,
    pectoralRadius: 0.366361,
    pectoralRayFreq: 24,
    pectoralBaseAlpha: 0.70,
    pectoralWebAlpha: 0.36,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.56,
    pectoralTexAlphaGain: 0.92,
    pectoralBacklight: 0.42,
    pectoralRimColor: [0.98, 0.78, 0.72],
    dorsalStartY: 0.44,
    dorsalEdgeY: 0.76,
    caudalStartS: 0.74,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 18,
    caudalRayFreq: 26,
    dorsalAnalBacklight: 0.48,
    caudalBacklight: 0.48,
    rayContrast: 0.18,
    caudalHyalineClear: 0.14,
    finMarginTint: [0.54, 0.74, 1.0],
    iridescenceStrength: 0.18,
    iridescenceTint: [0.88, 0.54, 0.96],
  },
  // Pseudanthias squamipinnis: sheer peach-clear pectorals and luminous tangerine-to-rose
  // dorsal/anal & deeply lunate lyre tail with sunlit coral-gold ray transmission.
  'lyretail-anthias': {
    pectoralRootZ: 0.539609,
    pectoralRootY: -0.119292,
    pectoralRadius: 0.424993,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.72,
    pectoralWebAlpha: 0.38,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.56,
    pectoralTexAlphaGain: 0.92,
    pectoralBacklight: 0.44,
    pectoralRimColor: [1.0, 0.80, 0.54],
    dorsalStartY: 0.48,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.72,
    caudalEdgeS: 0.87,
    dorsalRayFreq: 19,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.44,
    caudalBacklight: 0.50,
    rayContrast: 0.17,
    caudalHyalineClear: 0.12,
    finMarginTint: [1.0, 0.56, 0.62],
    iridescenceStrength: 0.15,
    iridescenceTint: [1.0, 0.72, 0.60],
  },
  // Centropyge loricula: translucent warm amber-orange pectorals and fiery scarlet rear dorsal/anal
  // fins transitioning into glowing electric-cobalt translucent margins.
  'flame-angelfish': {
    pectoralRootZ: 0.493646,
    pectoralRootY: -0.156403,
    pectoralRadius: 0.407436,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.80,
    pectoralWebAlpha: 0.48,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.46,
    pectoralTexAlphaGain: 0.96,
    pectoralBacklight: 0.38,
    pectoralRimColor: [1.0, 0.64, 0.34],
    dorsalStartY: 0.52,
    dorsalEdgeY: 0.82,
    caudalStartS: 0.76,
    caudalEdgeS: 0.90,
    dorsalRayFreq: 20,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.32,
    caudalBacklight: 0.36,
    rayContrast: 0.15,
    caudalHyalineClear: 0.04,
    finMarginTint: [0.36, 0.56, 1.0],
    iridescenceStrength: 0.11,
    iridescenceTint: [0.96, 0.48, 0.36],
  },
  // Chelmon rostratus: ultra-clear crystal-hyaline glass pectorals & signature glassy-clear
  // translucent caudal fin, with delicate pearlescent trailing dorsal/anal fins (ocellus preserved).
  'copperband-butterflyfish': {
    pectoralRootZ: 0.304433,
    pectoralRootY: -0.181281,
    pectoralRadius: 0.394089,
    pectoralRayFreq: 26,
    pectoralBaseAlpha: 0.68,
    pectoralWebAlpha: 0.32,
    pectoralRayAlphaBoost: 0.26,
    pectoralEdgeFade: 0.60,
    pectoralTexAlphaGain: 0.90,
    pectoralBacklight: 0.42,
    pectoralRimColor: [0.84, 0.92, 0.98],
    dorsalStartY: 0.50,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.76,
    caudalEdgeS: 0.89,
    dorsalRayFreq: 22,
    caudalRayFreq: 30,
    dorsalAnalBacklight: 0.42,
    caudalBacklight: 0.54,
    rayContrast: 0.18,
    caudalHyalineClear: 0.36,
    finMarginTint: [0.78, 0.90, 0.98],
    iridescenceStrength: 0.14,
    iridescenceTint: [0.78, 0.90, 0.98],
  },
  // Zebrasoma desjardinii: tall velvety dusky-olive patterned dorsal/anal sails with subtle
  // warm-amber backlit ray margins and finely rayed dark-speckled caudal edge.
  'desjardins-sailfin-tang': {
    pectoralRootZ: 0.45951,
    pectoralRootY: -0.175141,
    pectoralRadius: 0.366511,
    pectoralRayFreq: 30,
    pectoralBaseAlpha: 0.82,
    pectoralWebAlpha: 0.52,
    pectoralRayAlphaBoost: 0.24,
    pectoralEdgeFade: 0.44,
    pectoralTexAlphaGain: 1.0,
    pectoralBacklight: 0.32,
    pectoralRimColor: [0.84, 0.76, 0.52],
    dorsalStartY: 0.48,
    dorsalEdgeY: 0.80,
    caudalStartS: 0.77,
    caudalEdgeS: 0.90,
    dorsalRayFreq: 22,
    caudalRayFreq: 30,
    dorsalAnalBacklight: 0.28,
    caudalBacklight: 0.30,
    rayContrast: 0.16,
    caudalHyalineClear: 0.04,
    finMarginTint: [0.86, 0.78, 0.52],
    iridescenceStrength: 0.06,
    iridescenceTint: [0.74, 0.82, 0.86],
  },
  // Cephalopholis urodeta: semi-translucent dusky-crimson pectorals with warm amber-red outer
  // rays, and vermilion/wine-red dorsal, anal & rounded white-V broomtail with backlit trailing margin.
  'flagtail-grouper': {
    pectoralRootZ: 0.367491,
    pectoralRootY: -0.109244,
    pectoralRadius: 0.326064,
    pectoralRayFreq: 28,
    pectoralBaseAlpha: 0.94,
    pectoralWebAlpha: 0.74,
    pectoralRayAlphaBoost: 0.20,
    pectoralEdgeFade: 0.30,
    pectoralTexAlphaGain: 1.0,
    pectoralBacklight: 0.34,
    pectoralRimColor: [0.98, 0.46, 0.30],
    dorsalStartY: 0.50,
    dorsalEdgeY: 0.82,
    caudalStartS: 0.76,
    caudalEdgeS: 0.90,
    dorsalRayFreq: 18,
    caudalRayFreq: 28,
    dorsalAnalBacklight: 0.26,
    caudalBacklight: 0.30,
    rayContrast: 0.14,
    caudalHyalineClear: 0.0,
    finMarginTint: [0.98, 0.42, 0.28],
    iridescenceStrength: 0.06,
    iridescenceTint: [0.92, 0.62, 0.54],
  },
})

// Run once on the WebGPU model before sharing its swim clip across clones.
// The older rigs sweep equally far into and out of the trunk. Recenter that
// arc in spine space, retaining the keyed lift, twist and timing. The reduced
// sweep leaves room for the additional inside-fin flare during a sharp turn.
export function preparePectoralSweep(speciesId: string, model: Object3D, clip?: AnimationClip): void {
  const center = getWebGPUFishFinProfile(speciesId).pectoralSweepCenter
  if (center === undefined || !clip) return
  const delta = new Quaternion()
  const angles = new Euler(0, 0, 0, 'ZXY')
  for (const side of [1, -1]) {
    const joint = model.getObjectByName(side > 0 ? 'pectoral_L' : 'pectoral_R')
    if (!joint) continue
    const track = clip.tracks.find(t => t.name === `${joint.name}.quaternion`)
    if (!track || track.getValueSize() !== 4) continue
    const inverse = joint.quaternion.clone().invert()
    const values = track.values.slice()
    for (let i = 0; i < values.length; i += 4) {
      angles.setFromQuaternion(delta.fromArray(values, i).multiply(inverse))
      angles.z = angles.z * .5 - side * center
      delta.setFromEuler(angles).multiply(joint.quaternion).normalize().toArray(values, i)
    }
    track.values = values
  }
}

const finSpeciesByMaterial = new WeakMap<Material, string>()

function hasWebGPUFishFinProfile(speciesId: string): boolean {
  return speciesId in WEBGPU_FISH_FIN_PROFILES || speciesId in RIO_NEGRO_FISH_FIN_PROFILES
}

/** Tags template fish meshes during `gpu.prepareFish(id, model.scene)` so cloned instances carry their species ID. */
export function tagWebGPUFishFins(speciesId: string, root: Object3D): void {
  if (!hasWebGPUFishFinProfile(speciesId)) return
  root.traverse(object => {
    if (object instanceof Mesh) {
      object.userData.webgpuFishFinSpecies = speciesId
    }
  })
}

/** Registers cloned fish instance materials with their species ID during `gpu.prepare(root)`. */
export function registerWebGPUFishFins(object: Object3D): void {
  if (!(object instanceof Mesh)) return
  const id = object.userData.webgpuFishFinSpecies
  if (typeof id !== 'string' || !hasWebGPUFishFinProfile(id)) return
  const mats = Array.isArray(object.material) ? object.material : [object.material]
  for (const mat of mats) {
    finSpeciesByMaterial.set(mat, id)
  }
}

export function getWebGPUFishFinSpecies(material?: Material): string | undefined {
  return material ? finSpeciesByMaterial.get(material) : undefined
}

export function getWebGPUFishFinProfile(speciesId?: string): WebGPUFishFinProfile {
  if (speciesId && speciesId in WEBGPU_FISH_FIN_PROFILES) {
    return WEBGPU_FISH_FIN_PROFILES[speciesId]!
  }
  if (speciesId && speciesId in RIO_NEGRO_FISH_FIN_PROFILES) {
    return RIO_NEGRO_FISH_FIN_PROFILES[speciesId as keyof typeof RIO_NEGRO_FISH_FIN_PROFILES]!
  }
  return DEFAULT_WEBGPU_FISH_FIN_PROFILE
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * Pure TypeScript mirror of `evalMedianFin` for unit-testing dorsal/anal/caudal
 * thin-plane isolation, ray-ridge modulation, and backlit transmission bounds.
 */
export function evaluateMedianFinMask(
  p: Readonly<{ x: number; y: number; z: number }>,
  body: Readonly<{ snoutZ: number; bodyLength: number; bodyHalfHeight: number }>,
  profile: WebGPUFishFinProfile,
): { medianMask: number; dorsalAnalMask: number; caudalMask: number; rayRidge: number; backlight: number } {
  const safeLen = Math.max(body.bodyLength, 0.05)
  const safeH = Math.max(body.bodyHalfHeight, 0.05)
  const s = clamp01((body.snoutZ - p.z) / safeLen)
  const yAbs = Math.abs(p.y) / safeH
  const xThick = Math.abs(p.x) / safeLen
  const midline = 1 - smoothstepJS(0.012, 0.068, xThick)
  const afterHead = smoothstepJS(0.20, 0.34, s)
  const dorsalAnalMask = midline * afterHead * smoothstepJS(profile.dorsalStartY, profile.dorsalEdgeY, yAbs)
  const caudalMask = midline * smoothstepJS(profile.caudalStartS, profile.caudalEdgeS, s)
  const medianMask = Math.max(dorsalAnalMask, caudalMask)
  const cAft = Math.max(0.02, s - (profile.caudalStartS - 0.06))
  const cAngle = Math.atan2((p.y / safeH) * 0.85, cAft)
  const caudalRay = Math.pow(Math.max(0.5 + 0.5 * Math.cos(cAngle * profile.caudalRayFreq), 0.0001), 3)
  const slant = s * 1.18 - yAbs * 0.42
  const daRay = Math.pow(Math.max(0.5 + 0.5 * Math.cos(slant * profile.dorsalRayFreq * Math.PI * 2), 0.0001), 3)
  const caudalShare = caudalMask / Math.max(dorsalAnalMask + caudalMask, 0.001)
  const rayRidge = daRay + (caudalRay - daRay) * caudalShare
  const backlight = Math.max(dorsalAnalMask * profile.dorsalAnalBacklight, caudalMask * profile.caudalBacklight)
  return { medianMask, dorsalAnalMask, caudalMask, rayRidge, backlight }
}

/**
 * Pure TypeScript mirror of `evalPectoralFin` for unit-testing species hyaline
 * clarity, shoulder base grounding, radial ray boost, and trailing-edge feathering.
 */
export function evaluatePectoralFinOpacity(
  p: Readonly<{ y: number; z: number }>,
  texAlpha: number,
  profile: WebGPUFishFinProfile,
): { finalAlpha: number; rayStrength: number; radiusNorm: number } {
  const aft = Math.max(0.005, profile.pectoralRootZ - p.z)
  const rise = p.y - profile.pectoralRootY
  const r = clamp01(Math.hypot(aft, rise) / Math.max(profile.pectoralRadius, 0.05))
  const angle = Math.atan2(rise, aft)
  const rayPhase = 0.5 + 0.5 * Math.cos(angle * profile.pectoralRayFreq)
  const rayRidge = Math.pow(Math.max(rayPhase, 0.0001), 3)
  const rootMask = 1 - smoothstepJS(0.05, 0.34, r)
  const tipFade = 1 - profile.pectoralEdgeFade * smoothstepJS(0.56, 1.0, r)
  const rayWeight = smoothstepJS(0.08, 0.28, r) * (1 - 0.35 * smoothstepJS(0.84, 1.0, r))
  const structuralAlpha = (profile.pectoralWebAlpha + (profile.pectoralBaseAlpha - profile.pectoralWebAlpha) * rootMask)
    + rayRidge * profile.pectoralRayAlphaBoost * rayWeight
  const boostedTex = clamp01(texAlpha * profile.pectoralTexAlphaGain)
  const finalAlpha = Math.max(0, Math.min(0.94, boostedTex * structuralAlpha * tipFade))
  return { finalAlpha, rayStrength: rayRidge * rayWeight, radiusNorm: r }
}

const evalPectoralFin = wgslFn<[Node, Node, Node, Node, Node]>(`
fn evalPectoralFin(p: vec3f, root: vec3f, params: vec4f, edgeAndGain: vec2f, texAlpha: f32) -> vec4f {
  let aft = max(0.005, root.x - p.z);
  let rise = p.y - root.y;
  let r = clamp(length(vec2f(aft, rise)) / max(root.z, 0.05), 0.0, 1.0);
  let angle = atan2(rise, aft);
  let rayPhase = 0.5 + 0.5 * cos(angle * params.x);
  let rayRidge = pow(max(rayPhase, 0.0001), 3.0);
  let rootMask = 1.0 - smoothstep(0.05, 0.34, r);
  let tipFade = 1.0 - edgeAndGain.x * smoothstep(0.56, 1.0, r);
  let rayWeight = smoothstep(0.08, 0.28, r) * (1.0 - 0.35 * smoothstep(0.84, 1.0, r));
  let structuralAlpha = mix(params.z, params.y, rootMask) + rayRidge * params.w * rayWeight;
  let boostedTex = clamp(texAlpha * edgeAndGain.y, 0.0, 1.0);
  let finalAlpha = clamp(boostedTex * structuralAlpha * tipFade, 0.0, 0.94);
  return vec4f(finalAlpha, rayRidge * rayWeight, 1.0 - rayRidge, r);
}`)

const evalMedianFin = wgslFn<[Node, Node, Node, Node]>(`
fn evalMedianFin(p: vec3f, body: vec3f, region: vec4f, rays: vec4f) -> vec4f {
  let safeLen = max(body.y, 0.05);
  let safeH = max(body.z, 0.05);
  let s = clamp((body.x - p.z) / safeLen, 0.0, 1.0);
  let yAbs = abs(p.y) / safeH;
  let xThick = abs(p.x) / safeLen;
  let midline = 1.0 - smoothstep(0.012, 0.068, xThick);
  let afterHead = smoothstep(0.20, 0.34, s);
  let dorsalAnalMask = midline * afterHead * smoothstep(region.x, region.y, yAbs);
  let caudalMask = midline * smoothstep(region.z, region.w, s);
  let medianMask = max(dorsalAnalMask, caudalMask);
  let cAft = max(0.02, s - (region.z - 0.06));
  let cAngle = atan2((p.y / safeH) * 0.85, cAft);
  let caudalRay = pow(max(0.5 + 0.5 * cos(cAngle * rays.y), 0.0001), 3.0);
  let slant = s * 1.18 - yAbs * 0.42;
  let daRay = pow(max(0.5 + 0.5 * cos(slant * rays.x * 6.2831853), 0.0001), 3.0);
  let caudalShare = caudalMask / max(dorsalAnalMask + caudalMask, 0.001);
  let rayRidge = mix(daRay, caudalRay, caudalShare);
  let outerDorsal = smoothstep(min(0.95, region.x + 0.14), 0.98, yAbs) * dorsalAnalMask;
  let outerCaudal = smoothstep(min(0.96, region.z + 0.08), 0.99, s) * caudalMask;
  let outerMargin = max(outerDorsal, outerCaudal);
  let backlight = max(dorsalAnalMask * rays.z, caudalMask * rays.w);
  return vec4f(medianMask, rayRidge, backlight, outerMargin);
}`)

/**
 * Applies species-accurate WebGPU fin translucency, radial ray structure, and
 * restrained guanine iridescence to fish body and pectoral fin node materials (`AQ-72`).
 */
export function applyWebGPUFishFinOptics(
  node: MeshStandardNodeMaterial,
  fishUniforms: FishFlexUniforms,
  speciesId: string | undefined,
  isEye: boolean,
  isFin: boolean,
  color: Node<'vec3'>,
  up: Node<'float'>,
  below: Node<'float'>,
  sun: Node<'float'>,
  rim: Node<'float'>,
  skin: Node<'float'>,
  alpha: Node<'float'>,
  sandBounceTint: Node<'vec3'>,
  emission: Node<'vec3'>,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  if (isEye) return { color, emission }
  const profile = getWebGPUFishFinProfile(speciesId)
  const p = positionGeometry
  const luma = color.r.mul(0.2126).add(color.g.mul(0.7152)).add(color.b.mul(0.0722))
  const pigmentGate = smoothstep(0.035, 0.16, luma)

  if (isFin) {
    const texGain = node.defines?.CARDINAL_FIN
      ? Math.max(profile.pectoralTexAlphaGain, 1.75)
      : profile.pectoralTexAlphaGain
    const pec = evalPectoralFin(
      p,
      vec3(profile.pectoralRootZ, profile.pectoralRootY, profile.pectoralRadius),
      vec4(
        profile.pectoralRayFreq,
        profile.pectoralBaseAlpha,
        profile.pectoralWebAlpha,
        profile.pectoralRayAlphaBoost,
      ),
      vec4(profile.pectoralEdgeFade, texGain, 0, 0).xy,
      alpha,
    ) as Node<'vec4'>

    const finalAlpha = pec.x
    const rayStrength = pec.y
    const webFactor = pec.z
    const radiusNorm = pec.w

    if (node.transparent) {
      node.opacityNode = finalAlpha
    }

    // Subtle ray-ridge highlight vs sheer translucent inter-ray membrane.
    const rayTint = mix(float(0.86), float(1.18), rayStrength)
    let nextColor = color.mul(rayTint)
    if (speciesId === 'blue-tang') {
      // Authentic Paracanthurus hepatus pectoral fan: deep navy shoulder base transitioning
      // to bright sunlit canary-yellow outer rays and a gossamer clear outermost margin.
      const yellowBand = smoothstep(0.32, 0.72, radiusNorm).mul(smoothstep(0.98, 0.78, radiusNorm))
      const baseInk = smoothstep(0.38, 0.08, radiusNorm)
      nextColor = mix(nextColor, vec3(0.04, 0.11, 0.28), baseInk.mul(0.55))
      nextColor = mix(nextColor, vec3(1.02, 0.84, 0.14).mul(rayTint), yellowBand.mul(0.82))
    }
    const backlitWeb = float(profile.pectoralBacklight)
      .mul(sun.mul(0.38).add(below.mul(0.34)).add(rim.pow(1.55).mul(0.46)).add(0.22))
      .mul(mix(float(0.72), float(1.22), webFactor))
    const rimGlow = vec3(...profile.pectoralRimColor)
      .mul(rim.pow(1.95).mul(0.32).add(rayStrength.mul(0.22)))
      .mul(sun.mul(0.52).add(0.48))
      .mul(smoothstep(0.12, 0.85, radiusNorm))
      .mul(finalAlpha.max(0.22))
    const nextEmission = emission
      .add(nextColor.mul(sandBounceTint).mul(skin).mul(backlitWeb).mul(pigmentGate))
      .add(rimGlow)

    return { color: nextColor, emission: nextEmission }
  }

  // Body primitive: isolate thin dorsal, anal, pelvic & caudal fins along the median plane
  // while keeping depthWrite=true (zero sorting/picking regressions).
  const median = evalMedianFin(
    p,
    vec3(
      fishUniforms.uFlexSnoutZ.value,
      fishUniforms.uFlexBodyLength.value,
      fishUniforms.uFlexBodyHalfHeight.value,
    ),
    vec4(profile.dorsalStartY, profile.dorsalEdgeY, profile.caudalStartS, profile.caudalEdgeS),
    vec4(
      profile.dorsalRayFreq,
      profile.caudalRayFreq,
      profile.dorsalAnalBacklight,
      profile.caudalBacklight,
    ),
  ) as Node<'vec4'>

  const medianMask = median.x
  const rayRidge = median.y
  const backlight = median.z
  const outerMargin = median.w

  // Structural bony fin-ray relief (crisp bright ray ribs over thinner inter-ray web).
  const rayShade = mix(
    float(1 - profile.rayContrast * 0.55),
    float(1 + profile.rayContrast * 0.65),
    rayRidge,
  )
  let nextColor = mix(color, color.mul(rayShade), medianMask.mul(pigmentGate))

  // For genuinely glassy-tailed species (e.g. Copperband, Chromis, Banggai, Cardinal tetra, Wild angelfish),
  // subtly let habitat water (marine aqua or warm Rio Negro tea) transmit through the outermost inter-ray membrane
  // while preserving crisp solid fin rays.
  if (profile.caudalHyalineClear > 0) {
    const hyalineWeb = rayRidge.oneMinus().mul(outerMargin).mul(pigmentGate).mul(profile.caudalHyalineClear)
    const waterTint = profile.hyalineWaterTint ?? [0.24, 0.52, 0.68]
    nextColor = mix(nextColor, vec3(waterTint[0], waterTint[1], waterTint[2]), hyalineWeb)
  }

  // Backlit subsurface light filtering through the thin median fin web + species edge tint.
  const webTransmittance = mix(float(0.62), float(1.22), rayRidge.oneMinus())
  const finBacklit = nextColor
    .mul(sandBounceTint)
    .mul(skin)
    .mul(backlight)
    .mul(webTransmittance)
    .mul(sun.mul(0.46).add(below.mul(0.36)).add(rim.pow(1.60).mul(0.52)).add(0.18))
    .mul(pigmentGate)

  const finMarginGlow = vec3(...profile.finMarginTint)
    .mul(outerMargin)
    .mul(rim.pow(1.80).mul(0.36).add(rayRidge.mul(0.16)))
    .mul(sun.mul(0.58).add(0.42))
    .mul(pigmentGate)

  // Restrained view-angle-dependent guanine iridescence on body scales (peaks at mid-grazing
  // angle rather than washing out front-facing albedo or forming a rainbow overlay).
  const guanineBand = smoothstep(0.18, 0.72, rim).mul(smoothstep(0.76, 0.99, rim).mul(0.42).oneMinus())
  const guanineSheen = vec3(...profile.iridescenceTint)
    .mul(profile.iridescenceStrength)
    .mul(guanineBand)
    .mul(sun.mul(0.55).add(0.45))
    .mul(skin)
    .mul(pigmentGate)
    .mul(medianMask.mul(0.45).oneMinus())

  const nextEmission = emission.add(finBacklit).add(finMarginGlow).add(guanineSheen)
  return { color: nextColor, emission: nextEmission }
}
