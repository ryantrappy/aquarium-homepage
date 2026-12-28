import { setSurfaceInputs } from './surface-inputs'
import * as THREE from 'three'
import {
  advanceFishFlexTime,
  evaluateLighthillFlexParams,
  flexPhaseForInstance,
  FLEX_MOUTH_RETRACTION_RATIO,
  MAX_FLEX_GILL_OFFSET_BL,
  MAX_FLEX_MOUTH_DROP_BL,
  type FishFlexGaitParams,
  type FishFlexInput,
  type FishFlexValues,
} from './fish-body-flex'
import { SPECIES_BEHAVIOR_IDS, type SpeciesBehaviorId } from '../../lib/fish-behavior'
import { SPECIES_LOCOMOTION_SIGNATURES } from './species-locomotion-extensions'
import { bindWebGPUFishFace, type WebGPUFishFaceUniforms } from './webgpu-fish-face'

/**
 * GPU vertex flex & buccal-opercular articulation for fish (AQ-12 / AQ-49 / AQ-74).
 *
 * A post-skinning `onBeforeCompile` patch on each fish's `SkinnedMesh`
 * material displaces vertices laterally (object-space X) with the
 * Lighthill travelling wave from `fish-body-flex.ts`, plus natural
 * swim-synchronized operculum (gill-cover) abduction and mandibular
 * lower-jaw hinge opening (AQ-74 AC #2 & #3).
 */

export type FishFlexUniforms = {
  uFlexTime: { value: number }
  uFlexFrequencyHz: { value: number }
  uFlexWaveNumber: { value: number }
  uFlexTailAmplitude: { value: number }
  uFlexEnvelopeA: { value: number }
  uFlexEnvelopeP: { value: number }
  uFlexPhase: { value: number }
  uFlexSnoutZ: { value: number }
  uFlexTailZ: { value: number }
  uFlexBodyLength: { value: number }
  uFlexBodyHalfHeight: { value: number }
  uFlexFinRippleAmp: { value: number }
  uFlexGillAmplitude: { value: number }
  uFlexMouthAmplitude: { value: number }
  uFlexEnabled: { value: number }
  webgpuFace?: WebGPUFishFaceUniforms
}

export type FishFlexBinding = Readonly<{
  /** Object-space body length (z-extent) the amplitudes are scaled by. */
  bodyLength: number
  /** Deterministic per-instance wave phase, in [0, 2π). */
  phaseRad: number
  /** Current accumulated simulation time driving the wave. */
  flexTimeSeconds: number
  /**
   * Updates uniforms from the evaluated gait values. `dtSeconds` is raw
   * simulation time (1/60 s per step); `dt <= 0` freezes the phase, and
   * `reducedMotion` neutralises the amplitude to zero.
   */
  update(values: FishFlexValues, dtSeconds: number, reducedMotion: boolean, nipPulse?: number, speedNorm?: number): void
  /** Sets a deterministic absolute scene time while preserving the base phase. */
  seek(timeSeconds: number): void
  /** Prepare the current post-skinning shader displacement once per mesh/frame
   * for caption projection. Unbound meshes need no deformation callback. */
  vertexDeformerFor(mesh: THREE.Mesh): ((position: THREE.Vector3) => void) | undefined
  /** Disposes the cloned materials and restores the originals. */
  dispose(): void
}>

const FLEX_PROGRAM_CACHE_KEY = 'fish-flex-v1'

// Linear-light pigment response for the AQ-168 orange skin and fins.
// Keep the neutral bars, black margins and eye reflections out of the tint.
export const CLOWNFISH_ORANGE = [0.96, 0.69, 0.72] as const

export type FishMaterialPartRole = 'body' | 'fin' | 'eye'

export type SpeciesOpticalProfile = Readonly<{
  normalStrength?: number
  iridescence: number
  iridescenceIOR: number
  iridescenceThicknessRange: readonly [number, number]
  clearcoat: number
  clearcoatRoughness: number
  sheen: number
  sheenColorHex: number
}>

const DEFAULT_OPTICAL_PROFILE: SpeciesOpticalProfile = {
  iridescence: 0.12,
  iridescenceIOR: 1.83,
  iridescenceThicknessRange: [180, 320],
  clearcoat: 0.11,
  clearcoatRoughness: 0.88,
  sheen: 0.06,
  sheenColorHex: 0x9ec8e0,
}

export const SPECIES_OPTICAL_PROFILES: Readonly<Record<string, SpeciesOpticalProfile>> = {
  'blue-green-chromis': {
    iridescence: 0.48,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [190, 340],
    clearcoat: 0.12,
    clearcoatRoughness: 0.84,
    sheen: 0.08,
    sheenColorHex: 0x56c8d8,
  },
  'mandarin-dragonet': {
    iridescence: 0.34,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [210, 360],
    clearcoat: 0.14,
    clearcoatRoughness: 0.82,
    sheen: 0.07,
    sheenColorHex: 0x4ca8e8,
  },
  'mccoskers-flasher-wrasse': {
    iridescence: 0.38,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [200, 355],
    clearcoat: 0.12,
    clearcoatRoughness: 0.86,
    sheen: 0.08,
    sheenColorHex: 0xe078a8,
  },
  'lyretail-anthias': {
    iridescence: 0.36,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [195, 340],
    clearcoat: 0.11,
    clearcoatRoughness: 0.88,
    sheen: 0.08,
    sheenColorHex: 0xf08c54,
  },
  'blue-tang': {
    iridescence: 0.16,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [185, 315],
    clearcoat: 0.10,
    clearcoatRoughness: 0.90,
    sheen: 0.06,
    sheenColorHex: 0x4890e8,
  },
  'flame-angelfish': {
    iridescence: 0.24,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [200, 345],
    clearcoat: 0.11,
    clearcoatRoughness: 0.88,
    sheen: 0.06,
    sheenColorHex: 0xe86038,
  },
  'six-line-wrasse': {
    iridescence: 0.24,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [190, 330],
    clearcoat: 0.11,
    clearcoatRoughness: 0.86,
    sheen: 0.06,
    sheenColorHex: 0x62a8d8,
  },
  'royal-gramma': {
    iridescence: 0.20,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [205, 340],
    clearcoat: 0.11,
    clearcoatRoughness: 0.88,
    sheen: 0.06,
    sheenColorHex: 0xa458d0,
  },
  'banggai-cardinalfish': {
    iridescence: 0.24,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [180, 310],
    clearcoat: 0.10,
    clearcoatRoughness: 0.90,
    sheen: 0.05,
    sheenColorHex: 0x98b0c8,
  },
  'copperband-butterflyfish': {
    iridescence: 0.20,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [185, 315],
    clearcoat: 0.10,
    clearcoatRoughness: 0.90,
    sheen: 0.05,
    sheenColorHex: 0xd8c298,
  },
  firefish: {
    iridescence: 0.18,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [190, 325],
    clearcoat: 0.11,
    clearcoatRoughness: 0.88,
    sheen: 0.06,
    sheenColorHex: 0xe898a8,
  },
  'yellow-tang': {
    // The proof tang's 256 px normal map has barely two texels per scale.
    // Keep the relief subtle so the regular grid doesn't overpower the pigment.
    normalStrength: 0.22,
    iridescence: 0.06,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [180, 290],
    clearcoat: 0.09,
    clearcoatRoughness: 0.92,
    sheen: 0.05,
    sheenColorHex: 0xe6d458,
  },
  'desjardins-sailfin-tang': {
    iridescence: 0.08,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [185, 305],
    clearcoat: 0.10,
    clearcoatRoughness: 0.90,
    sheen: 0.06,
    sheenColorHex: 0xc8b478,
  },
  'ocellaris-clownfish': {
    iridescence: 0.05,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [175, 275],
    clearcoat: 0.14,
    clearcoatRoughness: 0.84,
    sheen: 0.05,
    sheenColorHex: 0xd87a38,
  },
  'yellow-watchman-goby': {
    iridescence: 0.06,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [180, 295],
    clearcoat: 0.10,
    clearcoatRoughness: 0.92,
    sheen: 0.04,
    sheenColorHex: 0xd8c258,
  },
  'tailspot-blenny': {
    iridescence: 0.06,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [180, 295],
    clearcoat: 0.10,
    clearcoatRoughness: 0.92,
    sheen: 0.04,
    sheenColorHex: 0xa89888,
  },
  'flagtail-grouper': {
    normalStrength: 0.55,
    iridescence: 0.10,
    iridescenceIOR: 1.83,
    iridescenceThicknessRange: [185, 310],
    clearcoat: 0.14,
    clearcoatRoughness: 0.82,
    sheen: 0.06,
    sheenColorHex: 0xd85842,
  },
}

/**
 * Classifies a mesh/material name into one of the canonical Fish Material Contract part roles (`AQ-70.8`).
 */
export function classifyFishMaterialPartRole(meshName = '', materialName = ''): FishMaterialPartRole {
  const words = `${meshName} ${materialName}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  if (words.some(w => w === 'eye' || w === 'eyes' || w === 'cornea' || w === 'iris' || w === 'pupil')) {
    return 'eye'
  }
  if (
    words.some(
      w =>
        w === 'fin' ||
        w === 'fins' ||
        w === 'dorsal' ||
        w === 'anal' ||
        w === 'caudal' ||
        w === 'pectoral' ||
        w === 'pelvic' ||
        w === 'tail',
    )
  ) {
    return 'fin'
  }
  return 'body'
}

/**
 * Upgrades a standard fish material into a `THREE.MeshPhysicalMaterial` configured for
 * wet mucus clearcoat (n ≈ 1.35), species-selective guanine iridescence (n ≈ 1.83),
 * backlit fin sheen, and ultra-glossy cornea highlights (`AQ-70.8` / `AQ-72`).
 * Gracefully preserves present maps and falls back cleanly when optional maps are absent.
 */
export function upgradeFishMaterialForPhotorealism(
  source: THREE.MeshStandardMaterial,
  speciesId: string,
  partRole: FishMaterialPartRole = 'body',
): THREE.MeshPhysicalMaterial {
  const profile = SPECIES_OPTICAL_PROFILES[speciesId] ?? DEFAULT_OPTICAL_PROFILE
  const physical = new THREE.MeshPhysicalMaterial()
  // Standard.copy resets the defines, including Three's PHYSICAL flag.
  const defines = physical.defines
  THREE.MeshStandardMaterial.prototype.copy.call(physical, source)
  physical.defines = { ...defines }
  if (speciesId === 'ocellaris-clownfish' && partRole !== 'eye') physical.defines.CLOWNFISH = 1

  const setThicknessRange = (minNm: number, maxNm: number) => {
    const target = physical as THREE.MeshPhysicalMaterial & {
      iridescenceThicknessMinimum?: number
      iridescenceThicknessMaximum?: number
    }
    if ('iridescenceThicknessMinimum' in target && 'iridescenceThicknessMaximum' in target) {
      target.iridescenceThicknessMinimum = minNm
      target.iridescenceThicknessMaximum = maxNm
    } else {
      physical.iridescenceThicknessRange = [minNm, maxNm]
    }
  }

  if (partRole === 'eye') {
    physical.defines.FISH_EYE = 1
    physical.ior = 1.38
    physical.roughness = Math.min(source.roughness ?? 0.2, 0.04)
    physical.metalness = Math.min(source.metalness ?? 0.05, 0.08)
    physical.clearcoat = 0.92
    physical.clearcoatRoughness = 0.03
    physical.iridescence = 0.08
    physical.iridescenceIOR = 1.83
    setThicknessRange(180, 280)
    return physical
  }

  if (partRole === 'fin') {
    physical.ior = 1.35
    physical.defines.FISH_FIN = 1
    physical.side = THREE.DoubleSide
    if (source.transparent) {
      // Translucent hyaline pectoral/rayed fin sub-primitive: soft backlit sheen, zero depth-buffer blockout
      physical.transparent = true
      physical.depthWrite = false
      if (speciesId === 'banggai-cardinalfish') physical.defines.CARDINAL_FIN = 1
      else physical.opacity *= 0.78
      physical.clearcoat = 0.14
      physical.clearcoatRoughness = 0.24
    } else {
      physical.clearcoat = 0.24
      physical.clearcoatRoughness = 0.16
    }
    physical.iridescence = Number((profile.iridescence * 0.65).toFixed(3))
    physical.iridescenceIOR = profile.iridescenceIOR
    setThicknessRange(profile.iridescenceThicknessRange[0], profile.iridescenceThicknessRange[1])
    physical.sheen = Math.max(0.42, profile.sheen)
    physical.sheenRoughness = 0.32
    physical.sheenColor.setHex(profile.sheenColorHex)
    return physical
  }

  // Default 'body' role (including unified single-primitive <species>_body meshes where
  // packed ORM green channel encodes 0.035 cornea gloss, ~0.26 flank scale mucus, and ~0.38 fin membranes):
  physical.ior = 1.35
  physical.clearcoat = profile.clearcoat
  physical.clearcoatRoughness = profile.clearcoatRoughness
  if (source.roughnessMap) {
    physical.clearcoatRoughnessMap = source.roughnessMap
  }
  if (source.normalMap) {
    if (profile.normalStrength !== undefined) physical.normalScale.multiplyScalar(profile.normalStrength)
    physical.clearcoatNormalMap = source.normalMap
    physical.clearcoatNormalScale.copy(physical.normalScale).multiplyScalar(0.75)
  }
  physical.iridescence = profile.iridescence
  physical.iridescenceIOR = profile.iridescenceIOR
  setThicknessRange(profile.iridescenceThicknessRange[0], profile.iridescenceThicknessRange[1])
  physical.sheen = profile.sheen
  physical.sheenRoughness = 0.62
  physical.sheenColor.setHex(profile.sheenColorHex)
  return physical
}

/** CPU counterpart of FLEX_VERTEX_DISPLACEMENT. Preparing once per mesh keeps
 * uniform reads and the frame-constant respiratory trig out of the vertex loop.
 * This is screen geometry, not a navigation/body-envelope proof. */
function prepareFishFlexVertex(u: FishFlexUniforms): ((position: THREE.Vector3) => void) | undefined {
  const enabled = u.uFlexEnabled.value
  if (!enabled) return undefined
  const smooth = THREE.MathUtils.smoothstep
  const snout = u.uFlexSnoutZ.value, length = u.uFlexBodyLength.value, halfHeight = u.uFlexBodyHalfHeight.value
  const tail = u.uFlexTailAmplitude.value, envelopeA = u.uFlexEnvelopeA.value, envelopeP = u.uFlexEnvelopeP.value
  const waveNumber = u.uFlexWaveNumber.value, finAmplitude = u.uFlexFinRippleAmp.value
  const resp = 2 * Math.PI * u.uFlexFrequencyHz.value * u.uFlexTime.value - u.uFlexPhase.value
  const gillPulse = u.webgpuFace?.gill.value ?? u.uFlexGillAmplitude.value * (.5 - .5 * Math.cos(resp - 1.57079632679))
  const mouthPulse = u.webgpuFace?.mouth.value ?? u.uFlexMouthAmplitude.value * (.5 - .5 * Math.cos(resp))
  return position => {
    const s = THREE.MathUtils.clamp((snout - position.z) / length, 0, 1)
    const env = tail * (envelopeA + (1 - envelopeA) * Math.pow(s, envelopeP))
    const phase = waveNumber * s - resp
    const yNorm = position.y / halfHeight
    // These are exact zero regions of the shader masks, not vertex sampling.
    const fin = finAmplitude && Math.abs(yNorm) > .55
      ? finAmplitude * smooth(Math.abs(yNorm), .55, .95) * Math.sin(phase - 1.57079632679) : 0
    const gill = gillPulse && s > .14 && s < .29 && Math.abs(yNorm + .10) < .52
      ? (position.x >= 0 ? 1 : -1) * gillPulse * smooth(s, .14, .20) * (1 - smooth(s, .23, .29)) * (1 - smooth(Math.abs(yNorm + .10), .20, .52)) : 0
    const mouth = mouthPulse && s < .075 && yNorm > -.48 && yNorm < .02
      ? mouthPulse * (1 - smooth(s, .015, .075)) * smooth(yNorm, -.48, -.06) * (1 - smooth(yNorm, -.03, .02)) : 0
    position.x += ((env ? env * Math.sin(phase) : 0) + fin + gill) * enabled
    position.y -= mouth * enabled
    position.z -= mouth * FLEX_MOUTH_RETRACTION_RATIO * enabled
  }
}

export function evaluateFishFlexVertex(position: THREE.Vector3, uniforms: FishFlexUniforms): void {
  prepareFishFlexVertex(uniforms)?.(position)
}

const FLEX_VERTEX_PRELUDE = `
varying float vFinMembrane;
uniform float uFlexTime;
uniform float uFlexFrequencyHz;
uniform float uFlexWaveNumber;
uniform float uFlexTailAmplitude;
uniform float uFlexEnvelopeA;
uniform float uFlexEnvelopeP;
uniform float uFlexPhase;
uniform float uFlexSnoutZ;
uniform float uFlexTailZ;
uniform float uFlexBodyLength;
uniform float uFlexBodyHalfHeight;
uniform float uFlexFinRippleAmp;
uniform float uFlexGillAmplitude;
uniform float uFlexMouthAmplitude;
uniform float uFlexEnabled;
`

const FLEX_VERTEX_DISPLACEMENT = `
{
  float flexS = clamp((uFlexSnoutZ - transformed.z) / uFlexBodyLength, 0.0, 1.0);
  float flexEnv = uFlexTailAmplitude * (uFlexEnvelopeA + (1.0 - uFlexEnvelopeA) * pow(flexS, uFlexEnvelopeP));
  float flexPhase = uFlexWaveNumber * flexS - 6.283185307179586 * uFlexFrequencyHz * uFlexTime + uFlexPhase;
  float flexWave = flexEnv * sin(flexPhase);
  float flexYNorm = transformed.y / uFlexBodyHalfHeight;
  float flexFinMask = smoothstep(0.55, 0.95, abs(flexYNorm));
  // Single-piece fish have thin dorsal, anal and caudal fins. Use rest
  // coordinates so bending a tail never changes its optical thickness.
  float midline = 1.0 - smoothstep(0.012, 0.072, abs(position.x) / uFlexBodyLength);
  float edge = smoothstep(0.52, 0.87, abs(position.y) / uFlexBodyHalfHeight);
  float tail = smoothstep(0.75, 0.91, (uFlexSnoutZ - position.z) / uFlexBodyLength);
  vFinMembrane = midline * max(edge, tail);
  float flexFin = uFlexFinRippleAmp * flexFinMask * sin(flexPhase - 1.57079632679);

  // AQ-74 buccal-opercular ventilation synchronized to the swim cycle:
  // Mouth inhalation (mandibular hinge opening) leads operculum lateral abduction by 90 deg (pi/2).
  float flexRespPhase = 6.283185307179586 * uFlexFrequencyHz * uFlexTime - uFlexPhase;
  float flexGillMask = smoothstep(0.14, 0.20, flexS) * (1.0 - smoothstep(0.23, 0.29, flexS))
    * (1.0 - smoothstep(0.20, 0.52, abs(flexYNorm + 0.10)));
  float flexGillPulse = 0.5 - 0.5 * cos(flexRespPhase - 1.57079632679);
  float flexSideSign = transformed.x >= 0.0 ? 1.0 : -1.0;
  float flexGill = flexSideSign * uFlexGillAmplitude * flexGillMask * flexGillPulse;

  float flexMouthMask = (1.0 - smoothstep(0.015, 0.075, flexS))
    * smoothstep(-0.48, -0.06, flexYNorm) * (1.0 - smoothstep(-0.03, 0.02, flexYNorm));
  float flexMouthPulse = 0.5 - 0.5 * cos(flexRespPhase);
  float flexMouth = uFlexMouthAmplitude * flexMouthMask * flexMouthPulse;

  transformed.x += (flexWave + flexFin + flexGill) * uFlexEnabled;
  transformed.y -= flexMouth * uFlexEnabled;
  transformed.z -= flexMouth * ${FLEX_MOUTH_RETRACTION_RATIO} * uFlexEnabled;
}
`

export function patchFishFlexShader(
  shader: { vertexShader: string; fragmentShader?: string; uniforms: Record<string, unknown> },
  uniforms: FishFlexUniforms,
): boolean {
  if (!shader.vertexShader.includes('#include <skinning_vertex>')) return false
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader = FLEX_VERTEX_PRELUDE + shader.vertexShader
  shader.vertexShader = shader.vertexShader.replace(
    '#include <skinning_vertex>',
    `#include <skinning_vertex>\n${FLEX_VERTEX_DISPLACEMENT}`,
  )
  if (typeof shader.fragmentShader === 'string') {
    shader.fragmentShader = 'varying float vFinMembrane;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
#ifdef CLOWNFISH
  float orange = smoothstep(0.08, 0.32, diffuseColor.r - diffuseColor.g);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(${CLOWNFISH_ORANGE.join(', ')}), orange);
#endif`,
    )
    if (shader.fragmentShader.includes('#include <lights_physical_fragment>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
{
  #ifndef FISH_EYE
    // Leave low-roughness cornea texels in unified meshes polished.
    float skin = smoothstep(0.09, 0.23, roughnessFactor);
    material.roughness = max(material.roughness, 0.54 * skin);
    #ifdef USE_CLEARCOAT
      material.clearcoatRoughness = max(material.clearcoatRoughness, 0.46 * skin);
    #endif
  #endif
  vec3 fishNdx = dFdx(nonPerturbedNormal);
  vec3 fishNdy = dFdy(nonPerturbedNormal);
  float fishNVar = clamp(dot(fishNdx, fishNdx) + dot(fishNdy, fishNdy), 0.0, 1.0);
  material.roughness = clamp(sqrt(material.roughness * material.roughness + fishNVar * 0.65), material.roughness, 0.96);
  #ifdef USE_CLEARCOAT
    material.clearcoatRoughness = clamp(sqrt(material.clearcoatRoughness * material.clearcoatRoughness + fishNVar * 0.85), material.clearcoatRoughness, 0.96);
  #endif
}`,
      )
    }
    if (shader.fragmentShader.includes('#include <lights_fragment_end>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
{
  float fishNdotV = clamp(abs(dot(normalize(geometryNormal), normalize(geometryViewDir))), 0.0, 1.0);
  float fishRimSafe = smoothstep(0.08, 0.40, fishNdotV);
  #ifdef FISH_EYE
    float fishSkin = 0.0;
  #else
    float fishSkin = smoothstep(0.09, 0.23, roughnessFactor);
  #endif
  #ifdef CARDINAL_FIN
    // The atlas has very faint rays. Keep its clear gaps and limit opacity
    // even where the silver ribs face the camera.
    diffuseColor.a = min(0.78, diffuseColor.a * 2.15);
    reflectedLight.indirectDiffuse += vec3(0.24, 0.28, 0.32) * diffuseColor.a;
  #endif
  #ifdef FISH_FIN
    float membrane = 1.0;
  #else
    float membrane = vFinMembrane;
  #endif
  // Diffuse sand bounce and thin-tissue backlight retain the albedo
  // pattern without making the depth-writing flank transparent.
  float below = max(0.0, -inverseTransformDirection(geometryNormal, viewMatrix).y);
  reflectedLight.indirectDiffuse += material.diffuseColor * fishSkin *
    (0.10 + 0.34 * below + membrane * (0.36 + 0.26 * below));
  float glint = mix(1.0, 0.07 + 0.16 * smoothstep(0.015, 0.18, luminance(material.diffuseColor)), fishSkin);
  reflectedLight.indirectSpecular *= glint * mix(0.18, 1.0, fishRimSafe);
  reflectedLight.directSpecular *= glint * mix(0.32, 1.0, fishRimSafe);
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= glint * mix(0.15, 1.0, fishRimSafe);
    clearcoatSpecularDirect *= glint * mix(0.30, 1.0, fishRimSafe);
  #endif
  #ifdef USE_SHEEN
    sheenSpecularDirect *= glint * fishRimSafe;
    sheenSpecularIndirect *= glint * fishRimSafe;
  #endif
}`,
      )
    }
  }
  return true
}

function getFlexGait(speciesId: string): FishFlexGaitParams | undefined {
  if (!(SPECIES_BEHAVIOR_IDS as readonly string[]).includes(speciesId)) return undefined
  return SPECIES_LOCOMOTION_SIGNATURES[speciesId as SpeciesBehaviorId].gait
}

function createFlexUniforms(
  gait: FishFlexGaitParams,
  snoutZ: number,
  tailZ: number,
  bodyLength: number,
  bodyHalfHeight: number,
  phaseRad: number,
): FishFlexUniforms {
  return {
    uFlexTime: { value: 0 },
    uFlexFrequencyHz: { value: gait.fCruiseHz },
    uFlexWaveNumber: { value: (Math.PI * 2) / Math.max(0.1, gait.wavelengthBL) },
    uFlexTailAmplitude: { value: 0 },
    uFlexEnvelopeA: { value: gait.envelopeA },
    uFlexEnvelopeP: { value: gait.envelopeP },
    uFlexPhase: { value: phaseRad },
    uFlexSnoutZ: { value: snoutZ },
    uFlexTailZ: { value: tailZ },
    uFlexBodyLength: { value: bodyLength },
    uFlexBodyHalfHeight: { value: Math.max(1e-6, bodyHalfHeight) },
    uFlexFinRippleAmp: { value: 0 },
    uFlexGillAmplitude: { value: 0 },
    uFlexMouthAmplitude: { value: 0 },
    uFlexEnabled: { value: 1 },
  }
}

type FlexMeshRecord = {
  mesh: THREE.SkinnedMesh
  originalMaterial: THREE.Material | THREE.Material[]
  clonedMaterial: THREE.MeshStandardMaterial
}

export function bindFishFlexToModel(
  root: THREE.Object3D,
  speciesId: string,
  instanceSeed: number,
  webgpuClip?: THREE.AnimationClip,
): FishFlexBinding | undefined {
  const gait = getFlexGait(speciesId)
  if (!gait) return undefined
  const skinned: THREE.SkinnedMesh[] = []
  root.traverse(object => {
    if (object instanceof THREE.SkinnedMesh) skinned.push(object)
  })
  if (skinned.length === 0) return undefined

  let minZ = Infinity
  let maxZ = -Infinity
  let maxAbsY = 0
  for (const mesh of skinned) {
    mesh.geometry.computeBoundingBox()
    const box = mesh.geometry.boundingBox
    if (!box) return undefined
    minZ = Math.min(minZ, box.min.z)
    maxZ = Math.max(maxZ, box.max.z)
    maxAbsY = Math.max(maxAbsY, Math.abs(box.min.y), Math.abs(box.max.y))
  }
  const bodyLength = maxZ - minZ
  if (!Number.isFinite(bodyLength) || bodyLength <= 0) return undefined

  const phaseRad = flexPhaseForInstance(instanceSeed)
  const uniforms = createFlexUniforms(gait, maxZ, minZ, bodyLength, maxAbsY, phaseRad)
  const face = webgpuClip && bindWebGPUFishFace(root, webgpuClip, bodyLength, phaseRad)
  if (face) uniforms.webgpuFace = face.uniforms
  const records: FlexMeshRecord[] = []
  for (const mesh of skinned) {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const originalMaterial = mesh.material
    let didUpgradeAny = false
    let allTranslucentFin = true
    const nextMaterials = materials.map(material => {
      if (!(material instanceof THREE.MeshStandardMaterial)) {
        allTranslucentFin = false
        return material
      }
      didUpgradeAny = true
      const partRole = classifyFishMaterialPartRole(mesh.name, material.name)
      if (!(partRole === 'fin' && material.transparent)) {
        allTranslucentFin = false
      }
      const cloned = upgradeFishMaterialForPhotorealism(material, speciesId, partRole)
      setSurfaceInputs(cloned, { fish: uniforms })
      cloned.customProgramCacheKey = () => FLEX_PROGRAM_CACHE_KEY
      cloned.onBeforeCompile = shader => {
        patchFishFlexShader(shader, uniforms)
      }
      records.push({ mesh, originalMaterial, clonedMaterial: cloned })
      return cloned
    })
    if (!didUpgradeAny) continue
    mesh.material = Array.isArray(mesh.material) ? nextMaterials : nextMaterials[0]
    if (allTranslucentFin) {
      // Prevent translucent hyaline pectoral membranes from casting opaque shadow flaps onto the flank
      mesh.castShadow = false
    }
  }
  if (records.length === 0) return undefined
  const boundMeshes = new Set<THREE.Mesh>(records.map(record => record.mesh))

  const TWO_PI = Math.PI * 2
  const FLEX_FREQUENCY_TAU_SECONDS = 0.28
  let flexTimeSeconds = 0
  let accumulatedWavePhaseRad = 0
  let currentFrequencyHz = gait.fCruiseHz
  let hasFrequencySample = false
  let currentTailAmp = 0
  let currentFinAmp = 0
  let currentGillAmp = 0
  let currentMouthAmp = 0
  let disposed = false
  return Object.freeze({
    bodyLength,
    phaseRad,
    get flexTimeSeconds() {
      return flexTimeSeconds
    },
    update(values: FishFlexValues, dtSeconds: number, reducedMotion: boolean, nipPulse = 0, speedNorm = 0): void {
      if (disposed) return
      const prevTimeSeconds = flexTimeSeconds
      flexTimeSeconds = advanceFishFlexTime(flexTimeSeconds, reducedMotion ? 0 : dtSeconds)
      const stepDt = flexTimeSeconds - prevTimeSeconds
      if (!hasFrequencySample || reducedMotion) {
        currentFrequencyHz = values.frequencyHz
        hasFrequencySample = true
      } else if (stepDt > 0) {
        const freqBlend = 1 - Math.exp(-stepDt / FLEX_FREQUENCY_TAU_SECONDS)
        currentFrequencyHz += (values.frequencyHz - currentFrequencyHz) * freqBlend
      }
      accumulatedWavePhaseRad =
        (accumulatedWavePhaseRad + TWO_PI * currentFrequencyHz * stepDt) % TWO_PI
      uniforms.uFlexTime.value = flexTimeSeconds
      uniforms.uFlexFrequencyHz.value = currentFrequencyHz
      uniforms.uFlexWaveNumber.value = values.waveNumber
      const targetPhase =
        phaseRad +
        ((TWO_PI * currentFrequencyHz * flexTimeSeconds - accumulatedWavePhaseRad) % TWO_PI)
      uniforms.uFlexPhase.value = ((targetPhase % TWO_PI) + TWO_PI) % TWO_PI
      const ampBlend = reducedMotion ? 1 : Math.min(1, Math.max(0, stepDt * 6.0))
      const amplitudeScale = reducedMotion ? 0 : values.amplitudeScale
      const targetTailAmp = values.tailAmplitudeBL * amplitudeScale * bodyLength
      const targetFinAmp = reducedMotion ? 0 : values.finRippleAmpBL * amplitudeScale * bodyLength
      const respEffort =
        0.45 + 0.55 * Math.min(1, Math.max(0, currentFrequencyHz / 2.2))
      const targetGillAmp = reducedMotion ? 0 : MAX_FLEX_GILL_OFFSET_BL * respEffort * amplitudeScale * bodyLength
      const targetMouthAmp = reducedMotion ? 0 : MAX_FLEX_MOUTH_DROP_BL * respEffort * amplitudeScale * bodyLength
      currentTailAmp += (targetTailAmp - currentTailAmp) * ampBlend
      currentFinAmp += (targetFinAmp - currentFinAmp) * ampBlend
      currentGillAmp += (targetGillAmp - currentGillAmp) * ampBlend
      currentMouthAmp += (targetMouthAmp - currentMouthAmp) * ampBlend
      uniforms.uFlexTailAmplitude.value = currentTailAmp
      uniforms.uFlexFinRippleAmp.value = currentFinAmp
      uniforms.uFlexGillAmplitude.value = currentGillAmp
      uniforms.uFlexMouthAmplitude.value = currentMouthAmp
      uniforms.uFlexEnabled.value = reducedMotion ? 0 : 1
      if (!reducedMotion) face?.advance(stepDt, speedNorm, nipPulse)
    },
    seek(timeSeconds: number): void {
      if (disposed) return
      if (!Number.isFinite(timeSeconds) || timeSeconds < 0) throw new RangeError('Fish flex seek time must be finite and nonnegative.')
      flexTimeSeconds = timeSeconds
      currentFrequencyHz = uniforms.uFlexFrequencyHz.value
      hasFrequencySample = true
      accumulatedWavePhaseRad = (TWO_PI * currentFrequencyHz * timeSeconds) % TWO_PI
      uniforms.uFlexTime.value = timeSeconds
      uniforms.uFlexPhase.value = phaseRad
      currentTailAmp = uniforms.uFlexTailAmplitude.value
      currentFinAmp = uniforms.uFlexFinRippleAmp.value
      currentGillAmp = uniforms.uFlexGillAmplitude.value
      currentMouthAmp = uniforms.uFlexMouthAmplitude.value
    },
    vertexDeformerFor(mesh: THREE.Mesh): ((position: THREE.Vector3) => void) | undefined {
      return !disposed && boundMeshes.has(mesh) ? prepareFishFlexVertex(uniforms) : undefined
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      for (const record of records) {
        record.mesh.material = record.originalMaterial
        record.clonedMaterial.dispose()
      }
    },
  })
}

export function updateFishFlex(
  binding: FishFlexBinding,
  speciesId: string,
  input: FishFlexInput,
  dtSeconds: number,
  reducedMotion: boolean,
  tailGain = 1,
  nipPulse = 0,
): void {
  const gait = getFlexGait(speciesId)
  if (!gait) return
  const values = evaluateLighthillFlexParams(gait, input)
  // Scale the tail alone. Gill and jaw motion continue during pectoral cruise.
  binding.update(tailGain === 1 ? values : { ...values, tailAmplitudeBL: values.tailAmplitudeBL * tailGain },
    dtSeconds, reducedMotion, nipPulse, input.speedNorm)
}
