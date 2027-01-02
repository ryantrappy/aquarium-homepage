import { setSurfaceInputs, type SurfaceInputs } from './surface-inputs'
import { expandZoanthids } from './zoanthids'
import { hammerMaterial, hammerTissue } from './hammer-coral'
import { inflateAcan } from './acan-tissue'
import { extendScrollPolyps } from './scroll-polyps'
import { finishMontipora } from './montipora-polyps'
import { extendCushionTips } from './cushion-polyps'
import { growChalice } from './chalice-growth'
import { openCandyCanes } from './candy-cane'
import { growTentacles } from './reef-tentacles'
import { markBranchGrowth } from './branch-growth'
import { extendCitrine, installBranchShadowRange, joinBranchSeams, shapeRadialCups } from './branch-tissue'
import { layerMontipora, polypPlacements, shapeBranchCrown, shapeTentacles } from './reef-growth'
import { installOverviewIndex, type OverviewFaces } from './reef-overview'
import { applyReefVisibility } from './reef-visibility'
import * as THREE from 'three'
import reefFreshManifest from '../assets/reef-fresh/manifest.json'
import { getSpeciesBehaviorProfile, SPECIES_BEHAVIOR_IDS, type HabitatAnchor } from '../../lib/fish-behavior'
import type { AxisAlignedBox, HabitatAnchorLocation, MaxAbsXAtDepth, Vec3 } from '../../simulation/habitat-navigation'
import type { CapsuleClearanceQuery } from '../../simulation/mesh-navigation'
import { parseReefQuality, type ReefQuality } from '../../lib/quality-settings'
import { evaluateAragoniteSandWorldY, type RockFootprint } from './aragonite-sand'
import { applyCoralRawMaskMaterial } from './coral-material'
import { applyCaustics, type Caustics } from './caustics'
import { evaluateTieredVerticalDepthRange, isSafeFishPosition } from './fish-spawn'
import { SAND_BURROW_WORLD_Y_M, type AssembledCoralBinding } from './reef-assembly'
import { MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET, type ReefMeshIslandInput } from './reef-mesh-navigation'

export const REEF_FRESH_ISLAND_ID = 'reef-fresh-arch'
export const REEF_FRESH_HOST_ANEMONE_ID = 'coral_14_anemone_goniopora_rightfront'

export type ReefFreshQuality = ReefQuality

/**
 * Resolves the `?reefQuality=` opt-in query parameter (works in both dev and production):
 * - `standard` (default): Draco+WebP pack
 * - `medium` (alias `high`): 72k-tri 4K WebP rock + 100% zero-decimation Draco+WebP corals
 * - `max`: 72k-tri 4K lossless PNG rock + 100% uncompressed float32/PNG master corals
 */
export function resolveReefFreshQuality(
  search: string | undefined,
  defaultQuality: ReefFreshQuality = 'standard',
): ReefFreshQuality {
  if (!search) return defaultQuality
  const raw = new URLSearchParams(search).get('reefQuality')
  return parseReefQuality(raw) ?? defaultQuality
}

export type ReefFreshMotionType =
  | 'static'
  | 'tentacle_sway'
  | 'zoa_flutter'
  | 'mantle_ripple'
  | 'flesh_pulse'
  | 'polyp_shimmer'

export type ReefFreshCoralMotionSpec = Readonly<{
  type: ReefFreshMotionType
  enabled: boolean
  uv_channel?: string
  amplitude_m?: number
  speed?: number
  wave_freq?: number
  vertical_ratio?: number
  flex_power?: number
}>

export type ReefFreshCoralManifestEntry = Readonly<{
  id: string
  name: string
  category: string
  glb_path: string
  bytes: number
  triangles: number
  vertices: number
  decimate_ratio: number
  shading_mode: string
  motion: ReefFreshCoralMotionSpec
  reef_world_pivot_blender: readonly [number, number, number]
  reef_local_pivot_three: readonly [number, number, number]
  dimensions_three: readonly [number, number, number]
  attributes: readonly string[]
}>

export type ReefFreshLayoutTransform = Readonly<{
  scale: number
  origin: Readonly<Vec3>
}>

export const REEF_FRESH_MANIFEST = reefFreshManifest

export const REEF_FRESH_CORAL_ENTRIES: readonly ReefFreshCoralManifestEntry[] = Object.freeze(
  reefFreshManifest.corals as unknown as ReefFreshCoralManifestEntry[],
)

export const REEF_FRESH_LIVEROCK_URL = new URL('../assets/reef-fresh/reef-fresh-liverock.glb', import.meta.url).href
export const REEF_FRESH_RUBBLE_URL = new URL('../assets/reef-fresh/reef-fresh-rubble.glb', import.meta.url).href

export type ReefFreshAssetUrlSet = Readonly<{
  liverock: string
  rubble: string
  corals: Readonly<Record<string, string>>
}>

// The independent Blender colonies have packed PBR maps and raw COLOR_0
// masks. Keep the original supplier manifest and its UV1 motion data intact.
// Pivots are in unraised rock coordinates. Positive tilt faces the glass.
export const TERRACE_COLONIES = [
  {
    id: 'reef-turbinaria-honeycomb', reef_local_pivot_three: [0.68, 0.349, 0.222],
    tilt: 0.91, yaw: -0.29, scale: 1.05, tint: '#ffb453',
    web: new URL('../assets/reef-fresh/corals/reef-turbinaria-honeycomb.glb', import.meta.url).href,
    master: new URL('../assets/corals/custom-colonies/reef-turbinaria-honeycomb.glb', import.meta.url).href,
  },
  {
    id: 'reef-caulastraea-mint', reef_local_pivot_three: [-1.10, 0.353, 0.213],
    tilt: 0.91, yaw: -0.07, scale: 0.97, tint: '#99ffd2',
    web: new URL('../assets/reef-fresh/corals/reef-caulastraea-mint.glb', import.meta.url).href,
    master: new URL('../assets/corals/custom-colonies/reef-caulastraea-mint.glb', import.meta.url).href,
  },
  {
    id: 'reef-echinophyllia-lagoon', reef_local_pivot_three: [-0.66, 0.156, 0.422],
    tilt: 1.31, yaw: 0.03, scale: 0.83, tint: '#6cddff',
    web: new URL('../assets/reef-fresh/corals/reef-echinophyllia-lagoon.glb', import.meta.url).href,
    master: new URL('../assets/corals/custom-colonies/reef-echinophyllia-lagoon.glb', import.meta.url).href,
  },
  {
    id: 'reef-acropora-citrine', reef_local_pivot_three: [-0.04, 0.573, -0.16],
    tilt: 0.04, yaw: -0.27, scale: 1.28, tint: '#dbff95',
    web: new URL('../assets/reef-fresh/corals/reef-acropora-citrine.glb', import.meta.url).href,
    master: new URL('../assets/corals/custom-colonies/reef-acropora-citrine.glb', import.meta.url).href,
  },
] as const

export const REEF_FRESH_CORAL_URLS: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(TERRACE_COLONIES.map(c => [c.id, c.web])),
  coral_01_acropora_staghorn_left: new URL('../assets/reef-fresh/corals/Coral_01_Acropora_Staghorn_Left.glb', import.meta.url).href,
  coral_02_acropora_farleft_rose: new URL('../assets/reef-fresh/corals/Coral_02_Acropora_FarLeft_Rose.glb', import.meta.url).href,
  coral_03_montipora_plate_left: new URL('../assets/reef-fresh/corals/Coral_03_Montipora_Plate_Left.glb', import.meta.url).href,
  coral_04_torch_euphyllia_left: new URL('../assets/reef-fresh/corals/Coral_04_Torch_Euphyllia_Left.glb', import.meta.url).href,
  coral_05_hammer_lps_leftfront: new URL('../assets/reef-fresh/corals/Coral_05_Hammer_LPS_LeftFront.glb', import.meta.url).href,
  coral_06_acanthastrea_cluster: new URL('../assets/reef-fresh/corals/Coral_06_Acanthastrea_Cluster.glb', import.meta.url).href,
  coral_07_acropora_smallgreen_leftmid: new URL('../assets/reef-fresh/corals/Coral_07_Acropora_SmallGreen_LeftMid.glb', import.meta.url).href,
  coral_08_zoanthids_upperleft: new URL('../assets/reef-fresh/corals/Coral_08_Zoanthids_UpperLeft.glb', import.meta.url).href,
  coral_09_zoanthids_leftarchshoulder: new URL('../assets/reef-fresh/corals/Coral_09_Zoanthids_LeftArchShoulder.glb', import.meta.url).href,
  coral_10_smallbranching_backleftarch: new URL('../assets/reef-fresh/corals/Coral_10_SmallBranching_BackLeftArch.glb', import.meta.url).href,
  coral_11_zoanthids_archcrest: new URL('../assets/reef-fresh/corals/Coral_11_Zoanthids_ArchCrest.glb', import.meta.url).href,
  coral_12_acropora_purple_midright: new URL('../assets/reef-fresh/corals/Coral_12_Acropora_Purple_MidRight.glb', import.meta.url).href,
  coral_13_green_cushion_rightmid: new URL('../assets/reef-fresh/corals/Coral_13_Green_Cushion_RightMid.glb', import.meta.url).href,
  coral_14_anemone_goniopora_rightfront: new URL('../assets/reef-fresh/corals/Coral_14_Anemone_Goniopora_RightFront.glb', import.meta.url).href,
  coral_15_acropora_bush_righttop: new URL('../assets/reef-fresh/corals/Coral_15_Acropora_Bush_RightTop.glb', import.meta.url).href,
  coral_16_zoanthids_rightlow: new URL('../assets/reef-fresh/corals/Coral_16_Zoanthids_RightLow.glb', import.meta.url).href,
  coral_17_tridacna_clam_rightfront: new URL('../assets/reef-fresh/corals/Coral_17_Tridacna_Clam_RightFront.glb', import.meta.url).href,
  coral_18_acropora_farright_violet: new URL('../assets/reef-fresh/corals/Coral_18_Acropora_FarRight_Violet.glb', import.meta.url).href,
  coral_19_zoanthids_farleftmid: new URL('../assets/reef-fresh/corals/Coral_19_Zoanthids_FarLeftMid.glb', import.meta.url).href,
})

// These five Standard branches need the colour seams joined before mesh
// reduction. Keep the original pack for WebGL and failed asset requests.
const WEBGPU_STANDARD_CORALS = Object.freeze({
  ...REEF_FRESH_CORAL_URLS,
  coral_01_acropora_staghorn_left: new URL('../assets/reef-fresh/branches-webgpu/Coral_01_Acropora_Staghorn_Left.glb', import.meta.url).href,
  coral_02_acropora_farleft_rose: new URL('../assets/reef-fresh/branches-webgpu/Coral_02_Acropora_FarLeft_Rose.glb', import.meta.url).href,
  coral_12_acropora_purple_midright: new URL('../assets/reef-fresh/branches-webgpu/Coral_12_Acropora_Purple_MidRight.glb', import.meta.url).href,
  coral_15_acropora_bush_righttop: new URL('../assets/reef-fresh/branches-webgpu/Coral_15_Acropora_Bush_RightTop.glb', import.meta.url).href,
  coral_18_acropora_farright_violet: new URL('../assets/reef-fresh/branches-webgpu/Coral_18_Acropora_FarRight_Violet.glb', import.meta.url).href,
})

/** Coral IDs that were decimated in `standard` and receive 100% zero-decimation Draco+WebP upgrades in `medium`/`high`. */
export const REEF_FRESH_MEDIUM_UPGRADED_CORAL_IDS: ReadonlySet<string> = new Set(
  REEF_FRESH_CORAL_ENTRIES.filter(entry => entry.decimate_ratio < 0.999).map(entry => entry.id),
)

/**
 * Resolves the asset URLs for the requested quality tier.
 * - `standard` uses the Vite-bundled Draco+WebP pack.
 * - `medium` (alias `high`) serves the 4K WebP live rock + 10 zero-decimation Draco+WebP coral upgrades
 *   from `public/reef-fresh-medium/` while reusing the other full-geometry standard corals.
 * - `max` serves the lossless zero-decimation PNG + 4K live-rock pack from `public/reef-fresh-hq/`.
 * Normal visitors never download medium or max assets unless `?reefQuality=` is explicitly passed.
 */
export function reefFreshAssetUrls(quality: ReefFreshQuality, baseUrl = '/', webgpu = false): ReefFreshAssetUrlSet {
  if (quality === 'standard') {
    return Object.freeze({
      liverock: REEF_FRESH_LIVEROCK_URL,
      rubble: REEF_FRESH_RUBBLE_URL,
      corals: webgpu ? WEBGPU_STANDARD_CORALS : REEF_FRESH_CORAL_URLS,
    })
  }
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  if (quality === 'medium') {
    const medRoot = `${normalizedBase}reef-fresh-medium/`
    const corals: Record<string, string> = { ...REEF_FRESH_CORAL_URLS }
    for (const entry of REEF_FRESH_CORAL_ENTRIES) {
      corals[entry.id] = REEF_FRESH_MEDIUM_UPGRADED_CORAL_IDS.has(entry.id)
        ? `${medRoot}corals/${entry.name}.glb`
        : REEF_FRESH_CORAL_URLS[entry.id]!
    }
    return Object.freeze({
      liverock: `${medRoot}reef-fresh-liverock-medium.glb`,
      rubble: `${medRoot}reef-fresh-rubble-medium.glb`,
      corals: Object.freeze(corals),
    })
  }
  const hqRoot = `${normalizedBase}reef-fresh-hq/`
  const corals: Record<string, string> = Object.fromEntries(TERRACE_COLONIES.map(c => [c.id, c.master]))
  for (const entry of REEF_FRESH_CORAL_ENTRIES) {
    corals[entry.id] = `${hqRoot}corals/${entry.name}.glb`
  }
  return Object.freeze({
    liverock: `${hqRoot}reef-fresh-liverock-hq.glb`,
    rubble: `${hqRoot}reef-fresh-rubble-hq.glb`,
    corals: Object.freeze(corals),
  })
}

export const REEF_FRESH_WIDE_LAYOUT: ReefFreshLayoutTransform = Object.freeze({
  scale: 2.43,
  origin: Object.freeze({ x: 0.0, y: -2.76, z: -1.55 }),
})

/** Narrow (portrait phone, halfWidth=2.3) fits cleanly inside the glass enclosure with zero side clipping. */
export const REEF_FRESH_NARROW_LAYOUT: ReefFreshLayoutTransform = Object.freeze({
  scale: 0.77,
  origin: Object.freeze({ x: 0.0, y: -2.76, z: -1.85 }),
})

export function reefFreshLayoutForViewport(narrow: boolean): ReefFreshLayoutTransform {
  return narrow ? REEF_FRESH_NARROW_LAYOUT : REEF_FRESH_WIDE_LAYOUT
}

// The guide has a high left pinnacle, a lower right shoulder and daylight
// under the bridge. Ease the lift to zero at the substrate and before the
// carved moray tunnel. A monotone Y mapping keeps the rock watertight.
export function reefFreshTerraceY(x: number, y: number): number {
  const shoulder = 1 - THREE.MathUtils.smoothstep(x, 1.36, 1.82)
  const crest = 1 - THREE.MathUtils.smoothstep(x, -1.26, -0.32)
  const right = THREE.MathUtils.smoothstep(x, 0.44, 1.12)
  const lift = 0.22 + 0.16 * crest + 0.11 * right
  return y + shoulder * lift * THREE.MathUtils.smoothstep(y, 0.02, 0.52)
}

// Operate on the loaded geometry once per assembly, before navigation reads
// its triangles. Preserve authored split normals at UV seams by applying the
// inverse transpose of the local height transform to each normal.
function terraceRock(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.clone()
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const n = new THREE.Vector3()
  const h = 0.001
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i)
    position.setY(i, reefFreshTerraceY(x, y))
    if (normal) {
      const dx = (reefFreshTerraceY(x + h, y) - reefFreshTerraceY(x - h, y)) / (2 * h)
      const dy = (reefFreshTerraceY(x, y + h) - reefFreshTerraceY(x, y - h)) / (2 * h)
      n.fromBufferAttribute(normal, i)
      n.y /= dy
      n.x -= dx * n.y
      n.normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

export function reefFreshLocalToWorld(local: Vec3, narrow: boolean): Vec3 {
  const { scale, origin } = reefFreshLayoutForViewport(narrow)
  return {
    x: origin.x + local.x * scale,
    y: origin.y + reefFreshTerraceY(local.x, local.y) * scale,
    z: origin.z + local.z * scale,
  }
}

// The rear mantle reached 0.096 into the terraced arch. Clear the rock
// and the buried rubble toe even at the narrow layout's higher sand line.
const WEBGPU_CLAM_ADVANCE = 0.13

/** Substrate contact ellipses under the left pier, right pier, and clam/cave apron for aragonite sand AO & talus mounding. */
export function reefFreshContactFootprints(narrow: boolean, webgpu = false): readonly RockFootprint[] {
  const { scale, origin } = reefFreshLayoutForViewport(narrow)
  const localFootprints = [
    { x: -1.28, z: 0.02, radiusX: 0.96, radiusZ: 0.56 },
    { x: 1.24, z: -0.04, radiusX: 0.94, radiusZ: 0.58 },
    { x: 1.23, z: 0.56 + (webgpu ? WEBGPU_CLAM_ADVANCE : 0), radiusX: 0.30, radiusZ: 0.23 },
  ]
  return Object.freeze(localFootprints.map(fp => Object.freeze({
    x: origin.x + fp.x * scale,
    z: origin.z + fp.z * scale,
    radiusX: fp.radiusX * scale,
    radiusZ: fp.radiusZ * scale,
  })))
}

export type ReefFreshMotionController = {
  update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean): void
}

const MOTION_MODE_INDEX: Readonly<Record<Exclude<ReefFreshMotionType, 'static'>, number>> = Object.freeze({
  tentacle_sway: 0,
  zoa_flutter: 1,
  mantle_ripple: 2,
  flesh_pulse: 3,
  polyp_shimmer: 4,
})

/** Conservative upper-bound multiplier on motion.amplitude_m covering all GLSL sway modes. */
const REEF_FRESH_SWAY_MARGIN_MULTIPLIER = 1.75

export function reefFreshSwayMarginM(motion: ReefFreshCoralMotionSpec): number {
  if (!motion.enabled || motion.type === 'static') return 0
  const amp = motion.amplitude_m ?? 0
  return Number.isFinite(amp) && amp > 0 ? amp * REEF_FRESH_SWAY_MARGIN_MULTIPLIER : 0
}

/**
 * Injects the unified TEXCOORD_1 (Three.js `uv1`) GPU vertex-shader sway into a coral
 * MeshStandardMaterial and extends the mesh geometry's bounding sphere by the exact sway margin.
 * Must be called BEFORE `applyCaustics(material, caustics)` so caustics chain on top of it cleanly.
 */
export function applyReefFreshCoralMotion(
  mesh: THREE.Mesh,
  motion: ReefFreshCoralMotionSpec,
  torch = false,
): ReefFreshMotionController | undefined {
  const geometry = mesh.geometry
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()

  const margin = reefFreshSwayMarginM(motion)
  // Record exact local sway margin for tight AABB collision in reef-mesh-navigation.ts
  geometry.userData.reefFreshSwayMarginM = margin

  if (margin > 0 && geometry.boundingSphere) {
    const baseRadius = (geometry.userData.reefFreshBaseSphereRadius as number | undefined) ?? geometry.boundingSphere.radius
    geometry.userData.reefFreshBaseSphereRadius = baseRadius
    geometry.boundingSphere.radius = Math.max(geometry.boundingSphere.radius, baseRadius + margin)
  }

  if (!motion.enabled || motion.type === 'static' || margin <= 0) return undefined
  if (!geometry.getAttribute('uv1')) return undefined

  const modeIndex = torch ? -1 : MOTION_MODE_INDEX[motion.type]
  const uniforms = {
    uReefFreshTime: { value: 0 },
    uReefFreshAmp: { value: motion.amplitude_m ?? 0.01 },
    uReefFreshSpeed: { value: motion.speed ?? 1.0 },
    uReefFreshFreq: { value: motion.wave_freq ?? 4.0 },
    uReefFreshVertRatio: { value: motion.vertical_ratio ?? 0.35 },
    uReefFreshFlexPow: { value: motion.flex_power ?? 1.6 },
    uReefFreshMode: { value: modeIndex },
  }

  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  for (const material of materials) {
    if (!(material instanceof THREE.MeshStandardMaterial)) continue
    if (material.userData.reefFreshMotionApplied) continue

    const prevCompile = material.onBeforeCompile
    const prevKey = material.customProgramCacheKey
    material.onBeforeCompile = (shader, renderer) => {
      prevCompile.call(material, shader, renderer)
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        `#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\n` +
        `uniform float uReefFreshTime;\n` +
        `uniform float uReefFreshAmp;\n` +
        `uniform float uReefFreshSpeed;\n` +
        `uniform float uReefFreshFreq;\n` +
        `uniform float uReefFreshVertRatio;\n` +
        `uniform float uReefFreshFlexPow;\n` +
        `uniform float uReefFreshMode;\n` +
        shader.vertexShader

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float rfWeight = clamp(uv1.x, 0.0, 1.0);
if (rfWeight > 0.0005 && uReefFreshAmp > 0.0) {
  float rfFlex = pow(rfWeight, uReefFreshFlexPow);
  float rfPhase = uv1.y * 6.2831853;
  float rfT = uReefFreshTime * uReefFreshSpeed;
  float rfWaveA = sin(rfT + rfPhase + transformed.x * uReefFreshFreq + transformed.z * (uReefFreshFreq * 0.65));
  float rfWaveB = cos(rfT * 0.67 + rfPhase * 1.73 - transformed.z * (uReefFreshFreq * 0.85));
  float rfGust  = 0.72 + 0.28 * sin(rfT * 0.38 + transformed.x * 1.4);
  vec3 rfDelta = vec3(0.0);
  if (uReefFreshMode < -0.5) {
    // A travelling front crosses the torch colony. Vary lag along each
    // strand more than between neighbors. Keep the 1.75x sway bound.
    float flow = rfT * 0.91 + transformed.z * 2.1 - 1.48 * rfWeight;
    float surge = sin(flow) * 0.94 + 0.16 * sin(1.83 * flow + rfPhase);
    float lift = cos(flow) * uReefFreshVertRatio - 0.16 * surge * surge;
    float drift = 0.54 * cos(flow * 0.76 + transformed.x * 1.8) + 0.12 * rfWaveB;
    rfDelta = vec3(surge, lift, drift) * (uReefFreshAmp * rfFlex);
  } else if (uReefFreshMode < 0.5) {
    // A shared surge with a short tip lag keeps adjacent polyps in the same flow.
    float current = sin(rfT * 0.83 + transformed.z * 2.3 - rfWeight * 0.95);
    float dx = (current * 0.55 + rfWaveA * 0.45 + rfWaveB * 0.15) * rfGust;
    float dz = (rfWaveB * 0.65 - rfWaveA * 0.25) * rfGust;
    float dy = sin(rfT * 0.85 + rfPhase * 1.3) * uReefFreshVertRatio - 0.22 * (dx * dx + dz * dz) * rfFlex;
    rfDelta = vec3(dx, dy, dz) * (uReefFreshAmp * rfFlex);
  } else if (uReefFreshMode < 1.5) {
    vec2 rfRad = normalize(transformed.xz + vec2(1e-4, 0.0));
    float flutter = sin(rfT * 1.35 + rfPhase * 2.0 + transformed.x * uReefFreshFreq);
    float curl = cos(rfT * 0.92 + rfPhase * 1.4 - transformed.z * uReefFreshFreq);
    rfDelta = vec3(
      flutter * 0.75 + rfRad.x * curl * 0.35,
      curl * uReefFreshVertRatio,
      curl * 0.65 + rfRad.y * flutter * 0.35
    ) * (uReefFreshAmp * rfFlex);
  } else if (uReefFreshMode < 2.5) {
    float ripple1 = sin(rfT * 1.15 - rfPhase * 2.0);
    float ripple2 = sin(rfT * 0.78 + rfPhase * 3.0) * 0.45;
    float breathe = sin(rfT * 0.42) * 0.30;
    float combined = (ripple1 + ripple2 + breathe) * 0.72;
    vec2 rfOut = normalize(transformed.xz + vec2(1e-4, 0.0));
    rfDelta = vec3(
      rfOut.x * combined * 0.65,
      (ripple1 * 0.85 + breathe * 0.45) * uReefFreshVertRatio,
      rfOut.y * combined * 0.65
    ) * (uReefFreshAmp * rfFlex);
  } else if (uReefFreshMode < 3.5) {
    float pulse = sin(rfT + rfPhase) * 0.70 + sin(rfT * 0.55 + rfPhase * 1.6) * 0.30;
    rfDelta = normalize(objectNormal + vec3(0.0, 0.15, 0.0)) * (uReefFreshAmp * rfFlex * pulse);
  } else {
    float shimA = sin(rfT * 1.45 + rfPhase * 2.5 + transformed.x * uReefFreshFreq);
    float shimB = cos(rfT * 1.12 + rfPhase * 1.8 + transformed.z * uReefFreshFreq);
    rfDelta = vec3(shimA * 0.85, shimB * uReefFreshVertRatio, shimB * 0.75) * (uReefFreshAmp * rfFlex);
  }
  transformed += rfDelta;
}`,
      )
    }
    material.customProgramCacheKey = () =>
      `${typeof prevKey === 'function' ? prevKey.call(material) : 'default'}:reef-fresh-sway-${motion.type}-v2`
    setSurfaceInputs(material, { sway: uniforms })
    material.userData.reefFreshMotionApplied = true
    material.needsUpdate = true
  }

  let frozenPhase = 0
  return {
    update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean) {
      if (reducedMotion) {
        uniforms.uReefFreshTime.value = 0
        return
      }
      if (!paused && Number.isFinite(elapsedSeconds)) {
        frozenPhase = elapsedSeconds
      }
      uniforms.uReefFreshTime.value = frozenPhase
    },
  }
}

export type ReefFreshAssemblyResult = {
  reefGroup: THREE.Group
  rubbleGroup?: THREE.Group
  mountedCorals: AssembledCoralBinding[]
  restoreOverviewIndices?(): void
  update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean): void
  dispose(): void
}

function cloneObjectWithUniqueMaterials(source: THREE.Object3D): { root: THREE.Object3D; ownedMaterials: THREE.Material[] } {
  const root = source.clone(true)
  const ownedMaterials: THREE.Material[] = []
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    if (Array.isArray(node.material)) {
      const cloned = node.material.map(m => {
        const copy = m.clone()
        ownedMaterials.push(copy)
        return copy
      })
      node.material = cloned
    } else if (node.material) {
      const copy = node.material.clone()
      ownedMaterials.push(copy)
      node.material = copy
    }
  })
  return { root, ownedMaterials }
}

function applyMaterialAnisotropy(mat: THREE.MeshStandardMaterial, anisotropy: number): void {
  if (!Number.isFinite(anisotropy) || anisotropy <= 1) return
  for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.aoMap, mat.emissiveMap]) {
    if (tex && tex.anisotropy < anisotropy) {
      tex.anisotropy = anisotropy
      tex.needsUpdate = true
    }
  }
}

// Object-space noise keeps small coralline patches continuous across UV seams.
// Interpolate eight corners together and fade small pores before they alias.
const ROCK_RELIEF_GLSL = `
float reefStoneNoise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = smoothstep(vec3(0.0), vec3(1.0), fract(p));
  vec4 corners = dot(cell, vec3(1.0, 57.0, 113.0)) + vec4(0.0, 1.0, 57.0, 58.0);
  vec4 a = fract(corners * 0.1031);
  vec4 b = fract((corners + 113.0) * 0.1031);
  a *= a + 33.33;
  b *= b + 33.33;
  vec4 values = mix(fract(a * (a + a)), fract(b * (b + b)), f.z);
  vec2 rows = mix(values.xz, values.yw, f.x);
  return mix(rows.x, rows.y, f.y);
}`

export type ReefFreshGradingOptions = Readonly<{
  kind: 'rock' | 'coral'
  fluorescence?: number
  subsurfaceRim?: number
  stoneMap?: THREE.Texture
  branchHeight?: number
}>

function coralGradingProfile(entry: ReefFreshCoralManifestEntry, webgpu?: boolean): ReefFreshGradingOptions {
  if (entry.id.includes('_acropora_') || (webgpu && entry.id.includes('_smallbranching_'))) {
    return { kind: 'coral', fluorescence: 0.24, subsurfaceRim: 0.18, branchHeight: entry.dimensions_three[1] }
  }
  switch (entry.motion.type) {
    case 'tentacle_sway':
      return { kind: 'coral', fluorescence: 0.24, subsurfaceRim: 0.30 }
    case 'mantle_ripple':
      return { kind: 'coral', fluorescence: 0.22, subsurfaceRim: 0.24 }
    case 'flesh_pulse':
      return { kind: 'coral', fluorescence: 0.17, subsurfaceRim: 0.20 }
    case 'zoa_flutter':
    case 'polyp_shimmer':
      return { kind: 'coral', fluorescence: 0.19, subsurfaceRim: 0.14 }
    default:
      return { kind: 'coral', fluorescence: 0.11, subsurfaceRim: 0.08 }
  }
}

/**
 * Injects physically-motivated reef-tank look-dev grading onto reef-fresh materials
 * (chained cleanly before caustics):
 * - Corals: actinic royal-blue fluorescence driven by natural pigment chroma + gentle
 *   backlit Fresnel subsurface translucency on fleshy LPS, tentacles, and clam mantle.
 * - Live rock and rubble share a limestone palette with patchy coralline algae.
 *   Retain the source texture detail under the blue tank lighting.
 */
export function applyReefFreshVisualGrading(
  material: THREE.MeshStandardMaterial,
  options: ReefFreshGradingOptions,
): void {
  if (material.userData.reefFreshGradeApplied) return
  const uniforms = {
    uRfBranchHeight: { value: options.branchHeight ?? 0 },
    uRfFluorescence: { value: options.fluorescence ?? 0 },
    uRfSubsurfaceRim: { value: options.subsurfaceRim ?? 0 },
  }
  const prevCompile = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile.call(material, shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = 'varying vec3 vRfLocal;\nvarying vec3 vRfWorldNormal;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace(
      '#include <defaultnormal_vertex>',
      '#include <defaultnormal_vertex>\nvRfLocal = position;\nvec3 rfWnRaw = transformDirectionByInverseViewMatrix(transformedNormal, viewMatrix);\nvRfWorldNormal = rfWnRaw / max(length(rfWnRaw), 1e-4);',
    )
    shader.fragmentShader =
      'varying vec3 vRfLocal;\nuniform float uRfBranchHeight;\nuniform float uRfFluorescence;\nuniform float uRfSubsurfaceRim;\nvarying vec3 vRfWorldNormal;\n' +
      shader.fragmentShader
    if (options.kind === 'rock') {
      if (options.stoneMap) {
        shader.uniforms.uRfStone = { value: options.stoneMap }
        shader.fragmentShader = '#define RF_STONE_MAP\nuniform sampler2D uRfStone;\n' + shader.fragmentShader
      }
      shader.fragmentShader = ROCK_RELIEF_GLSL + '\n' + shader.fragmentShader
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 rfRockN = vRfWorldNormal / max(length(vRfWorldNormal), 1e-4);
float rfRockUp = clamp(rfRockN.y, -1.0, 1.0);
// Fold the growth boundary around the ledge relief. Use the same coordinates
// on adjacent faces so the crust continues around the corners of the arch.
float fold = reefStoneNoise(vRfLocal * 5.3 + 7.9);
vec3 stoneP = vRfLocal + vec3(0.033, 0.042, -0.024) * (fold - 0.5);
float reefPatch = reefStoneNoise(stoneP * 13.7);
float reefFine = reefStoneNoise(stoneP * 46.0 + 7.7);
float poreFade = 1.0 - smoothstep(0.36, 1.0, length(fwidth(vRfLocal * 93.0)));
float pores = mix(0.5, reefStoneNoise(stoneP * 93.0), poreFade);
vec3 stone = vec3(0.50, 0.85, 0.5);
#ifdef RF_STONE_MAP
  // CC0 Coral Ground 02 data channels: intensity, cavity AO, height.
  vec3 w = pow(abs(rfRockN), vec3(4.0));
  w /= max(dot(w, vec3(1.0)), 0.001);
  vec3 uvw = stoneP * 1.33;
  stone = texture2D(uRfStone, uvw.zy).rgb * w.x
        + texture2D(uRfStone, uvw.xz + vec2(0.35, 0.13)).rgb * w.y
        + texture2D(uRfStone, uvw.xy + vec2(0.57, 0.42)).rgb * w.z;
#endif
float crust = smoothstep(0.603, 0.72, fold * 0.31 + reefPatch * 0.42 + reefFine * 0.17 + stone.r * 0.10);
float pits = 1.0 - smoothstep(0.26, 0.46, reefFine * 0.55 + pores * 0.30 + stone.r * 0.15);
float ledge = smoothstep(-0.25, 0.65, rfRockUp);
// Use the baked albedo for surface detail only. Its magenta pigment would
// otherwise bleed through every mineral layer, particularly under blue LEDs.
float stoneValue = dot(diffuseColor.rgb, vec3(0.32, 0.48, 0.20));
float strata = reefStoneNoise(stoneP * vec3(2.4, 4.3, 2.9) + 2.7);
float mineral = 0.53 * strata + 0.28 * reefPatch + 0.19 * reefFine;
vec3 umber = vec3(1.18, 0.58, 0.33);
vec3 ochre = vec3(2.22, 1.31, 0.55);
vec3 taupe = vec3(1.24, 1.04, 0.83);
vec3 carbonate = mix(umber, ochre, smoothstep(0.34, 0.62, mineral));
carbonate = mix(carbonate, taupe, smoothstep(0.43, 0.73, fold * 0.6 + reefFine * 0.4));
float exposed = smoothstep(0.58, 0.82, 0.45 * mineral + 0.35 * stone.r + 0.20 * ledge);
carbonate = mix(carbonate, vec3(2.09, 1.85, 1.49), exposed);
vec3 coralline = mix(vec3(1.13, 0.42, 0.48), vec3(1.85, 0.61, 0.77), reefPatch);
float relief = mix(0.54, 1.32, smoothstep(0.20, 0.76, stone.r)) * (0.48 + 0.60 * stone.g);
float stoneHeight = 0.029 * stone.b + 0.009 * reefFine + 0.007 * crust - 0.010 * pits;
diffuseColor.rgb = mix(carbonate, coralline, crust) * (0.022 + 0.90 * stoneValue) * relief * (1.0 - 0.59 * pits);`,
      )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `// Warm return from the sand on the side walls. Apply before the
// visibility field and material AO so deep recesses stay shaded.
reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.32, 0.205, 0.12) * (1.0 - 0.80 * ledge);
#include <lights_fragment_end>`,
      )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
// View-space surface gradient superimposed on the authored tangent normal.
vec3 stoneDx = dFdx(-vViewPosition), stoneDy = dFdy(-vViewPosition);
vec3 stoneU = cross(stoneDy, normal), stoneV = cross(normal, stoneDx);
float stoneDet = dot(stoneDx, stoneU) * faceDirection;
vec3 slope = dFdx(stoneHeight) * stoneU + dFdy(stoneHeight) * stoneV;
if (abs(stoneDet) > 1e-10) {
  vec3 grad = slope / stoneDet;
  normal = normalize(normal - grad / max(1.0, length(grad) * 1.25));
}
`,
      )
    } else {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec3 rfWorldN = vRfWorldNormal / max(length(vRfWorldNormal), 1e-4);
float rfMaxC = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
float rfMinC = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
float rfChroma = clamp((rfMaxC - rfMinC) / max(rfMaxC, 0.05), 0.0, 1.0);
float rfSunUp = smoothstep(-0.22, 0.58, rfWorldN.y);
// Bright growing tips receive more overhead light than the shaded
// stem. Use the authored local height so sway never slides the pigment.
if (uRfBranchHeight > 0.0) {
  float tip = smoothstep(0.52, 0.98, vRfLocal.y / uRfBranchHeight);
  vec3 litTissue = diffuseColor.rgb * vec3(1.65, 1.75, 1.50) + vec3(0.09, 0.10, 0.18);
  diffuseColor.rgb = mix(diffuseColor.rgb, litTissue, tip * (0.50 + 0.50 * rfSunUp));
}
float rfFluoMask = smoothstep(0.22, 0.78, rfChroma) * (0.28 + 0.72 * rfSunUp);
totalEmissiveRadiance += diffuseColor.rgb * (uRfFluorescence * rfFluoMask);
if (uRfSubsurfaceRim > 0.001) {
  vec3 rfV = vViewPosition / max(length(vViewPosition), 1e-4);
  vec3 rfN = vNormal / max(length(vNormal), 1e-4);
  float rfNdotV = clamp(abs(dot(rfN, rfV)), 0.0, 1.0);
  float rfFresnel = pow(max(1.0 - rfNdotV, 0.0), 2.6);
  totalEmissiveRadiance += diffuseColor.rgb * (uRfSubsurfaceRim * rfFresnel * (0.10 + 0.90 * rfSunUp));
}`,
      )
    }
  }
  material.customProgramCacheKey = () =>
    `${typeof prevKey === 'function' ? prevKey.call(material) : 'default'}:reef-fresh-grade-${options.kind}-${Boolean(options.stoneMap)}-v4`
  setSurfaceInputs(material, { grade: options })
  material.userData.reefFreshGradeApplied = true
  material.needsUpdate = true
}

// Local offsets retain a buried root on each measured rock shelf, without
// swallowing low polyp crowns as the slope steepens. Keep colonies uniform.
const MOUNT_LIFT: Readonly<Record<string, number>> = {
  coral_05_hammer_lps_leftfront: 0.11,
  coral_06_acanthastrea_cluster: 0.09,
  coral_07_acropora_smallgreen_leftmid: 0.035,
  coral_08_zoanthids_upperleft: 0.048,
  coral_09_zoanthids_leftarchshoulder: 0.032,
  coral_11_zoanthids_archcrest: 0.026,
  coral_13_green_cushion_rightmid: 0.03,
  coral_15_acropora_bush_righttop: 0.055,
  coral_16_zoanthids_rightlow: 0.11,
  coral_18_acropora_farright_violet: 0.045,
  coral_19_zoanthids_farleftmid: 0.13,
}

const COLONY_SCALE: Readonly<Record<string, number>> = {
  coral_01_acropora_staghorn_left: 1.18,
  coral_05_hammer_lps_leftfront: 1.18,
  coral_07_acropora_smallgreen_leftmid: 1.24,
  coral_13_green_cushion_rightmid: 1.13,
  coral_15_acropora_bush_righttop: 1.13,
  coral_16_zoanthids_rightlow: 1.12,
}

/**
 * Instantiates the scaled watertight reef-fresh arch live rock, decorative rubble apron,
 * and all standalone corals with GPU vertex-shader sway and world-space caustics.
 */
export function assembleReefFreshScene(options: {
  webgpu?: boolean
  quality?: ReefFreshQuality
  rockDetailMap?: THREE.Texture
  visibility?: THREE.Data3DTexture
  overviewFaces?: OverviewFaces
  liverockSource: THREE.Object3D
  rubbleSource?: THREE.Object3D
  coralSources: ReadonlyMap<string, THREE.Object3D>
  narrow: boolean
  caustics: Caustics
  paused: boolean
  reducedMotion: boolean
  maxAnisotropy?: number
}): ReefFreshAssemblyResult {
  const { liverockSource, rubbleSource, coralSources, narrow, caustics, paused, reducedMotion, maxAnisotropy = 1 } = options
  // On Standard retain the same crowns and motion, with fewer subdivisions
  // around each stalk and disc. The light baker uses the full surface.
  const compact = options.quality === 'standard'
  const layout = reefFreshLayoutForViewport(narrow)
  const ownedMaterials: THREE.Material[] = []
  const motionControllers: ReefFreshMotionController[] = []
  const mountedCorals: AssembledCoralBinding[] = []

  const reefGroup = new THREE.Group()
  reefGroup.name = REEF_FRESH_ISLAND_ID
  reefGroup.position.set(layout.origin.x, layout.origin.y, layout.origin.z)
  reefGroup.scale.setScalar(layout.scale)

  // 1. Watertight live rock arch + carved right-side eel cave
  const ownedGeometry: THREE.BufferGeometry[] = []
  const restoreIndices: Array<() => void> = []
  const rockClone = cloneObjectWithUniqueMaterials(liverockSource)
  ownedMaterials.push(...rockClone.ownedMaterials)
  rockClone.root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    node.geometry = terraceRock(node.geometry)
    ownedGeometry.push(node.geometry)
    node.name = 'reef_fresh_live_rock'
    node.userData.shaftStaticOccluder = true
    node.userData.reefPrimitive = { id: 'reef_fresh_live_rock', role: 'rock' }
    node.castShadow = true
    node.receiveShadow = true
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.roughness = Math.max(mat.roughness, 0.68)
        applyMaterialAnisotropy(mat, maxAnisotropy)
        applyReefFreshVisualGrading(mat, { kind: 'rock', stoneMap: options.rockDetailMap })
        applyCaustics(mat, caustics, { maxAdd: 0.62, darkening: 0.16 })
      }
    }
  })
  const patches = polypPlacements(rockClone.root)
  reefGroup.add(rockClone.root)

  // 2. Both catalogs follow the same raised rock and collision transforms.
  for (const entry of [...REEF_FRESH_CORAL_ENTRIES, ...TERRACE_COLONIES]) {
    const motion: ReefFreshCoralMotionSpec = 'motion' in entry ? entry.motion : { type: 'static', enabled: false }
    const source = coralSources.get(entry.id)
    if (!source) continue
    const coralRoot = new THREE.Group()
    coralRoot.name = `reef_fresh_mount_${entry.id}`
    const [rawPx, rawPy, rawPz] = entry.reef_local_pivot_three
    // The torch pivot landed off the cliff. Seat it on the sloping shelf.
    const torch = entry.id === 'coral_04_torch_euphyllia_left'
    const clam = entry.id === 'coral_17_tridacna_clam_rightfront'
    const px = clam ? rawPx - 0.10 : torch ? -1.55 : rawPx
    const pz = clam ? rawPz - 0.05 + (options.webgpu ? WEBGPU_CLAM_ADVANCE : 0)
      : torch ? 0.32 : entry.id === 'coral_16_zoanthids_rightlow' ? 0.34 : rawPz
    let py = reefFreshTerraceY(px, torch ? 0.20 : rawPy)
    if (clam) {
      // The narrow tank has the same sand depth but a much smaller shell.
      const sandY = evaluateAragoniteSandWorldY(layout.origin.x + px * layout.scale,
        layout.origin.z + pz * layout.scale, narrow, reefFreshContactFootprints(narrow, options.webgpu))
      py = (sandY - layout.origin.y) / layout.scale - 0.091
    }
    coralRoot.position.set(px, py + (MOUNT_LIFT[entry.id] ?? 0), pz)
    if (options.webgpu && entry.id === REEF_FRESH_HOST_ANEMONE_ID) {
      // Sink the pedal disc into the cleft between the two ridges on
      // the right pier. Navigation and clownfish contact use this mount.
      coralRoot.position.set(.652, .103, .336)
    }
    if (options.webgpu && entry.id === 'coral_13_green_cushion_rightmid') {
      // The terrace slopes down towards the glass. Tuck the front lip
      // into the rock without burying the shorter polyps at the back.
      coralRoot.position.y -= .018
      coralRoot.rotation.x = .19
    }
    if ('tilt' in entry) {
      coralRoot.rotation.set(entry.tilt, entry.yaw, 0, 'YXZ')
      coralRoot.scale.setScalar(entry.scale)
    } else {
      coralRoot.scale.setScalar(COLONY_SCALE[entry.id] ?? 1)
    }

    const coralClone = cloneObjectWithUniqueMaterials(source)
    // Seat the Acan's shared foot in the sloping rock under the rightmost
    // head. Move the mounted copy so the collider follows the same surface.
    if (options.webgpu && entry.id === 'coral_06_acanthastrea_cluster') {
      coralClone.root.position.y -= .028
      coralClone.root.position.z -= .042
    }
    // Extend the chalice's buried foot along its growth axis. The lip
    // clears the overhanging ridge while the base still crosses the rock.
    if (entry.id === 'reef-echinophyllia-lagoon') coralClone.root.position.y += 0.052
    ownedMaterials.push(...coralClone.ownedMaterials)
    const isHostAnemone = entry.id === REEF_FRESH_HOST_ANEMONE_ID
    // Tall projecting SPS corals (Acropora, Montipora plates) cast distinct overhang shadows
    // and occlude mid-water god rays. Low rock/sand-hugging polyps (zoanthids, cushions, clam,
    // low LPS/tentacle beds) sit directly over live rock/sand that already casts the shadow
    // and writes depth, so excluding their ~1.7M micro-polyp triangles from VSM & shaft depth
    // pre-passes keeps shadows/occlusion visually identical while cutting depth/shadow load (AQ-118).
    const isTallShadowCaster = entry.id.includes('acropora') || entry.id.includes('montipora') || entry.id.includes('smallbranching') || entry.id.includes('turbinaria')

    coralClone.root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      // Shape only the mounted copy. Bounds, motion, the light bake and
      // disposal must all see the same surface, including at reduced LOD.
      let tissue: SurfaceInputs['tissue']
      let tissueMotion = motion
      let grown: THREE.BufferGeometry | undefined
      const sourceGeometry = node.geometry
      if (motion.type === 'zoa_flutter') {
        const native = options.webgpu && sourceGeometry.hasAttribute('color')
        grown = expandZoanthids(sourceGeometry, native, compact)
        if (native && grown) tissue = 'zoanthid'
      } else if (options.webgpu && entry.id === 'coral_06_acanthastrea_cluster') {
        grown = inflateAcan(sourceGeometry, compact)
        if (grown) tissue = 'acan'
      } else if (options.webgpu && entry.id === 'reef-acropora-citrine') {
        grown = extendCitrine(sourceGeometry)
      } else if (options.webgpu && entry.id === 'reef-caulastraea-mint') {
        grown = openCandyCanes(sourceGeometry)
      } else if (options.webgpu && entry.id === 'reef-echinophyllia-lagoon') {
        grown = growChalice(sourceGeometry)
      } else if (options.webgpu && entry.id === 'reef-turbinaria-honeycomb') {
        grown = extendScrollPolyps(sourceGeometry)
      } else if (entry.id === 'coral_05_hammer_lps_leftfront') {
        grown = hammerTissue(sourceGeometry, options.webgpu, compact)
        if (grown) {
          // The old cup UV atlas does not describe individual tentacles.
          node.material = hammerMaterial()
          ownedMaterials.push(node.material)
          // Sway each thin fold together. Normal displacement would push
          // opposite sides of the membrane through one another.
          tissueMotion = { ...motion, type: 'tentacle_sway', amplitude_m: options.webgpu ? .010 : .006, speed: .86 }
        }
      } else if (entry.id === 'coral_03_montipora_plate_left') {
        grown = layerMontipora(sourceGeometry, options.webgpu)
        if (options.webgpu) {
          grown = finishMontipora(grown)
          tissue = 'plate'
        }
      } else if ('dimensions_three' in entry && entry.id.includes('_acropora_')) {
        grown = shapeBranchCrown(sourceGeometry, Math.sign(px), entry.dimensions_three[1], options.webgpu)
      } else if (options.webgpu && entry.id.includes('_smallbranching_')) {
        grown = joinBranchSeams(sourceGeometry)
        grown = grown ? shapeRadialCups(grown) : markBranchGrowth(sourceGeometry.clone())
      } else if (motion.type === 'tentacle_sway' && sourceGeometry.hasAttribute('uv1')) {
        if (options.webgpu && (torch || isHostAnemone)) grown = growTentacles(sourceGeometry, torch, compact)
        if (grown) tissue = torch ? 'torch' : 'bubble'
        else grown = shapeTentacles(sourceGeometry, torch)
      } else if (options.webgpu && motion.type === 'polyp_shimmer') {
        if (entry.id === 'coral_13_green_cushion_rightmid') grown = extendCushionTips(sourceGeometry)
        tissueMotion = { ...motion, speed: 1, amplitude_m: .006 }
        tissue = 'cushion'
      }
      if (grown) {
        node.geometry = grown
        ownedGeometry.push(grown)
        if (grown.hasAttribute('branchPolyp')) {
          const restore = installBranchShadowRange(node)
          if (restore) restoreIndices.push(restore)
        }
      }
      node.castShadow = isTallShadowCaster
      // Three's WebGPU VSMShadowMap renders every `receiveShadow` mesh into the shadow
      // map (`castShadow || (receiveShadow && VSMShadowMap)`). Foreground/low micro-polyp
      // colonies already get full 3D occlusion from `visibility-webgpu.bin`, so opting
      // them out of `receiveShadow` on WebGPU avoids re-rasterizing ~1.9M polyp triangles
      // during shadow refreshes while keeping sand, live rock, rubble, and tall SPS VSM
      // shadows intact and leaving WebGL untouched (`AQ-182`).
      node.receiveShadow = options.webgpu ? isTallShadowCaster : true
      if (!isTallShadowCaster) node.userData.shaftNonOccluder = true
      else if (!motion.enabled) node.userData.shaftStaticOccluder = true
      // Enable tight local-box collision bounds in reef-mesh-navigation.ts so sphere cubes
      // never encroach on the carved eel cave mouth or central arch swim-through tunnel!
      node.userData.reefFreshTightBounds = true
      if (isHostAnemone) {
        node.userData.reefPrimitive = { id: 'anemone_tentacle_crown', role: 'coral-soft' }
      } else {
        node.userData.reefPrimitive = {
          id: entry.id,
          role: motion.enabled ? 'coral-soft' : 'coral-rigid',
        }
      }

      const controller = applyReefFreshCoralMotion(node, tissueMotion, torch)
      if (controller) {
        controller.update(0, paused, reducedMotion)
        motionControllers.push(controller)
      }

      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          applyMaterialAnisotropy(mat, maxAnisotropy)
          if ('tint' in entry) {
            // COLOR_0 holds growth and occlusion, never tint or opacity.
            const { depthMaterial } = applyCoralRawMaskMaterial(mat, {
              role: 'coral-rigid', subsurfaceStrength: 0.14, fluorescenceStrength: 0.07,
              paletteOverride: { surfaceMode: 'baked-pbr', regradeStrength: 0, baseColor: '#ffffff', tipColor: entry.tint },
            })
            ownedMaterials.push(depthMaterial)
            node.customDepthMaterial = depthMaterial
          } else {
            applyReefFreshVisualGrading(mat, coralGradingProfile(entry, options.webgpu))
            if (tissue) setSurfaceInputs(mat, { tissue })
            if (tissue === 'acan') mat.normalScale.multiplyScalar(.31)
            if (tissue === 'zoanthid' || tissue === 'torch' || tissue === 'bubble') mat.side = THREE.FrontSide
            if (tissue === 'torch' || tissue === 'bubble') mat.vertexColors = false
          }
          if (grown?.hasAttribute('branchPolyp')) setSurfaceInputs(mat, { branchPolyps: true })
          applyCaustics(mat, caustics, { maxAdd: 0.44, darkening: 0.14 })
        }
      }
    })

    coralRoot.add(coralClone.root)
    if (entry.id === 'coral_19_zoanthids_farleftmid' || entry.id === 'coral_09_zoanthids_leftarchshoulder') {
      // Secondary background rock patches are ~30-45 px wide; use compact zoanthid
      // polyp tessellation on WebGPU to cut sub-pixel overdraw while keeping hero
      // colonies at full density (`AQ-182`).
      let patchPrototype = coralClone.root
      if (options.webgpu && !compact) {
        const compactRoot = coralClone.root.clone()
        compactRoot.traverse(patchNode => {
          if (!(patchNode instanceof THREE.Mesh)) return
          const compactZoa = expandZoanthids(source.children[0] instanceof THREE.Mesh ? source.children[0].geometry : patchNode.geometry, true, true)
          if (compactZoa) {
            patchNode.geometry = compactZoa
            ownedGeometry.push(compactZoa)
          }
        })
        patchPrototype = compactRoot
      }
      for (const [i, patch] of patches.entries()) {
        if ((i % 2 === 0) !== (entry.id === 'coral_09_zoanthids_leftarchshoulder')) continue
        // The fourth satellite sits below the arch lip in permanent
        // shade. Leave that ledge to the suspension feeders on WebGPU.
        if (options.webgpu && patch.name === 'reef_fresh_polyp_patch_3') continue
        patch.add(patchPrototype.clone())
        reefGroup.add(patch)
        mountedCorals.push({
          socketName: patch.name, coralAssetId: entry.id, root: patch, materialControllers: [],
        })
      }
    }
    reefGroup.add(coralRoot)
    mountedCorals.push({
      socketName: entry.id,
      coralAssetId: entry.id,
      root: coralRoot,
      materialControllers: [],
    })
  }

  // 3. Decorative porous rubble apron (separate group so it stays out of the watertight rock BVH)
  let rubbleGroup: THREE.Group | undefined
  if (rubbleSource) {
    rubbleGroup = new THREE.Group()
    rubbleGroup.name = 'reef_fresh_rubble_apron'
    rubbleGroup.position.set(layout.origin.x, layout.origin.y, layout.origin.z)
    rubbleGroup.scale.setScalar(layout.scale)
    const rubbleClone = cloneObjectWithUniqueMaterials(rubbleSource)
    ownedMaterials.push(...rubbleClone.ownedMaterials)
    rubbleClone.root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      node.name = 'reef_fresh_rubble'
      node.userData.reefPrimitive = { id: 'reef_fresh_rubble', role: 'rubble' }
      node.castShadow = false
      node.receiveShadow = true
      node.userData.shaftNonOccluder = true
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.roughness = Math.max(mat.roughness, 0.74)
          applyMaterialAnisotropy(mat, maxAnisotropy)
          applyReefFreshVisualGrading(mat, { kind: 'rock', stoneMap: options.rockDetailMap })
          applyCaustics(mat, caustics, { maxAdd: 0.56, darkening: 0.16 })
        }
      }
    })
    rubbleGroup.add(rubbleClone.root)
  }

  if (options.visibility) {
    for (const material of ownedMaterials) {
      if (material instanceof THREE.MeshStandardMaterial && material.userData.causticsApplied) {
        applyReefVisibility(material, options.visibility, layout)
      }
    }
  }
  reefGroup.updateWorldMatrix(true, true)
  rubbleGroup?.updateWorldMatrix(true, true)

  const masks = options.overviewFaces
  if (!narrow && masks) {
    reefGroup.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh) || !mesh.userData.shaftStaticOccluder) return
      const record = masks[mesh.userData.reefPrimitive?.id]
      if (!record) return
      // Never swap indices on a shared GLTF template.
      if (!ownedGeometry.includes(mesh.geometry)) {
        mesh.geometry = mesh.geometry.clone()
        ownedGeometry.push(mesh.geometry)
      }
      const restore = installOverviewIndex(mesh, record)
      if (restore) restoreIndices.push(restore)
    })
  }

  return {
    reefGroup,
    rubbleGroup,
    mountedCorals,
    restoreOverviewIndices() {
      for (const restore of restoreIndices) restore()
    },
    update(elapsedSeconds: number, isPaused: boolean, isReducedMotion: boolean) {
      for (const controller of motionControllers) {
        controller.update(elapsedSeconds, isPaused, isReducedMotion)
      }
    },
    dispose() {
      for (const geometry of ownedGeometry) geometry.dispose()
      ownedGeometry.length = 0
      for (const mat of ownedMaterials) mat.dispose()
      ownedMaterials.length = 0
      motionControllers.length = 0
    },
  }
}

const REEF_FRESH_BRANCH_CORAL_IDS = new Set([
  'coral_01_acropora_staghorn_left',
  'coral_02_acropora_farleft_rose',
  'coral_07_acropora_smallgreen_leftmid',
  'coral_10_smallbranching_backleftarch',
  'coral_12_acropora_purple_midright',
  'coral_15_acropora_bush_righttop',
  'coral_18_acropora_farright_violet',
  'reef-acropora-citrine',
])

const REEF_FRESH_LEDGE_CORAL_IDS = new Set([
  'coral_03_montipora_plate_left',
  'coral_11_zoanthids_archcrest',
  'coral_13_green_cushion_rightmid',
])

const REEF_FRESH_FORAGE_CORAL_IDS = new Set([
  'coral_05_hammer_lps_leftfront',
  'coral_06_acanthastrea_cluster',
  'coral_08_zoanthids_upperleft',
  'coral_09_zoanthids_leftarchshoulder',
  'coral_16_zoanthids_rightlow',
  'coral_19_zoanthids_farleftmid',
])

/**
 * Publishes collision-verified habitat anchors around the reef-fresh arch, branching SPS refuges,
 * grazing terraces, foreground sand burrow, and rubble slope so every fish species finds natural cover.
 */
export function createReefFreshHabitatAnchors(
  islands: readonly ReefMeshIslandInput[],
  bounds: AxisAlignedBox,
  maxAbsXAtDepth: MaxAbsXAtDepth | undefined,
  query: CapsuleClearanceQuery,
  narrow: boolean,
  queryBySpecies?: Readonly<Record<string, CapsuleClearanceQuery>>,
): HabitatAnchorLocation[] {
  const anchors: HabitatAnchorLocation[] = []
  const radius = MESH_NAVIGATION_COLLISION_RADIUS_M
  const inWater = (position: Vec3) => isSafeFishPosition(position, radius, bounds, [], maxAbsXAtDepth)
  const branchQuery = queryBySpecies?.['blue-green-chromis'] ?? query

  function addSite(
    id: string,
    types: readonly HabitatAnchor[],
    site: Vec3,
    offsets: readonly number[],
    siteQuery: CapsuleClearanceQuery = query,
  ) {
    const compatible = types.map(anchor => ({
      anchor,
      compatibleSpecies: SPECIES_BEHAVIOR_IDS.filter(species => {
        if (!getSpeciesBehaviorProfile(species)?.anchors.includes(anchor)) return false
        const band = evaluateTieredVerticalDepthRange(species, bounds)?.worldYRange
        return band && site.y >= band[0] && site.y <= band[1]
      }),
    })).filter(({ compatibleSpecies }) => compatibleSpecies.length)
    if (!compatible.length) return
    for (const offset of offsets) {
      const position = { ...site, z: site.z + offset }
      const approach = { ...position, z: position.z + 0.30 }
      if (!inWater(position) || !inWater(approach)) continue
      if (siteQuery(approach, position, radius, MESH_NAVIGATION_MOVEMENT_BUDGET).status !== 'clear') continue
      for (const { anchor, compatibleSpecies } of compatible) {
        anchors.push({ id: `${id}-${anchor}`, anchor, position, compatibleSpecies })
      }
      return
    }
  }

  const box = new THREE.Box3()
  const center = new THREE.Vector3()
  for (const { islandId, mountedCorals } of islands) {
    for (const { socketName, root } of mountedCorals) {
      const isBranch = REEF_FRESH_BRANCH_CORAL_IDS.has(socketName)
      const isLedge = REEF_FRESH_LEDGE_CORAL_IDS.has(socketName)
      if (!isBranch && !isLedge && !REEF_FRESH_FORAGE_CORAL_IDS.has(socketName)) continue
      root.updateWorldMatrix(true, true)
      box.setFromObject(root)
      if (box.isEmpty()) continue
      box.getCenter(center)
      const id = `${islandId}-${socketName}`
      if (isBranch) {
        // With permeable branching-SPS canopy zones active (AQ-82 AC #3), seat small-fish
        // shelter/refuge anchors inside the upper branch crown above the rigid calcified
        // stalk; keep `coralOutcrop` for larger grazing/cruising fish strictly clear outside
        // the branch tips using the solid collision query (AQ-240).
        const crownY = box.min.y + (box.max.y - box.min.y) * 0.64
        const crownZ = center.z + (box.max.z - box.min.z) * 0.25
        const countBefore = anchors.length
        addSite(id, ['branchingCoralShelter', 'branchingCoralRefuge'],
          { x: center.x, y: crownY, z: crownZ }, [0, 0.14, 0.28], branchQuery)
        if (anchors.length === countBefore) {
          addSite(id, ['branchingCoralShelter', 'branchingCoralRefuge'],
            { x: center.x, y: center.y, z: box.max.z }, [0.12, 0.28, 0.46], branchQuery)
        }
        addSite(`${id}-outcrop`, ['coralOutcrop'],
          { x: center.x, y: center.y + 0.08, z: box.max.z }, [0.26, 0.40, 0.56], query)
      } else if (isLedge) {
        addSite(id, ['foragingPatch', 'grazingSurface', 'rockPerch'],
          { x: center.x, y: box.max.y + 0.14, z: box.max.z }, [0.14, 0.28, 0.42])
      } else {
        // Keep snout clearance in front of fleshy LPS/forage colonies so grazing fish
        // hover cleanly beside the polyps without pitching into the tissue (AQ-240).
        addSite(id, ['foragingPatch'], { x: center.x, y: center.y + 0.08, z: box.max.z }, [0.24, 0.38, 0.54, 0.16])
      }
    }
  }

  // Central swim-through arch mouth, two separated foreground sand burrows (goby vs firefish), and rubble slope
  const archLower = reefFreshLocalToWorld({ x: 0.10, y: 0.18, z: 0.45 }, narrow)
  const archUpper = reefFreshLocalToWorld({ x: 0.10, y: 0.34, z: 0.45 }, narrow)
  const sandBurrowGoby = reefFreshLocalToWorld({ x: -1.15, y: 0.0, z: 0.92 }, narrow)
  const sandBurrowFirefish = reefFreshLocalToWorld({ x: 0.18, y: 0.0, z: 0.96 }, narrow)
  const rubbleSlope = reefFreshLocalToWorld({ x: 1.55, y: 0.58, z: 0.72 }, narrow)

  addSite('reef-fresh-arch-lower', ['rockCrevice'], archLower, [0, 0.20, 0.40])
  addSite('reef-fresh-arch-upper', ['rockCrevice'], archUpper, [0, 0.20, 0.40])
  // Publish dedicated species-scoped sand burrows (>= 1.4 m apart) so goby & firefish never tug-of-war
  const gobyBurrowPos = { x: sandBurrowGoby.x, y: SAND_BURROW_WORLD_Y_M, z: Math.min(0.95, sandBurrowGoby.z) }
  const firefishBurrowPos = { x: sandBurrowFirefish.x, y: SAND_BURROW_WORLD_Y_M, z: Math.min(0.96, sandBurrowFirefish.z) }
  const gobyClear = inWater(gobyBurrowPos) && query({ ...gobyBurrowPos, z: gobyBurrowPos.z + 0.30 }, gobyBurrowPos, radius, MESH_NAVIGATION_MOVEMENT_BUDGET).status === 'clear'
  const firefishClear = inWater(firefishBurrowPos) && query({ ...firefishBurrowPos, z: firefishBurrowPos.z + 0.30 }, firefishBurrowPos, radius, MESH_NAVIGATION_MOVEMENT_BUDGET).status === 'clear'
  if (gobyClear) {
    anchors.push({
      id: 'reef-fresh-sand-burrow-goby-sandBurrowEntrance',
      anchor: 'sandBurrowEntrance',
      position: gobyBurrowPos,
      compatibleSpecies: ['yellow-watchman-goby'],
    })
  }
  if (firefishClear) {
    anchors.push({
      id: 'reef-fresh-sand-burrow-firefish-sandBurrowEntrance',
      anchor: 'sandBurrowEntrance',
      position: firefishBurrowPos,
      compatibleSpecies: ['firefish'],
    })
  }
  if (!gobyClear && !firefishClear) {
    addSite('reef-fresh-sand-burrow', ['sandBurrowEntrance'], gobyBurrowPos, [0, 0.16])
  }
  addSite('reef-fresh-rubble-slope', ['reefSlopeRubble'], rubbleSlope, [0, 0.18, 0.36])

  return anchors
}
