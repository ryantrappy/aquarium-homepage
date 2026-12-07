import * as THREE from 'three'
import type { CoralSocket } from '../assets/contract'
import type { HabitatAnchor, SpeciesBehaviorId } from '../../lib/fish-behavior'
import type { AxisAlignedBox, HabitatAnchorLocation, SolidObstacleVolume, Vec3 } from '../../simulation/habitat-navigation'
import { ANCHOR_APPROACH_MARGIN_M, MAX_FISH_BODY_RADIUS_M, MIN_FISH_CLEARANCE, fishClearanceRadius } from './fish-scale'
import {
  applyCoralRawMaskMaterial,
  applyLiveRockMaterial,
  type CoralPaletteOverride,
  type CoralPrimitiveRole,
} from './coral-material'

export type CoralArchetype = CoralSocket['archetype']

export type ModularCoralMountEntry = {
  socketName: string
  coralAssetId: string
  archetype: CoralArchetype
  yawRad: number
  scale: number
  tiltXRad?: number
  tiltZRad?: number
  offsetM?: readonly [number, number, number]
  paletteOverride?: CoralPaletteOverride
  scatterPaletteOverride?: CoralPaletteOverride
  rigidPaletteOverride?: CoralPaletteOverride
  preserveSkeletonShape?: boolean
  columnPaletteOverride?: CoralPaletteOverride
}

export type AssembledCoralBinding = {
  socketName: string
  coralAssetId: string
  root: THREE.Group
  materialControllers: Array<ReturnType<typeof applyCoralRawMaskMaterial>>
}

export type MountedCoralOrigins = Readonly<Record<string, Readonly<Vec3>>>

function validateSocketName(socketName: unknown): asserts socketName is string {
  if (typeof socketName !== 'string' || socketName.trim().length === 0 || socketName !== socketName.trim()) {
    throw new TypeError('Mounted coral socket names must be non-empty, trimmed strings.')
  }
}

function finiteMountedOrigin(origin: unknown): origin is Vec3 {
  return typeof origin === 'object' && origin !== null &&
    Number.isFinite((origin as Vec3).x) && Number.isFinite((origin as Vec3).y) && Number.isFinite((origin as Vec3).z)
}

/**
 * Copies the island-local positions actually used to mount coral roots.
 * Binding roots are direct children of the reef assembly and already include
 * each mount's offsetM; deliberately read `.position`, not world position.
 */
export function snapshotMountedCoralOrigins(bindings: readonly AssembledCoralBinding[]): MountedCoralOrigins {
  const origins: Record<string, Readonly<Vec3>> = Object.create(null)
  for (const binding of bindings) {
    validateSocketName(binding?.socketName)
    if (Object.prototype.hasOwnProperty.call(origins, binding.socketName)) {
      throw new Error(`Duplicate mounted coral socket "${binding.socketName}".`)
    }
    const position = binding.root?.position
    if (!finiteMountedOrigin(position)) {
      throw new RangeError(`Mounted coral socket "${binding.socketName}" must have a finite island-local origin.`)
    }
    origins[binding.socketName] = Object.freeze({ x: position.x, y: position.y, z: position.z })
  }
  return Object.freeze(origins)
}

function snapshotExplicitMountedOrigins(
  originsInput: MountedCoralOrigins,
  mounts: readonly ModularCoralMountEntry[],
): MountedCoralOrigins {
  if (typeof originsInput !== 'object' || originsInput === null || Array.isArray(originsInput)) {
    throw new TypeError('Mounted coral origins must be a socket-name record.')
  }
  const origins: Record<string, Readonly<Vec3>> = Object.create(null)
  for (const [socketName, origin] of Object.entries(originsInput)) {
    validateSocketName(socketName)
    if (!finiteMountedOrigin(origin)) {
      throw new RangeError(`Mounted coral socket "${socketName}" must have a finite island-local origin.`)
    }
    origins[socketName] = Object.freeze({ x: origin.x, y: origin.y, z: origin.z })
  }

  const mountedSockets = new Set<string>()
  for (const mount of mounts) {
    validateSocketName(mount.socketName)
    if (mountedSockets.has(mount.socketName)) {
      throw new Error(`Duplicate coral mount socket "${mount.socketName}".`)
    }
    mountedSockets.add(mount.socketName)
    if (!Object.prototype.hasOwnProperty.call(origins, mount.socketName)) {
      throw new Error(`Mounted coral origin for socket "${mount.socketName}" is missing.`)
    }
  }
  return Object.freeze(origins)
}

export const LIVE_ROCK_ISLAND_URLS: Readonly<Record<'left' | 'right', string>> = Object.freeze({
  left: new URL('../assets/corals/reef-full-model-left.glb?v=reef-full-1', import.meta.url).href,
  right: new URL('../assets/corals/reef-full-model-right.glb?v=reef-full-1', import.meta.url).href,
})

export const MODULAR_CORAL_ASSET_URLS: Readonly<Record<string, string>> = Object.freeze({
  'reef-euphyllia-flowing-torch': new URL('../assets/corals/custom-colonies/reef-euphyllia-flowing-torch.glb', import.meta.url).href,
  'reef-euphyllia-anchor-hammer': new URL('../assets/corals/custom-colonies/reef-euphyllia-anchor-hammer.glb', import.meta.url).href,
  'reef-montipora-whorled-plate': new URL('../assets/corals/custom-colonies/reef-montipora-whorled-plate.glb', import.meta.url).href,
  'reef-brain-meandroid-diploria': new URL('../assets/corals/custom-colonies/reef-brain-meandroid-diploria.glb', import.meta.url).href,
  'reef-zoanthid-colonial-mat': new URL('../assets/corals/custom-colonies/reef-zoanthid-colonial-mat.glb', import.meta.url).href,
  'reef-acropora-tabular-plate': new URL('../assets/corals/custom-colonies/reef-acropora-tabular-plate.glb', import.meta.url).href,
  'reef-montipora-tier-shelf': new URL('../assets/corals/custom-colonies/reef-montipora-tier-shelf.glb', import.meta.url).href,
  'reef-brain-fleshy-lobophyllia': new URL('../assets/corals/custom-colonies/reef-brain-fleshy-lobophyllia.glb', import.meta.url).href,
  'reef-zoanthid-palythoa-cluster': new URL('../assets/corals/custom-colonies/reef-zoanthid-palythoa-cluster.glb', import.meta.url).href,
  'reef-acropora-corymbose': new URL('../assets/corals/custom-colonies/reef-acropora-corymbose.glb', import.meta.url).href,
  'reef-acropora-antler': new URL('../assets/corals/custom-colonies/reef-acropora-antler.glb', import.meta.url).href,
  'reef-anemone-rose-bta': new URL('../assets/corals/custom-colonies/reef-anemone-rose-bta.glb', import.meta.url).href,
  'reef-anemone-sunburst-bta': new URL('../assets/corals/custom-colonies/reef-anemone-sunburst-bta.glb', import.meta.url).href,
  'reef-euphyllia-gold-torch': new URL('../assets/corals/custom-colonies/reef-euphyllia-gold-torch.glb', import.meta.url).href,
  'reef-euphyllia-branching-frogspawn': new URL('../assets/corals/custom-colonies/reef-euphyllia-branching-frogspawn.glb', import.meta.url).href,
  'reef-acropora-staghorn-thicket': new URL('../assets/corals/custom-colonies/reef-acropora-staghorn-thicket.glb', import.meta.url).href,
  'reef-ricordea-florida': new URL('../assets/corals/custom-colonies/reef-ricordea-florida.glb', import.meta.url).href,
  'reef-acanthastrea-lordhowensis': new URL('../assets/corals/custom-colonies/reef-acanthastrea-lordhowensis.glb', import.meta.url).href,
  'reef-acropora-violet-millepora': new URL('../assets/corals/custom-colonies/reef-acropora-violet-millepora.glb', import.meta.url).href,
  'reef-stylophora-magenta-club': new URL('../assets/corals/custom-colonies/reef-stylophora-magenta-club.glb', import.meta.url).href,
  'reef-montipora-undata-cap': new URL('../assets/corals/custom-colonies/reef-montipora-undata-cap.glb', import.meta.url).href,
  'reef-montipora-sunset-shelf': new URL('../assets/corals/custom-colonies/reef-montipora-sunset-shelf.glb', import.meta.url).href,
  'reef-goniopora-flowerpot-lps': new URL('../assets/corals/custom-colonies/reef-goniopora-flowerpot-lps.glb', import.meta.url).href,
  'reef-favia-war-coral': new URL('../assets/corals/custom-colonies/reef-favia-war-coral.glb', import.meta.url).href,
  'reef-seriatopora-pink-birdsnest': new URL('../assets/corals/custom-colonies/reef-seriatopora-pink-birdsnest.glb', import.meta.url).href,
  'reef-pocillopora-cauliflower-bush': new URL('../assets/corals/custom-colonies/reef-pocillopora-cauliflower-bush.glb', import.meta.url).href,
  'reef-sinularia-finger-leather': new URL('../assets/corals/custom-colonies/reef-sinularia-finger-leather.glb', import.meta.url).href,
  'reef-xenia-pulsing-plume': new URL('../assets/corals/custom-colonies/reef-xenia-pulsing-plume.glb', import.meta.url).href,
  'coral-acropora-staghorn': new URL('../assets/corals/coral-acropora-staghorn.glb', import.meta.url).href,
  'coral-acropora-table': new URL('../assets/corals/coral-acropora-table.glb', import.meta.url).href,
  'coral-montipora-plate': new URL('../assets/corals/coral-montipora-plate.glb', import.meta.url).href,
  'coral-euphyllia-torch': new URL('../assets/corals/coral-euphyllia-torch.glb', import.meta.url).href,
  'coral-euphyllia-hammer': new URL('../assets/corals/coral-euphyllia-hammer.glb', import.meta.url).href,
  'coral-anemone-bta': new URL('../assets/corals/coral-anemone-bta.glb', import.meta.url).href,
  'coral-brain-diploria': new URL('../assets/corals/coral-brain-diploria.glb', import.meta.url).href,
  'coral-zoanthid-mat': new URL('../assets/corals/coral-zoanthid-mat.glb', import.meta.url).href,
})

const SOCKET_PREFIX_TO_ARCHETYPE: Record<string, CoralArchetype> = {
  sps_crest: 'branching-sps',
  plate_ledge: 'plating-sps',
  lps_mid: 'tentaculate-lps',
  brain_apron: 'mounded-lps',
  anemone_crevice: 'host-anemone',
  soft_mat: 'zoanthid-mat',
}

type CoralGeometryBoundState = {
  baseSphere: THREE.Sphere
  maxMargin: number
  maxSoftAmplitudeM: number
  rigidMarginRecorded: boolean
  invalid: boolean
}

type CoralMaterialBoundBinding = {
  geometry: THREE.BufferGeometry
  role: CoralPrimitiveRole
  binding: ReturnType<typeof applyCoralRawMaskMaterial>
}

// Coral templates are cached and cloned with shared BufferGeometry. Keep the
// original sphere once per geometry and grow it monotonically as more bindings
// are attached; repeated socket rebuilds must not accumulate padding.
const coralGeometryBoundStates = new WeakMap<THREE.BufferGeometry, CoralGeometryBoundState>()
const CORAL_SKIRT_SMOOTHSTEP_MIN_M = -0.006
const CORAL_SKIRT_SMOOTHSTEP_MAX_M = 0.018
const CORAL_SKIRT_XZ_SCALE_MIN = 0.55
const CORAL_SKIRT_Y_DROP_M = 0.008
const CORAL_SWAY_X_GAIN = 1.38
const CORAL_SWAY_Z_GAIN = 1.10
const CORAL_SWAY_Y_GAIN = 0.18
const CORAL_BOUNDS_NUMERIC_PAD_M = 1e-5

function coralSmoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function measureCoralShaderMargin(
  geometry: THREE.BufferGeometry,
  role: CoralPrimitiveRole,
  amplitude: number,
): number | null {
  const position = geometry.getAttribute('position')
  const color = geometry.getAttribute('color')
  if (!position || position.count === 0 || !color || color.itemSize !== 4 || color.count !== position.count) return null

  let margin = 0
  let numericScale = 1
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const r = color.getX(i), g = color.getY(i), b = color.getZ(i), a = color.getW(i)
    if (![x, y, z, r, g, b, a].every(Number.isFinite)) return null

    const tuck = 1 - coralSmoothstep(CORAL_SKIRT_SMOOTHSTEP_MIN_M, CORAL_SKIRT_SMOOTHSTEP_MAX_M, y)
    const flex = role === 'coral-soft' ? Math.pow(THREE.MathUtils.clamp(r, 0, 1), 1.8) : 0
    const maxX = (1 - CORAL_SKIRT_XZ_SCALE_MIN) * tuck * Math.abs(x)
      + CORAL_SWAY_X_GAIN * amplitude * flex
    const maxZ = (1 - CORAL_SKIRT_XZ_SCALE_MIN) * tuck * Math.abs(z)
      + CORAL_SWAY_Z_GAIN * amplitude * flex
    const maxY = CORAL_SKIRT_Y_DROP_M * tuck
      + CORAL_SWAY_Y_GAIN * (CORAL_SWAY_X_GAIN + CORAL_SWAY_Z_GAIN) * amplitude * flex * flex
    const maxAbsX = Math.abs(x) + maxX
    const maxAbsY = Math.abs(y) + maxY
    const maxAbsZ = Math.abs(z) + maxZ
    if (![maxX, maxY, maxZ, maxAbsX, maxAbsY, maxAbsZ].every(value => Number.isFinite(Math.fround(value)))) {
      return null
    }
    margin = Math.max(margin, Math.hypot(maxX, maxY, maxZ))
    numericScale = Math.max(numericScale, maxAbsX, maxAbsY, maxAbsZ)
  }
  return margin + CORAL_BOUNDS_NUMERIC_PAD_M * numericScale
}

/** The shader margin measured by assembly, independent of importer sphere slack. */
export function measuredCoralShaderMargin(geometry: THREE.BufferGeometry): number | undefined {
  const state = coralGeometryBoundStates.get(geometry)
  if (state) return !state.invalid ? state.maxMargin : undefined
  const externalMargin = geometry.userData?.reefFreshSwayMarginM
  return typeof externalMargin === 'number' && Number.isFinite(externalMargin) && externalMargin >= 0
    ? externalMargin
    : undefined
}

/**
 * Extends a shared coral geometry sphere for every vertex position the shader
 * can reach within the assembly contract: immutable POSITION/COLOR_0 data, a
 * fixed role uniform, and motion scale owned by assemble.update(). The envelope
 * covers the basal skirt tuck for both roles and the absolute sine/cosine flow
 * limits for soft tissue, using the binding's actual amplitude uniform. Three
 * applies this local sphere through each mesh transform for camera and shadow
 * culling. Arbitrary direct geometry or role/motion-uniform mutation is unsupported.
 */
function ensureCoralShaderBounds(
  geometry: THREE.BufferGeometry,
  role: CoralPrimitiveRole,
  flowAmplitudeM: number,
): void {
  const position = geometry.getAttribute('position')
  if (!position || position.count === 0) return

  if (geometry.boundingSphere === null) geometry.computeBoundingSphere()
  let state = coralGeometryBoundStates.get(geometry)
  if (!state) {
    const invalid = !Number.isFinite(geometry.boundingSphere!.radius)
      || !Number.isFinite(geometry.boundingSphere!.center.x)
      || !Number.isFinite(geometry.boundingSphere!.center.y)
      || !Number.isFinite(geometry.boundingSphere!.center.z)
    state = {
      baseSphere: geometry.boundingSphere!.clone(),
      maxMargin: 0,
      maxSoftAmplitudeM: -1,
      rigidMarginRecorded: false,
      invalid,
    }
    coralGeometryBoundStates.set(geometry, state)
  }

  const flowMagnitude = Math.abs(flowAmplitudeM)
  const flowOverflowsShaderFloat = !Number.isFinite(flowAmplitudeM)
    || !Number.isFinite(Math.fround(flowMagnitude))
    || !Number.isFinite(Math.fround(flowMagnitude * CORAL_SWAY_X_GAIN))
    || !Number.isFinite(Math.fround(flowMagnitude * CORAL_SWAY_Z_GAIN))
    || !Number.isFinite(Math.fround(flowMagnitude * (CORAL_SWAY_X_GAIN + CORAL_SWAY_Z_GAIN)))
  if (state.invalid || flowOverflowsShaderFloat) {
    state.invalid = true
    geometry.boundingSphere!.copy(state.baseSphere)
    geometry.boundingSphere!.radius = Infinity
    return
  }

  const soft = role === 'coral-soft'
  const amplitude = soft ? Math.abs(flowAmplitudeM) : 0
  const alreadyCovered = soft
    ? amplitude <= state.maxSoftAmplitudeM
    : state.rigidMarginRecorded
  if (!alreadyCovered) {
    const margin = measureCoralShaderMargin(geometry, role, amplitude)
    if (margin === null) {
      state.invalid = true
      geometry.boundingSphere!.copy(state.baseSphere)
      geometry.boundingSphere!.radius = Infinity
      return
    }
    state.maxMargin = Math.max(state.maxMargin, margin)
    if (soft) state.maxSoftAmplitudeM = amplitude
    else state.rigidMarginRecorded = true
  }

  geometry.boundingSphere!.copy(state.baseSphere)
  geometry.boundingSphere!.radius += state.maxMargin
}

// Cohesive, velvety actinic-daylight reef palettes matching more_realistic_reef_guide.png (AQ-95 & AQ-101):
const PALETTE_ROYAL_VIOLET_ACROPORA: CoralPaletteOverride = {
  baseColor: '#5c46c8',
  tipColor: '#b89cff',
  creviceColor: '#221652',
  regradeStrength: 0.94,
  roughness: 0.78,
  subsurfaceStrength: 0.38,
  fluorescenceStrength: 0.24,
}
const PALETTE_CORAL_ROSE_ACROPORA: CoralPaletteOverride = {
  baseColor: '#d85c84',
  tipColor: '#ffc8dc',
  creviceColor: '#521a30',
  regradeStrength: 0.93,
  roughness: 0.80,
  subsurfaceStrength: 0.40,
  fluorescenceStrength: 0.20,
}
const PALETTE_NEON_GREEN_STAGHORN_SPS: CoralPaletteOverride = {
  baseColor: '#34cc58',
  tipColor: '#88f792',
  creviceColor: '#164d24',
  regradeStrength: 0.92,
  roughness: 0.78,
  subsurfaceStrength: 0.40,
  fluorescenceStrength: 0.26,
}
const PALETTE_TERRACOTTA_MONTIPORA_PLATE: CoralPaletteOverride = {
  baseColor: '#b85042',
  tipColor: '#f7d4c8',
  creviceColor: '#481a14',
  regradeStrength: 0.94,
  roughness: 0.82,
  subsurfaceStrength: 0.36,
  fluorescenceStrength: 0.16,
}
const PALETTE_EUPHYLLIA_GREEN_GOLD_TORCH: CoralPaletteOverride = {
  baseColor: '#2ec84e',
  tipColor: '#eef862',
  creviceColor: '#123e1c',
  regradeStrength: 0.94,
  roughness: 0.42,
  subsurfaceStrength: 0.52,
  fluorescenceStrength: 0.28,
}
const PALETTE_EUPHYLLIA_TEAL_HAMMER: CoralPaletteOverride = {
  baseColor: '#28a86e',
  tipColor: '#8ef598',
  creviceColor: '#103c28',
  regradeStrength: 0.93,
  roughness: 0.46,
  subsurfaceStrength: 0.48,
  fluorescenceStrength: 0.24,
}
const PALETTE_FIERY_ACANTHASTREA_LPS: CoralPaletteOverride = {
  baseColor: '#e64422',
  tipColor: '#ff9668',
  creviceColor: '#1a4c54',
  regradeStrength: 0.95,
  roughness: 0.68,
  subsurfaceStrength: 0.44,
  fluorescenceStrength: 0.26,
}
const PALETTE_ZOANTHID_ORANGE_GREEN: CoralPaletteOverride = {
  baseColor: '#e85820',
  tipColor: '#6cf558',
  creviceColor: '#3a1c12',
  regradeStrength: 0.94,
  roughness: 0.72,
  subsurfaceStrength: 0.42,
  fluorescenceStrength: 0.26,
}
const PALETTE_TRIDACNA_COBALT_MANTLE: CoralPaletteOverride = {
  baseColor: '#2248c8',
  tipColor: '#58dff8',
  creviceColor: '#0e1c52',
  regradeStrength: 0.95,
  roughness: 0.64,
  subsurfaceStrength: 0.46,
  fluorescenceStrength: 0.24,
}
const PALETTE_GONIOPORA_MAGENTA_FLOWER: CoralPaletteOverride = {
  baseColor: '#a83cb2',
  tipColor: '#f294ec',
  creviceColor: '#3c1244',
  regradeStrength: 0.93,
  roughness: 0.52,
  subsurfaceStrength: 0.48,
  fluorescenceStrength: 0.22,
}
const PALETTE_GSP_GREEN_CARPET: CoralPaletteOverride = {
  baseColor: '#48b838',
  tipColor: '#92f56c',
  creviceColor: '#1e4f18',
  regradeStrength: 0.95,
  roughness: 0.86,
  subsurfaceStrength: 0.42,
  fluorescenceStrength: 0.24,
}
const PALETTE_RICORDEA: CoralPaletteOverride = {
  surfaceMode: 'baked-pbr',
  baseColor: '#596f9a',
  tipColor: '#82bfb2',
  creviceColor: '#32344a',
  regradeStrength: 0.16,
  roughness: 1,
  fluorescenceStrength: 0.08,
}
const PALETTE_ANEMONE_COLUMN_TERRACOTTA: CoralPaletteOverride = {
  baseColor: '#d8481c',
  tipColor: '#f7ead8',
  creviceColor: '#5c1210',
  regradeStrength: 0.22,
  roughness: 0.52,
  subsurfaceStrength: 0.44,
  fluorescenceStrength: 0.14,
}
const PALETTE_ANEMONE_COLUMN_SIENNA: CoralPaletteOverride = {
  surfaceMode: 'baked-pbr',
  baseColor: '#815348',
  tipColor: '#b18c78',
  creviceColor: '#382722',
  regradeStrength: 0.18,
  roughness: 1,
  fluorescenceStrength: 0,
}
const PALETTE_GOLDEN_PEACH_ANEMONE: CoralPaletteOverride = {
  surfaceMode: 'baked-pbr',
  baseColor: '#d79779',
  tipColor: '#f2d7bc',
  creviceColor: '#624036',
  regradeStrength: 0.23,
  roughness: 1,
  fluorescenceStrength: 0.07,
}
const PALETTE_ROSE_MAUVE_ANEMONE: CoralPaletteOverride = {
  surfaceMode: 'baked-pbr',
  baseColor: '#ab6e72',
  tipColor: '#edb5ac',
  creviceColor: '#543840',
  regradeStrength: 0.21,
  roughness: 1,
  fluorescenceStrength: 0.08,
}

/**
 * 6-Species Reef Ecosystem Zonation matching more_realistic_reef_guide.png (AQ-95 & AQ-101):
 * - Left Peak (Height + Focus): Royal-violet & coral-rose branching Acropora at the apex,
 *   broad terracotta-rose Montipora plate jutting from the mid-upper plateau shelf,
 *   huge flowing green/gold Euphyllia torch & hammer on the lower-left flank,
 *   and fiery orange-red Acanthastrea + emerald brain coral along the lower apron.
 * - Center Arch & Right Island (Depth + Flow + Balance): Open coral-encrusted arch bridge
 *   topped with orange/green colonial Zoanthids, balanced coral-pink & violet Acropora on the right crest,
 *   peach-pink Goniopora/anemone in the lower-front, and deep cobalt-blue Tridacna mantle on the right apron.
 */
export const DEFAULT_LEFT_ISLAND_MOUNTS: readonly ModularCoralMountEntry[] = [
  // 1. Left Peak Apex: custom baked-PBR antler Acropora; companion scatters keep the legacy violet palette.
  {
    socketName: 'socket_sps_crest_01',
    coralAssetId: 'reef-acropora-antler',
    archetype: 'branching-sps',
    yawRad: 0.20,
    scale: 1.10,
    tiltXRad: 0.04,
    tiltZRad: 0.06,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#8b71a8', tipColor: '#c1afca', creviceColor: '#383047',
      regradeStrength: 0.45, roughness: 1.0, fluorescenceStrength: 0.08,
    },
    scatterPaletteOverride: PALETTE_ROYAL_VIOLET_ACROPORA,
  },
  {
    socketName: 'socket_sps_crest_02',
    coralAssetId: 'reef-acropora-violet-millepora',
    archetype: 'branching-sps',
    yawRad: -0.20,
    scale: 1.24,
    tiltXRad: 0.05,
    tiltZRad: -0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#7a52a8',
      tipColor: '#d4b8f0',
      creviceColor: '#2d1844',
      regradeStrength: 0.36,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
    scatterPaletteOverride: PALETTE_ROYAL_VIOLET_ACROPORA,
  },
  {
    socketName: 'socket_sps_crest_03',
    coralAssetId: 'reef-acropora-staghorn-thicket',
    archetype: 'branching-sps',
    yawRad: 1.20,
    scale: 1.15,
    tiltXRad: 0.04,
    tiltZRad: -0.08,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2ea852',
      tipColor: '#b4f596',
      creviceColor: '#144424',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
    scatterPaletteOverride: PALETTE_NEON_GREEN_STAGHORN_SPS,
  },
  // 2. Mid-Upper Cantilevered Plateau Shelf: Broad Terracotta-Rose Montipora Plate
  {
    socketName: 'socket_plate_ledge_01',
    coralAssetId: 'reef-montipora-whorled-plate',
    archetype: 'plating-sps',
    yawRad: 0.10,
    scale: 1.18,
    tiltXRad: 0.04,
    tiltZRad: 0.05,
    offsetM: [-0.03, -0.008, 0.01],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#c2604e',
      tipColor: '#f5dcd0',
      creviceColor: '#4c1e16',
      regradeStrength: 0.38,
      roughness: 1,
      fluorescenceStrength: 0.06,
    },
    scatterPaletteOverride: PALETTE_TERRACOTTA_MONTIPORA_PLATE,
  },
  {
    socketName: 'socket_plate_ledge_02',
    coralAssetId: 'reef-montipora-undata-cap',
    archetype: 'plating-sps',
    yawRad: -0.40,
    scale: 0.96,
    tiltXRad: 0.05,
    tiltZRad: -0.06,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#cf6828',
      tipColor: '#f5d478',
      creviceColor: '#3d3014',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
    scatterPaletteOverride: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
  // 3. Lower-Left & Mid Ledges: Lush Neon-Green/Gold Euphyllia Torch & Hammer + Fiery Acanthastrea
  {
    socketName: 'socket_lps_mid_01',
    coralAssetId: 'reef-euphyllia-flowing-torch',
    archetype: 'tentaculate-lps',
    yawRad: 0.20,
    scale: 1.28,
    tiltXRad: 0.16,
    tiltZRad: 0.08,
    offsetM: [0.0, -0.052, -0.016],
    paletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#90a75a', tipColor: '#e7e0b2', creviceColor: '#3c4630', regradeStrength: 0.35, roughness: 1, fluorescenceStrength: 0.07 },
    rigidPaletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#b4aa91', tipColor: '#d4cbb6', creviceColor: '#4d4539', regradeStrength: 0.15, roughness: 1, fluorescenceStrength: 0 },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_EUPHYLLIA_GREEN_GOLD_TORCH,
  },
  {
    socketName: 'socket_lps_mid_02',
    coralAssetId: 'reef-euphyllia-gold-torch',
    archetype: 'tentaculate-lps',
    yawRad: -0.30,
    scale: 1.04,
    tiltXRad: 0.15,
    tiltZRad: -0.05,
    offsetM: [0, -0.062, -0.020],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#c97834',
      tipColor: '#f5e27a',
      creviceColor: '#3a1c42',
      regradeStrength: 0.30,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#aba08a',
      tipColor: '#cfc5b0',
      creviceColor: '#484035',
      regradeStrength: 0.16,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_FIERY_ACANTHASTREA_LPS,
  },
  {
    socketName: 'socket_lps_mid_03',
    coralAssetId: 'reef-euphyllia-anchor-hammer',
    archetype: 'tentaculate-lps',
    yawRad: 0.60,
    scale: 0.88,
    tiltXRad: 0.12,
    tiltZRad: 0.04,
    offsetM: [-0.027, -0.008, -0.015],
    paletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#38a87c', tipColor: '#b4f5a8', creviceColor: '#163c2e', regradeStrength: 0.35, roughness: 1, fluorescenceStrength: 0.08 },
    rigidPaletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#b2a890', tipColor: '#d2c9b4', creviceColor: '#4b4338', regradeStrength: 0.15, roughness: 1, fluorescenceStrength: 0 },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_EUPHYLLIA_TEAL_HAMMER,
  },
  {
    socketName: 'socket_anemone_crevice_01',
    coralAssetId: 'reef-anemone-rose-bta',
    archetype: 'host-anemone',
    yawRad: 0.10,
    scale: 0.98,
    tiltXRad: 0.15,
    tiltZRad: -0.04,
    offsetM: [0, -0.025, 0.004],
    paletteOverride: PALETTE_ROSE_MAUVE_ANEMONE,
    columnPaletteOverride: { ...PALETTE_ANEMONE_COLUMN_TERRACOTTA, surfaceMode: 'baked-pbr', roughness: 1, fluorescenceStrength: 0 },
  },
  // 4. Foreground Apron: Emerald Brain Coral, Fiery Orange-Red Acanthastrea & Colonial Zoanthids
  {
    socketName: 'socket_brain_apron_01',
    coralAssetId: 'reef-brain-meandroid-diploria',
    archetype: 'mounded-lps',
    yawRad: 0.30,
    scale: 1.08,
    tiltXRad: 0.40,
    tiltZRad: 0.04,
    offsetM: [0, -0.018, -0.012],
    paletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#587854', tipColor: '#7cf0a8', creviceColor: '#26241e', regradeStrength: 0.36, roughness: 1, fluorescenceStrength: 0.12 },
    scatterPaletteOverride: PALETTE_EUPHYLLIA_TEAL_HAMMER,
  },
  {
    socketName: 'socket_brain_apron_02',
    coralAssetId: 'reef-acanthastrea-lordhowensis',
    archetype: 'mounded-lps',
    yawRad: -0.40,
    scale: 1.08,
    tiltXRad: 0.10,
    tiltZRad: -0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d94828',
      tipColor: '#ffa878',
      creviceColor: '#183e46',
      regradeStrength: 0.32,
      roughness: 1,
      fluorescenceStrength: 0.11,
    },
    scatterPaletteOverride: PALETTE_FIERY_ACANTHASTREA_LPS,
  },
  {
    socketName: 'socket_soft_mat_01',
    coralAssetId: 'reef-zoanthid-colonial-mat',
    archetype: 'zoanthid-mat',
    yawRad: 0.20,
    scale: 1.05,
    tiltXRad: 0.10,
    tiltZRad: 0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#d45a2a', tipColor: '#7ef564', creviceColor: '#381c18', regradeStrength: 0.34, roughness: 1, fluorescenceStrength: 0.10 },
    rigidPaletteOverride: { surfaceMode: 'baked-pbr', baseColor: '#6e5864', tipColor: '#96828c', creviceColor: '#2e2229', regradeStrength: 0.20, roughness: 1, fluorescenceStrength: 0 },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
] as const

export const DEFAULT_RIGHT_ISLAND_MOUNTS: readonly ModularCoralMountEntry[] = [
  // 1. Center-Right Arch & Balanced Right Island Crest: Rose-Pink & Cream Tabular Acropora (photoreal custom variant)
  {
    socketName: 'socket_sps_crest_04',
    coralAssetId: 'reef-acropora-tabular-plate',
    archetype: 'branching-sps',
    yawRad: 0.20,
    scale: 1.45,
    tiltXRad: 0.04,
    tiltZRad: 0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#c96f8b',
      tipColor: '#f2d9e2',
      creviceColor: '#4c2131',
      regradeStrength: 0.42,
      roughness: 1,
      fluorescenceStrength: 0.06,
    },
    scatterPaletteOverride: PALETTE_CORAL_ROSE_ACROPORA,
  },
  {
    socketName: 'socket_sps_crest_05',
    coralAssetId: 'reef-acropora-corymbose',
    archetype: 'branching-sps',
    yawRad: -0.50,
    scale: 1.40,
    tiltXRad: 0.04,
    tiltZRad: -0.06,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#c7a0a9', tipColor: '#e8d8cc', creviceColor: '#4c3942',
      regradeStrength: 0.72, roughness: 1, fluorescenceStrength: 0.05,
    },
    scatterPaletteOverride: PALETTE_CORAL_ROSE_ACROPORA,
  },
  {
    socketName: 'socket_sps_crest_06',
    coralAssetId: 'reef-stylophora-magenta-club',
    archetype: 'branching-sps',
    yawRad: 0.80,
    scale: 1.28,
    tiltXRad: 0.04,
    tiltZRad: 0.06,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#c43e82',
      tipColor: '#f5c2dc',
      creviceColor: '#481430',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
    scatterPaletteOverride: PALETTE_GONIOPORA_MAGENTA_FLOWER,
  },
  // 2. Arch Span & Flank Ledges: Colonial Zoanthid Arch Bridge & Magenta Goniopora
  {
    socketName: 'socket_plate_ledge_03',
    coralAssetId: 'reef-montipora-sunset-shelf',
    archetype: 'plating-sps',
    yawRad: 0.40,
    scale: 0.92,
    tiltXRad: 0.04,
    tiltZRad: 0.06,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d95826',
      tipColor: '#9cf588',
      creviceColor: '#481b10',
      regradeStrength: 0.32,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
    scatterPaletteOverride: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
  {
    socketName: 'socket_plate_ledge_04',
    coralAssetId: 'reef-montipora-tier-shelf',
    archetype: 'plating-sps',
    yawRad: -0.30,
    scale: 1.04,
    tiltXRad: 0.04,
    tiltZRad: -0.06,
    offsetM: [0.04, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#9c4a9e',
      tipColor: '#ebd0f0',
      creviceColor: '#3a163d',
      regradeStrength: 0.38,
      roughness: 1,
      fluorescenceStrength: 0.07,
    },
    scatterPaletteOverride: PALETTE_GONIOPORA_MAGENTA_FLOWER,
  },
  // 3. Mid-Right Ledges: Chartreuse Euphyllia Hammer & Peach-Pink Flowing Goniopora/Anemone
  {
    socketName: 'socket_lps_mid_04',
    coralAssetId: 'reef-euphyllia-branching-frogspawn',
    archetype: 'tentaculate-lps',
    yawRad: 0.20,
    scale: 1.06,
    tiltXRad: 0.12,
    tiltZRad: 0.06,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2fa86e',
      tipColor: '#c8f58e',
      creviceColor: '#123e2c',
      regradeStrength: 0.30,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#aba08a',
      tipColor: '#cfc5b0',
      creviceColor: '#484035',
      regradeStrength: 0.16,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_GSP_GREEN_CARPET,
  },
  {
    socketName: 'socket_lps_mid_05',
    coralAssetId: 'reef-anemone-sunburst-bta',
    archetype: 'tentaculate-lps',
    yawRad: -0.40,
    scale: 1.12,
    tiltXRad: 0.27,
    tiltZRad: -0.06,
    offsetM: [0, -0.026, -0.008],
    paletteOverride: PALETTE_GOLDEN_PEACH_ANEMONE,
    columnPaletteOverride: PALETTE_ANEMONE_COLUMN_SIENNA,
  },
  {
    socketName: 'socket_lps_mid_06',
    coralAssetId: 'reef-goniopora-flowerpot-lps',
    archetype: 'tentaculate-lps',
    yawRad: 0.50,
    scale: 0.96,
    tiltXRad: 0.10,
    tiltZRad: 0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#e26a58',
      tipColor: '#9af5c4',
      creviceColor: '#581c28',
      regradeStrength: 0.28,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#a69c88',
      tipColor: '#cbc2ae',
      creviceColor: '#484036',
      regradeStrength: 0.16,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
  // 4. Right Foreground Apron: Dragon-Soul Favia War Coral & Deep Ultramarine-Blue Tridacna Mantle
  {
    socketName: 'socket_brain_apron_03',
    coralAssetId: 'reef-favia-war-coral',
    archetype: 'mounded-lps',
    yawRad: -0.20,
    scale: 1.02,
    tiltXRad: 0.10,
    tiltZRad: 0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#a82234',
      tipColor: '#66f08a',
      creviceColor: '#320b14',
      regradeStrength: 0.30,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
    scatterPaletteOverride: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
  {
    socketName: 'socket_brain_apron_04',
    coralAssetId: 'reef-brain-fleshy-lobophyllia',
    archetype: 'mounded-lps',
    yawRad: 0.50,
    scale: 1.12,
    tiltXRad: 0.35,
    tiltZRad: -0.04,
    offsetM: [0, -0.019, -0.010],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#3558a8',
      tipColor: '#66e4f2',
      creviceColor: '#162248',
      regradeStrength: 0.36,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
    scatterPaletteOverride: PALETTE_TRIDACNA_COBALT_MANTLE,
  },
  {
    socketName: 'socket_soft_mat_02',
    coralAssetId: 'reef-zoanthid-palythoa-cluster',
    archetype: 'zoanthid-mat',
    yawRad: -0.10,
    scale: 1.04,
    tiltXRad: 0.10,
    tiltZRad: 0.04,
    offsetM: [0.0, -0.008, 0.0],
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2ea888',
      tipColor: '#9cf264',
      creviceColor: '#163830',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#6b5e54',
      tipColor: '#94867a',
      creviceColor: '#2e2722',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
    scatterPaletteOverride: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
] as const

const EXTRA_COMPANION_CLUSTERS_LEFT: ReadonlyArray<{
  parentSocket: string
  coralAssetId: string
  localOffsetM: [number, number, number]
  yawRad: number
  tiltXRad: number
  tiltZRad: number
  scale: number
  paletteOverride: CoralPaletteOverride
  columnPaletteOverride?: CoralPaletteOverride
  rigidPaletteOverride?: CoralPaletteOverride
  preserveSkeletonShape?: boolean
}> = [
  // Lush Montipora tier-shelf companion overlapping below the upper-left whorled plate
  {
    parentSocket: 'socket_plate_ledge_01',
    coralAssetId: 'reef-montipora-tier-shelf',
    localOffsetM: [0.042, -0.024, 0.028],
    yawRad: 0.45,
    tiltXRad: 0.04,
    tiltZRad: 0.03,
    scale: 0.56,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#a84e8e',
      tipColor: '#ebd4f2',
      creviceColor: '#3a163d',
      regradeStrength: 0.36,
      roughness: 1,
      fluorescenceStrength: 0.07,
    },
  },
  // Denser branching shoulder below the tall left antler.
  {
    parentSocket: 'socket_sps_crest_01',
    coralAssetId: 'reef-acropora-corymbose',
    localOffsetM: [-0.085, -0.052, 0.031],
    yawRad: 0.12,
    tiltXRad: 0.06,
    tiltZRad: 0.14,
    scale: 0.89,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#875e9d',
      tipColor: '#d8bcf2',
      creviceColor: '#352342',
      regradeStrength: 0.62,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
  },
  // Dragon-soul Favia sub-colony nestled beside the lower-left Diploria brain apron
  {
    parentSocket: 'socket_brain_apron_01',
    coralAssetId: 'reef-favia-war-coral',
    localOffsetM: [-0.048, -0.012, 0.022],
    yawRad: 0.65,
    tiltXRad: 0.06,
    tiltZRad: 0.04,
    scale: 0.54,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#a82234',
      tipColor: '#66f08a',
      creviceColor: '#320b14',
      regradeStrength: 0.30,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
  },
  // Fleshy Lobophyllia below the inside apron, above the sand.
  {
    parentSocket: 'socket_brain_apron_02',
    coralAssetId: 'reef-brain-fleshy-lobophyllia',
    localOffsetM: [-0.115, -0.017, 0.045],
    yawRad: 0.18,
    tiltXRad: 0.16,
    tiltZRad: -0.04,
    scale: 0.75,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#6e884a',
      tipColor: '#c6dd7b',
      creviceColor: '#33361e',
      regradeStrength: 0.65,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
  },
  // Dense broad-coverage reef carpet: Seriatopora birdsnest, Pocillopora cauliflower,
  // Sinularia finger-leather & Xenia pulsing plumes across bare left-island rock faces.
  {
    parentSocket: 'socket_sps_crest_01',
    coralAssetId: 'reef-xenia-pulsing-plume',
    localOffsetM: [-0.065, -0.055, 0.042],
    yawRad: 0.25,
    tiltXRad: 0.42,
    tiltZRad: 0.14,
    scale: 0.72,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d978a8',
      tipColor: '#ffe8f4',
      creviceColor: '#5c2646',
      regradeStrength: 0.28,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#5c3c4e',
      tipColor: '#845c72',
      creviceColor: '#281822',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_lps_mid_01',
    coralAssetId: 'reef-seriatopora-pink-birdsnest',
    localOffsetM: [-0.055, -0.018, 0.022],
    yawRad: 0.35,
    tiltXRad: 0.55,
    tiltZRad: 0.18,
    scale: 0.66,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d4487e',
      tipColor: '#ffd4ea',
      creviceColor: '#4c142e',
      regradeStrength: 0.30,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
  },
  {
    parentSocket: 'socket_lps_mid_02',
    coralAssetId: 'reef-seriatopora-pink-birdsnest',
    localOffsetM: [0.031, -0.057, 0.014],
    yawRad: -0.40,
    tiltXRad: 0.58,
    tiltZRad: -0.16,
    scale: 0.56,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#7a52a8',
      tipColor: '#e2d0ff',
      creviceColor: '#2a1842',
      regradeStrength: 0.42,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
  },
  {
    parentSocket: 'socket_plate_ledge_01',
    coralAssetId: 'reef-pocillopora-cauliflower-bush',
    localOffsetM: [-0.025, -0.042, 0.068],
    yawRad: 0.42,
    tiltXRad: 0.58,
    tiltZRad: 0.14,
    scale: 0.72,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#228a46',
      tipColor: '#a6f092',
      creviceColor: '#0e341c',
      regradeStrength: 0.32,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
  },
  {
    parentSocket: 'socket_lps_mid_01',
    coralAssetId: 'reef-xenia-pulsing-plume',
    localOffsetM: [-0.065, -0.015, 0.018],
    yawRad: -0.22,
    tiltXRad: 0.52,
    tiltZRad: 0.16,
    scale: 0.64,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#b894d8',
      tipColor: '#f2ecff',
      creviceColor: '#402c5c',
      regradeStrength: 0.36,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#4c3e60',
      tipColor: '#726288',
      creviceColor: '#221a30',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_plate_ledge_02',
    coralAssetId: 'reef-sinularia-finger-leather',
    localOffsetM: [0.025, -0.055, 0.055],
    yawRad: 0.55,
    tiltXRad: 0.36,
    tiltZRad: -0.12,
    scale: 0.72,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#b89272',
      tipColor: '#f2dfc8',
      creviceColor: '#4a3224',
      regradeStrength: 0.46,
      roughness: 1,
      fluorescenceStrength: 0.06,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#5c4638',
      tipColor: '#846a58',
      creviceColor: '#2a1e16',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_plate_ledge_01',
    coralAssetId: 'reef-sinularia-finger-leather',
    localOffsetM: [0.025, -0.075, 0.055],
    yawRad: -0.35,
    tiltXRad: 0.42,
    tiltZRad: 0.08,
    scale: 0.76,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#369650',
      tipColor: '#bcf598',
      creviceColor: '#163c20',
      regradeStrength: 0.28,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2a4a32',
      tipColor: '#4a7254',
      creviceColor: '#122216',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_plate_ledge_02',
    coralAssetId: 'reef-pocillopora-cauliflower-bush',
    localOffsetM: [-0.015, -0.055, 0.048],
    yawRad: -0.45,
    tiltXRad: 0.44,
    tiltZRad: -0.14,
    scale: 0.76,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2ea86a',
      tipColor: '#a8f8c4',
      creviceColor: '#12422a',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
  },
]

const EXTRA_COMPANION_CLUSTERS_RIGHT: ReadonlyArray<{
  parentSocket: string
  coralAssetId: string
  localOffsetM: [number, number, number]
  yawRad: number
  tiltXRad: number
  tiltZRad: number
  scale: number
  paletteOverride: CoralPaletteOverride
  columnPaletteOverride?: CoralPaletteOverride
  rigidPaletteOverride?: CoralPaletteOverride
  preserveSkeletonShape?: boolean
}> = [
  // Layered Montipora undata cap stepping below the right tier-shelf plate
  {
    parentSocket: 'socket_plate_ledge_04',
    coralAssetId: 'reef-montipora-undata-cap',
    localOffsetM: [-0.044, -0.022, 0.026],
    yawRad: -0.55,
    tiltXRad: 0.05,
    tiltZRad: -0.05,
    scale: 0.56,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#cf6828',
      tipColor: '#f5d478',
      creviceColor: '#3d3014',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
  },
  // Secondary neon-green staghorn thicket flanking the left-side right crest
  {
    parentSocket: 'socket_sps_crest_06',
    coralAssetId: 'reef-acropora-staghorn-thicket',
    localOffsetM: [-0.048, -0.020, 0.020],
    yawRad: 0.62,
    tiltXRad: 0.05,
    tiltZRad: -0.06,
    scale: 0.56,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2ea852',
      tipColor: '#b4f596',
      creviceColor: '#144424',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
  },
  // Fiery Acanthastrea sub-colony flanking the right Lobophyllia apron
  {
    parentSocket: 'socket_brain_apron_04',
    coralAssetId: 'reef-acanthastrea-lordhowensis',
    localOffsetM: [0.048, -0.012, 0.020],
    yawRad: 0.38,
    tiltXRad: 0.06,
    tiltZRad: -0.04,
    scale: 0.54,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d94828',
      tipColor: '#ffa878',
      creviceColor: '#183e46',
      regradeStrength: 0.32,
      roughness: 1,
      fluorescenceStrength: 0.11,
    },
  },
  // Indigo mushroom discs spread from the shaded lower lip of the apron.
  {
    parentSocket: 'socket_brain_apron_04',
    coralAssetId: 'reef-ricordea-florida',
    localOffsetM: [-0.072, -0.018, 0.067],
    yawRad: -0.28,
    tiltXRad: 0.48,
    tiltZRad: 0.11,
    scale: 0.93,
    paletteOverride: PALETTE_RICORDEA,
  },
  // Colonial zoanthid mat creeping along the lower-left Favia apron
  {
    parentSocket: 'socket_brain_apron_03',
    coralAssetId: 'reef-zoanthid-colonial-mat',
    localOffsetM: [-0.046, -0.014, 0.018],
    yawRad: 0.42,
    tiltXRad: 0.08,
    tiltZRad: 0.04,
    scale: 0.52,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d45a2a',
      tipColor: '#7ef564',
      creviceColor: '#381c18',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#6e5864',
      tipColor: '#96828c',
      creviceColor: '#2e2229',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  // Dense broad-coverage reef carpet across bare right-island faces (preserving moray cave corridor).
  {
    parentSocket: 'socket_sps_crest_06',
    coralAssetId: 'reef-xenia-pulsing-plume',
    localOffsetM: [-0.035, -0.065, 0.055],
    yawRad: -0.30,
    tiltXRad: 0.46,
    tiltZRad: 0.12,
    scale: 0.78,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#b8bce8',
      tipColor: '#f4f6ff',
      creviceColor: '#384068',
      regradeStrength: 0.38,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#484c6c',
      tipColor: '#6c7296',
      creviceColor: '#1e2236',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_lps_mid_04',
    coralAssetId: 'reef-seriatopora-pink-birdsnest',
    localOffsetM: [-0.032, -0.044, 0.052],
    yawRad: 0.48,
    tiltXRad: 0.58,
    tiltZRad: 0.16,
    scale: 0.82,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#d8568e',
      tipColor: '#ffd8ee',
      creviceColor: '#4e1634',
      regradeStrength: 0.30,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
  },
  {
    parentSocket: 'socket_lps_mid_06',
    coralAssetId: 'reef-pocillopora-cauliflower-bush',
    localOffsetM: [-0.045, -0.042, 0.022],
    yawRad: -0.25,
    tiltXRad: 0.58,
    tiltZRad: 0.10,
    scale: 0.62,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#26924e',
      tipColor: '#aef5a0',
      creviceColor: '#103820',
      regradeStrength: 0.32,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
  },
  {
    parentSocket: 'socket_plate_ledge_03',
    coralAssetId: 'reef-seriatopora-pink-birdsnest',
    localOffsetM: [-0.015, -0.055, 0.045],
    yawRad: -0.52,
    tiltXRad: 0.42,
    tiltZRad: 0.16,
    scale: 0.72,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#c486d8',
      tipColor: '#f8e6ff',
      creviceColor: '#422252',
      regradeStrength: 0.38,
      roughness: 1,
      fluorescenceStrength: 0.10,
    },
  },
  {
    parentSocket: 'socket_soft_mat_02',
    coralAssetId: 'reef-xenia-pulsing-plume',
    localOffsetM: [-0.045, 0.008, 0.012],
    yawRad: 0.32,
    tiltXRad: 0.58,
    tiltZRad: 0.08,
    scale: 0.68,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#b8d4ec',
      tipColor: '#f4faff',
      creviceColor: '#3a5068',
      regradeStrength: 0.42,
      roughness: 1,
      fluorescenceStrength: 0.12,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#48586a',
      tipColor: '#6c8096',
      creviceColor: '#1e2630',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_sps_crest_04',
    coralAssetId: 'reef-sinularia-finger-leather',
    localOffsetM: [-0.035, -0.055, 0.048],
    yawRad: -0.42,
    tiltXRad: 0.42,
    tiltZRad: 0.10,
    scale: 0.74,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2ea04a',
      tipColor: '#aaf28c',
      creviceColor: '#123e1c',
      regradeStrength: 0.28,
      roughness: 1,
      fluorescenceStrength: 0.09,
    },
    rigidPaletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#2a4a32',
      tipColor: '#4a7254',
      creviceColor: '#122216',
      regradeStrength: 0.20,
      roughness: 1,
      fluorescenceStrength: 0,
    },
    preserveSkeletonShape: true,
  },
  {
    parentSocket: 'socket_plate_ledge_04',
    coralAssetId: 'reef-pocillopora-cauliflower-bush',
    localOffsetM: [0.065, -0.062, 0.018],
    yawRad: -0.48,
    tiltXRad: 0.35,
    tiltZRad: -0.18,
    scale: 0.66,
    paletteOverride: {
      surfaceMode: 'baked-pbr',
      baseColor: '#42a84e',
      tipColor: '#c2f89e',
      creviceColor: '#18421e',
      regradeStrength: 0.34,
      roughness: 1,
      fluorescenceStrength: 0.08,
    },
  },
]

const LEFT_ISLAND_LOCAL_OBSTACLES_M: ReadonlyArray<{ id: string; min: [number, number, number]; max: [number, number, number] }> = [
  { id: 'rock-part-01', min: [-0.495452, -0.012, -0.271264], max: [-0.09066, 0.03775, 0.265537] },
  { id: 'rock-part-02', min: [0.090822, -0.012, -0.271264], max: [0.515826, 0.03775, 0.265537] },
  { id: 'rock-part-03', min: [-0.495452, 0.03775, -0.271264], max: [-0.070696, 0.0875, 0.265537] },
  { id: 'rock-part-04', min: [0.070938, 0.03775, -0.271264], max: [0.515826, 0.0875, 0.265537] },
  { id: 'rock-part-05', min: [-0.495452, 0.0875, -0.271264], max: [-0.046669, 0.13725, 0.265537] },
  { id: 'rock-part-06', min: [0.047677, 0.0875, -0.271264], max: [0.515826, 0.13725, 0.265537] },
  { id: 'rock-part-07', min: [-0.495452, 0.13725, -0.271264], max: [0.515826, 0.386, 0.265537] },
]

const RIGHT_ISLAND_LOCAL_OBSTACLES_M: ReadonlyArray<{ id: string; min: [number, number, number]; max: [number, number, number] }> = [
  { id: 'rock-part-01', min: [-0.467889, -0.012, -0.251368], max: [0.49856, 0.336, 0.260176] },
]

const LEFT_ISLAND_LOCAL_GRAZING_LEDGES_M: ReadonlyArray<{ id: string; pos: [number, number, number] }> = [
  { id: 'ledge-left-apron', pos: [-0.28, 0.14, 0.12] },
  { id: 'ledge-right-apron', pos: [0.28, 0.13, 0.12] },
  { id: 'ledge-bridge-crest', pos: [0.0, 0.26, 0.04] },
]

const RIGHT_ISLAND_LOCAL_GRAZING_LEDGES_M: ReadonlyArray<{ id: string; pos: [number, number, number] }> = [
  { id: 'ledge-left-mid', pos: [-0.24, 0.20, 0.06] },
  { id: 'ledge-center-mid', pos: [0.01, 0.22, 0.05] },
  { id: 'ledge-right-mid', pos: [0.24, 0.19, 0.06] },
]

/**
 * Socket-derived habitat anchors (AQ-82 AC #1/#2). The monolithic
 * `coral-canopy-crest` obstacle boxes are gone: the rigid geometry is now
 * only the measured rock parts above plus one tight calcified-base box per
 * branching-SPS crest mount (see `CORAL_BASE_*_M`), so fish can swim close
 * to — and shelter among — the permeable coral crowns without clipping
 * solid rock. Soft coral crowns, tentacles and branch envelopes are never
 * obstacles; only rock and calcified stalks are.
 *
 * Socket positions are measured, not invented: they are copied verbatim
 * from the socket-support inspection reports
 * `src/rendering/assets/corals/live-rock-island-left-socket-report.json`
 * (source SHA ac2ed1793d16e84f264ac19017935f7daa4f158ebac116cddde57a53653c34d5)
 * and `...-right-socket-report.json`
 * (source SHA ab7b756344c6a0a879d254b6ca06a20c63c4246b0a19b76394cc532c61abfbee).
 * `reef-assembly.test.ts` asserts this table still matches those reports,
 * so a rock re-export that moves a socket fails loudly instead of silently
 * misplacing an anchor. Mount `offsetM` values are applied at derivation
 * time from the mounts actually assembled (see
 * `instantiateModularReefHabitat`); the table below holds socket positions
 * only.
 *
 * Anchor placement (island-local metres, before the island transform):
 * - Front-face anchors (host anemone, foraging patches) sit proud of the
 *   rock front face (`FRONT_PROUD_Z_LOCAL_M` = 0.40 — past the yaw-grown
 *   rotated rock AABB front plus the reduced anchor-approach clearance).
 *   The AABB rock slab cannot represent the anemone crevice, so the
 *   clownfish hovers at the tentacle fringe rather than inside the slab;
 *   the true rock surface (mesh navigation, when ready) lets it closer.
 * - Grazing/perch ledge anchors hover ABOVE their ledge (ledge world y
 *   + legacy clearance + 0.03, world units), inside the coral canopy — the
 *   established geometry pinned by reef-mesh-navigation.test.ts. A point
 *   just above the rock face cannot be AABB-safe, and the front plane
 *   would put the grazer ~1.3 m world in front of the ledge.
 * - Branching-coral shelter/refuge anchors sit above the crest sockets,
 *   inside the measured staghorn crown envelope (template height 0.221 m
 *   x mount scale 1.70-1.85 = 0.38-0.41 m above the socket). Shelter rides
 *   0.05 m above refuge so the two are distinct locations; refuge is
 *   tucked 0.03 m deeper among the branches.
 * - Sand-burrow anchors sit on open sand in front of each island at the
 *   lowest swimmable plane (`SAND_BURROW_WORLD_Y_M`); no burrow mesh
 *   exists yet, so the entrance is a notional sand feature, not a hole.
 * `rockCrevice` is deliberately NOT derived here: the left island's
 * pass-through cave has no measured mouth coordinates, and socket names
 * alone never create habitat anchors (AQ-14.3 AC #3).
 */
export const SOCKET_ANCHOR_POSITIONS_M: Readonly<Record<'left' | 'right', Readonly<Record<string, readonly [number, number, number]>>>> = {
  left: {
    socket_anemone_crevice_01: [0.0359, 0.236, 0.0147],
    socket_brain_apron_01: [-0.3121, 0.118, 0.156],
    socket_brain_apron_02: [0.2777, 0.096, 0.1576],
    socket_lps_mid_01: [-0.2432, 0.216, 0.0146],
    socket_lps_mid_02: [0.2467, 0.256, 0.0094],
    socket_lps_mid_03: [-0.0952, 0.236, 0.0227],
    socket_plate_ledge_01: [-0.3457, 0.268, -0.0948],
    socket_plate_ledge_02: [0.3433, 0.204, -0.096],
    socket_soft_mat_01: [-0.1817, 0.118, 0.1687],
    socket_sps_crest_01: [-0.1516, 0.386, -0.1455],
    socket_sps_crest_02: [0.0172, 0.348, -0.1651],
    socket_sps_crest_03: [0.1666, 0.372, -0.1369],
  },
  right: {
    socket_brain_apron_03: [-0.2635, 0.114, 0.1557],
    socket_brain_apron_04: [0.2658, 0.102, 0.1545],
    socket_lps_mid_04: [-0.2159, 0.184, 0.0142],
    socket_lps_mid_05: [0.2164, 0.174, 0.0091],
    socket_lps_mid_06: [0.0075, 0.212, 0.022],
    socket_plate_ledge_03: [-0.3258, 0.226, -0.0881],
    socket_plate_ledge_04: [0.3243, 0.206, -0.0878],
    socket_soft_mat_02: [0.0015, 0.084, 0.1672],
    socket_sps_crest_04: [0.0103, 0.294, -0.1594],
    socket_sps_crest_05: [0.153, 0.318, -0.1382],
    socket_sps_crest_06: [-0.1505, 0.336, -0.1464],
  },
}

/** Rock-front proud plane (local m): past the rock AABB front face (0.266).
 * 0.40, not 0.31: the island yaw grows the rotated rock AABB's front past
 * the unrotated face (up to |x| * sin(yaw)), so a 0.31 plane still sits
 * inside the yaw-grown AABB at the outer sockets. 0.40 clears it at every
 * production placement with margin; the standoff (~0.6 m world) is the
 * price of AABB navigation — mesh navigation uses the true rock surface. */
export const FRONT_PROUD_Z_LOCAL_M = 0.4
/** Tight calcified-base box around each branching-SPS crest stalk (local m). */
export const CORAL_BASE_HALF_EXTENT_M = 0.07
export const CORAL_BASE_HEIGHT_M = 0.06
/** Sand-burrow anchor plane (world m): lowest swimmable plane, bounds min y + margin. */
export const SAND_BURROW_WORLD_Y_M = -2.13
/** Sand-burrow anchor offset in front of the rock front face (local m). */
export const SAND_BURROW_FRONT_Z_LOCAL_M = 0.45

/** Production swimming volume; must match the habitat bounds in aquarium.ts. */
export const AQUARIUM_WATER_BOUNDS: AxisAlignedBox = {
  min: { x: -4, y: -2.25, z: -4.6 },
  max: { x: 4, y: 2.8, z: 2.8 },
}

type SocketAnchorSpec = Readonly<{
  socket: string
  anchor: HabitatAnchor
  compatibleSpecies: readonly SpeciesBehaviorId[]
  /** Local lift above the mounted socket (island metres). */
  liftM: number
  /** 'front' pins local z to FRONT_PROUD_Z_LOCAL_M; 'socket' keeps socket z. */
  zMode: 'front' | 'socket'
  /** Extra local z shift applied after the z mode (refuge tucks deeper). */
  zShiftM?: number
}>

const FORAGING_SPECIES: readonly SpeciesBehaviorId[] = [
  'royal-gramma',
  'banggai-cardinalfish',
  'six-line-wrasse',
  'mandarin-dragonet',
  'lyretail-anthias',
  'copperband-butterflyfish',
]

const SOCKET_ANCHOR_SPECS: Readonly<Record<'left' | 'right', readonly SocketAnchorSpec[]>> = {
  left: [
    { socket: 'socket_anemone_crevice_01', anchor: 'hostAnemone', compatibleSpecies: ['ocellaris-clownfish'], liftM: 0.06, zMode: 'front' },
    { socket: 'socket_sps_crest_01', anchor: 'branchingCoralShelter', compatibleSpecies: ['banggai-cardinalfish', 'six-line-wrasse'], liftM: 0.17, zMode: 'socket' },
    { socket: 'socket_sps_crest_01', anchor: 'branchingCoralRefuge', compatibleSpecies: ['blue-tang', 'blue-green-chromis'], liftM: 0.12, zMode: 'socket', zShiftM: -0.03 },
    { socket: 'socket_sps_crest_02', anchor: 'branchingCoralShelter', compatibleSpecies: ['banggai-cardinalfish', 'six-line-wrasse'], liftM: 0.17, zMode: 'socket' },
    { socket: 'socket_sps_crest_02', anchor: 'branchingCoralRefuge', compatibleSpecies: ['blue-tang', 'blue-green-chromis'], liftM: 0.12, zMode: 'socket', zShiftM: -0.03 },
    { socket: 'socket_sps_crest_03', anchor: 'branchingCoralShelter', compatibleSpecies: ['banggai-cardinalfish', 'six-line-wrasse'], liftM: 0.17, zMode: 'socket' },
    { socket: 'socket_sps_crest_03', anchor: 'branchingCoralRefuge', compatibleSpecies: ['blue-tang', 'blue-green-chromis'], liftM: 0.12, zMode: 'socket', zShiftM: -0.03 },
    { socket: 'socket_plate_ledge_01', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_plate_ledge_02', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_soft_mat_01', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_brain_apron_01', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_brain_apron_02', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
  ],
  right: [
    { socket: 'socket_sps_crest_04', anchor: 'branchingCoralShelter', compatibleSpecies: ['banggai-cardinalfish', 'six-line-wrasse'], liftM: 0.17, zMode: 'socket' },
    { socket: 'socket_sps_crest_04', anchor: 'branchingCoralRefuge', compatibleSpecies: ['blue-tang', 'blue-green-chromis'], liftM: 0.12, zMode: 'socket', zShiftM: -0.03 },
    { socket: 'socket_sps_crest_05', anchor: 'branchingCoralShelter', compatibleSpecies: ['banggai-cardinalfish', 'six-line-wrasse'], liftM: 0.17, zMode: 'socket' },
    { socket: 'socket_sps_crest_05', anchor: 'branchingCoralRefuge', compatibleSpecies: ['blue-tang', 'blue-green-chromis'], liftM: 0.12, zMode: 'socket', zShiftM: -0.03 },
    { socket: 'socket_sps_crest_06', anchor: 'branchingCoralShelter', compatibleSpecies: ['banggai-cardinalfish', 'six-line-wrasse'], liftM: 0.17, zMode: 'socket' },
    { socket: 'socket_sps_crest_06', anchor: 'branchingCoralRefuge', compatibleSpecies: ['blue-tang', 'blue-green-chromis'], liftM: 0.12, zMode: 'socket', zShiftM: -0.03 },
    { socket: 'socket_plate_ledge_03', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_plate_ledge_04', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_soft_mat_02', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_brain_apron_03', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
    { socket: 'socket_brain_apron_04', anchor: 'foragingPatch', compatibleSpecies: FORAGING_SPECIES, liftM: 0.06, zMode: 'front' },
  ],
}

export function inferSocketArchetype(socketName: string): CoralArchetype | undefined {
  const match = /^socket_([a-z_]+)_\d{2}$/.exec(socketName)
  if (!match) return undefined
  return SOCKET_PREFIX_TO_ARCHETYPE[match[1]]
}

/**
 * Gently sculpts the rock foundation mesh to tuck the bottom perimeter skirt inward
 * and add organic reef-rock contour relief WITHOUT burying any socket nodes.
 */
function sculptOrganicRockContour(rockRoot: THREE.Object3D) {
  rockRoot.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    const reefPrim = node.userData?.reefPrimitive ?? node.parent?.userData?.reefPrimitive
    if (reefPrim?.role !== 'rock' && !node.name.toLowerCase().includes('live_rock')) return

    node.castShadow = true
    node.receiveShadow = true
  })
}

function bindCoralInstanceMaterials(
  instance: THREE.Object3D,
  paletteOverride: CoralPaletteOverride | undefined,
  columnPaletteOverride: CoralPaletteOverride | undefined,
  options: { paused?: boolean; reducedMotion?: boolean; actinicLevel?: number } | undefined,
  materialControllers: Array<ReturnType<typeof applyCoralRawMaskMaterial>>,
  geometryBindings: CoralMaterialBoundBinding[],
  rigidPaletteOverride?: CoralPaletteOverride,
  preserveSkeletonShape = false,
) {
  instance.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return
    child.castShadow = true
    child.receiveShadow = true
    const sourceMaterial = Array.isArray(child.material) ? child.material[0] : child.material
    const materialPrimitive = sourceMaterial?.userData?.reefPrimitive
    // GLTFLoader retains these declarations on each material, not on the
    // generated child meshes of a multi-primitive glTF mesh.
    const reefPrimitive = child.userData?.reefPrimitive ?? materialPrimitive ?? child.parent?.userData?.reefPrimitive
    if (materialPrimitive && !child.userData.reefPrimitive) child.userData.reefPrimitive = { ...materialPrimitive }
    const isSkeleton = child.name.toLowerCase().includes('skeleton') || (reefPrimitive?.id ?? '').toLowerCase().includes('skeleton')
    if (isSkeleton && !preserveSkeletonShape) {
      // Sink rigid Euphyllia stalks into the rock pocket so the lush tentacle crown sits naturally on the reef
      child.position.y -= 0.032
      child.scale.set(0.62, 0.48, 0.62)
    }
    const role: CoralPrimitiveRole = reefPrimitive?.role === 'coral-soft' || reefPrimitive?.role === 'coral-rigid'
      ? reefPrimitive.role
      : child.name.includes('crown') || child.name.includes('anemone') || child.name.includes('zoanthid') || child.name.includes('brain')
        ? 'coral-soft'
        : 'coral-rigid'

    // Keep the fleshy verrucose terracotta/crimson pedal column & creamy radially-striated oral disc
    // distinct from the translucent tentacle crown on every coral-anemone-bta instance.
    const childNameLower = child.name.toLowerCase()
    const primIdLower = (reefPrimitive?.id ?? '').toLowerCase()
    const isAnemoneColumn = childNameLower.includes('anemone_column_disc') || primIdLower === 'anemone_column_disc'
    const isAnemoneTentacles = childNameLower.includes('anemone_tentacle_crown') || primIdLower === 'anemone_tentacle_crown'
    const effectivePalette = isAnemoneColumn
      ? (columnPaletteOverride ?? PALETTE_ANEMONE_COLUMN_TERRACOTTA)
      : role === 'coral-rigid' ? (rigidPaletteOverride ?? paletteOverride) : paletteOverride
    const anemoneMode = isAnemoneColumn ? 'column' : isAnemoneTentacles ? 'tentacles' : undefined

    const clonedMaterials = (Array.isArray(child.material) ? child.material : [child.material]).map(mat => {
      const stdMat = mat instanceof THREE.MeshStandardMaterial ? mat.clone() : new THREE.MeshStandardMaterial()
      const binding = applyCoralRawMaskMaterial(stdMat, {
        role,
        paletteOverride: effectivePalette,
        anemoneMode,
        paused: options?.paused,
        reducedMotion: options?.reducedMotion,
        actinicLevel: options?.actinicLevel,
      })
      ensureCoralShaderBounds(child.geometry, role, binding.uniforms.uFlowAmplitudeM.value)
      geometryBindings.push({ geometry: child.geometry, role, binding })
      child.customDepthMaterial = binding.depthMaterial
      materialControllers.push(binding)
      return binding.material
    })
    child.material = Array.isArray(child.material) ? clonedMaterials : clonedMaterials[0]
  })
}

export type CoralVariationFamily =
  | 'branching'
  | 'plating'
  | 'fleshy-lps'
  | 'colonial-polyp'
  | 'brain'
  | 'encrusting'

export type CoralDominantHue = 'violet' | 'teal' | 'green' | 'peach'
export type CoralActinicRimTint = 'cyan' | 'magenta' | 'neon-green'

export type CoralVariationSpec = Readonly<{
  id: string
  family: CoralVariationFamily
  coralAssetId: string | 'rock-shader-direct'
  morphology: string
  dominantHue: CoralDominantHue
  isFluorescentSpecimen: boolean
  actinicRimTint: CoralActinicRimTint
  actinicRimHex: string
  palette: CoralPaletteOverride
}>

export const ACTINIC_RIM_TINT_HEX: Readonly<Record<CoralActinicRimTint, string>> = Object.freeze({
  cyan: '#38f4ff',
  magenta: '#ff48d8',
  'neon-green': '#58ff6e',
})

/**
 * Modular Coral Asset Library (AQ-95 AC #1, #2, #3):
 * - 4 branching coral variations (irregular tapering crooked growth with axial/radial corallites)
 * - 3 plating coral variations (broad thin uneven overlapping shelves attaching to plateau ledges)
 * - 3 fleshy LPS variations (rounded inflated tissue, fine tentacles, visible skeletal bases)
 * - 2 colonial polyp variations (dense low button clusters and corallimorph discs)
 * - 2 brain coral variations (meandering valley ridges with muted tones)
 * - 2 direct encrusting rock patches (mapped directly onto live-rock shader surfaces)
 */
export const MODULAR_CORAL_VARIATION_LIBRARY: readonly CoralVariationSpec[] = Object.freeze([
  // 1. Branching Corals (4 variations)
  {
    id: 'acropora-staghorn-violet',
    family: 'branching',
    coralAssetId: 'coral-acropora-staghorn',
    morphology: 'Irregular tapering crooked staghorn branches with axial and radial corallites',
    dominantHue: 'violet',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_ROYAL_VIOLET_ACROPORA,
  },
  {
    id: 'acropora-staghorn-teal',
    family: 'branching',
    coralAssetId: 'coral-acropora-staghorn',
    morphology: 'Asymmetric crooked arborescent branches with pronounced radial corallite cups',
    dominantHue: 'teal',
    isFluorescentSpecimen: true,
    actinicRimTint: 'cyan',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.cyan,
    palette: PALETTE_EUPHYLLIA_TEAL_HAMMER,
  },
  {
    id: 'acropora-table-violet',
    family: 'branching',
    coralAssetId: 'coral-acropora-table',
    morphology: 'Corymbose anastomosing crooked branchlets with upturned axial corallite tips',
    dominantHue: 'violet',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_CORAL_ROSE_ACROPORA,
  },
  {
    id: 'stylophora-crooked-green',
    family: 'branching',
    coralAssetId: 'coral-acropora-staghorn',
    morphology: 'Blunt dichotomous crooked branching fingers with dense corallite texture',
    dominantHue: 'green',
    isFluorescentSpecimen: true,
    actinicRimTint: 'neon-green',
    actinicRimHex: ACTINIC_RIM_TINT_HEX['neon-green'],
    palette: PALETTE_NEON_GREEN_STAGHORN_SPS,
  },
  // 2. Plating Corals (3 variations)
  {
    id: 'montipora-shelf-peach',
    family: 'plating',
    coralAssetId: 'coral-montipora-plate',
    morphology: 'Broad thin uneven overlapping shelf whorl with calcified growth edge',
    dominantHue: 'peach',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_TERRACOTTA_MONTIPORA_PLATE,
  },
  {
    id: 'montipora-whorl-violet',
    family: 'plating',
    coralAssetId: 'coral-montipora-plate',
    morphology: 'Tiered scrolling thin lamina plates projecting from plateau ledges',
    dominantHue: 'violet',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_GONIOPORA_MAGENTA_FLOWER,
  },
  {
    id: 'montipora-ledge-teal',
    family: 'plating',
    coralAssetId: 'coral-montipora-plate',
    morphology: 'Foliosed overlapping thin carbonate shelves with ruffled rim',
    dominantHue: 'teal',
    isFluorescentSpecimen: false,
    actinicRimTint: 'cyan',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.cyan,
    palette: PALETTE_TRIDACNA_COBALT_MANTLE,
  },
  // 3. Fleshy LPS Corals (3 variations)
  {
    id: 'euphyllia-torch-green',
    family: 'fleshy-lps',
    coralAssetId: 'coral-euphyllia-torch',
    morphology: 'Elongated inflated hydrostat tentacles with acrosphere tips over phaceloid skeletal base',
    dominantHue: 'green',
    isFluorescentSpecimen: true,
    actinicRimTint: 'neon-green',
    actinicRimHex: ACTINIC_RIM_TINT_HEX['neon-green'],
    palette: PALETTE_EUPHYLLIA_GREEN_GOLD_TORCH,
  },
  {
    id: 'euphyllia-hammer-teal',
    family: 'fleshy-lps',
    coralAssetId: 'coral-euphyllia-hammer',
    morphology: 'Fleshy anchor-shaped tentacle tips over recessed calcified corallite skeleton',
    dominantHue: 'teal',
    isFluorescentSpecimen: true,
    actinicRimTint: 'cyan',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.cyan,
    palette: PALETTE_EUPHYLLIA_TEAL_HAMMER,
  },
  {
    id: 'euphyllia-hammer-peach',
    family: 'fleshy-lps',
    coralAssetId: 'coral-euphyllia-hammer',
    morphology: 'Inflated fleshy polyp crown with warm peach-orange tips and visible skeletal stalk',
    dominantHue: 'peach',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_FIERY_ACANTHASTREA_LPS,
  },
  // 4. Colonial Polyps (2 variations)
  {
    id: 'zoanthid-cluster-teal-peach',
    family: 'colonial-polyp',
    coralAssetId: 'coral-zoanthid-mat',
    morphology: 'Dense low colonial button polyp mat with oral disc fringe',
    dominantHue: 'peach',
    isFluorescentSpecimen: true,
    actinicRimTint: 'neon-green',
    actinicRimHex: ACTINIC_RIM_TINT_HEX['neon-green'],
    palette: PALETTE_ZOANTHID_ORANGE_GREEN,
  },
  {
    id: 'actinodiscus-mushroom-violet',
    family: 'colonial-polyp',
    coralAssetId: 'coral-zoanthid-mat',
    morphology: 'Low corallimorph disc cluster hugging shaded rock contours',
    dominantHue: 'violet',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_GONIOPORA_MAGENTA_FLOWER,
  },
  // 5. Brain Corals (2 variations)
  {
    id: 'diploria-meandroid-teal',
    family: 'brain',
    coralAssetId: 'coral-brain-diploria',
    morphology: 'Hemispherical meandroid brain coral with labyrinthine valley ridges',
    dominantHue: 'teal',
    isFluorescentSpecimen: false,
    actinicRimTint: 'cyan',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.cyan,
    palette: PALETTE_EUPHYLLIA_TEAL_HAMMER,
  },
  {
    id: 'favia-mounded-peach',
    family: 'brain',
    coralAssetId: 'coral-brain-diploria',
    morphology: 'Mounded plocoid/meandroid brain colony with muted peach-terracotta ridges and teal valleys',
    dominantHue: 'peach',
    isFluorescentSpecimen: false,
    actinicRimTint: 'cyan',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.cyan,
    palette: PALETTE_FIERY_ACANTHASTREA_LPS,
  },
  // 6. Direct Encrusting Rock Patches (2 variations mapped directly onto the live-rock shader)
  {
    id: 'encrusting-montipora-teal',
    family: 'encrusting',
    coralAssetId: 'rock-shader-direct',
    morphology: 'Direct encrusting teal-emerald polyp patch shaded onto sunlit mid-elevation rock shelves',
    dominantHue: 'teal',
    isFluorescentSpecimen: false,
    actinicRimTint: 'cyan',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.cyan,
    palette: PALETTE_EUPHYLLIA_TEAL_HAMMER,
  },
  {
    id: 'encrusting-ricordea-peach',
    family: 'encrusting',
    coralAssetId: 'rock-shader-direct',
    morphology: 'Direct encrusting peach-gold corallimorph patch mapped onto live-rock crevices',
    dominantHue: 'peach',
    isFluorescentSpecimen: false,
    actinicRimTint: 'magenta',
    actinicRimHex: ACTINIC_RIM_TINT_HEX.magenta,
    palette: PALETTE_FIERY_ACANTHASTREA_LPS,
  },
])

export type EncrustingFaceSite = readonly [u: number, v: number, scale?: number, colony?: 'reef-ricordea-florida']

// Wide legacy islands use different faces after the foundation rise.
export const WIDE_ISLAND_ENCRUSTING_SITES: Readonly<Record<'left' | 'right', readonly EncrustingFaceSite[]>> = {
  left: [
    [.55, .48, .40], [.32, .52, .32], [.28, .24, .61, 'reef-ricordea-florida'], [.76, .42, .32], [.65, .25, .77, 'reef-ricordea-florida'],
  ],
  right: [
    [.34, .63, .40], [.64, .38, .61, 'reef-ricordea-florida'], [.48, .44, .32], [.76, .30, .32], [.62, .64, .77, 'reef-ricordea-florida'],
  ],
}

const ZOANTHID_SCATTER_ASSET_ID = 'coral-zoanthid-mat'

export function coralTemplateIdsForAssembly(
  mounts: readonly ModularCoralMountEntry[],
  options: { companionIsland?: 'left' | 'right'; includeScatter?: boolean; encrustingFaceSites?: readonly EncrustingFaceSite[] } = {},
): string[] {
  const ids = new Set(mounts.map(mount => mount.coralAssetId))
  if (options.companionIsland) {
    const sockets = new Set(mounts.map(mount => mount.socketName))
    const companions = options.companionIsland === 'left' ? EXTRA_COMPANION_CLUSTERS_LEFT : EXTRA_COMPANION_CLUSTERS_RIGHT
    for (const companion of companions) {
      if (sockets.has(companion.parentSocket)) ids.add(companion.coralAssetId)
    }
  }
  if (mounts.length && options.includeScatter !== false) {
    ids.add(ZOANTHID_SCATTER_ASSET_ID)
    for (const [, , , colony] of options.encrustingFaceSites ?? []) {
      if (colony) ids.add(colony)
    }
  }
  return [...ids]
}

type EncrustingOptions = {
  encrustingFaceSites?: readonly EncrustingFaceSite[]
  retainSocketScatter?: boolean
}

// Front-facing encrusting patches hug the measured surface. Probe the footprint
// as well as its center so an overhang or a hole cannot leave a floating mat.
function sampleEncrustingFaces(
  rockRoot: THREE.Object3D,
  rocks: THREE.Mesh[],
  occupied: readonly THREE.Vector3[],
  authoredSites?: readonly EncrustingFaceSite[],
): { position: THREE.Vector3; orientation: THREE.Quaternion; scale: number; colony?: EncrustingFaceSite[3] }[] {
  const bounds = new THREE.Box3()
  const fromWorld = rockRoot.matrixWorld.clone().invert()
  for (const rock of rocks) {
    if (!rock.geometry.boundingBox) rock.geometry.computeBoundingBox()
    if (rock.geometry.boundingBox) bounds.union(rock.geometry.boundingBox.clone()
      .applyMatrix4(fromWorld.clone().multiply(rock.matrixWorld)))
  }
  if (bounds.isEmpty()) return []
  const ray = new THREE.Raycaster()
  const direction = new THREE.Vector3(0, 0, -1).transformDirection(rockRoot.matrixWorld)
  const size = bounds.getSize(new THREE.Vector3())
  const patches: ReturnType<typeof sampleEncrustingFaces> = []
  function probe(x: number, y: number) {
    ray.set(new THREE.Vector3(x, y, bounds.max.z + 0.05).applyMatrix4(rockRoot.matrixWorld), direction)
    const hit = ray.intersectObjects(rocks, false)[0]
    if (!hit?.face) return undefined
    const localTransform = fromWorld.clone().multiply(hit.object.matrixWorld)
    const normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(localTransform))
    if (normal.z < 0.50 || normal.y < -0.22) return undefined
    return { point: hit.point.applyMatrix4(fromWorld), normal }
  }
  const legacySites: readonly EncrustingFaceSite[] = [
    [0.28, 0.27], [0.44, 0.23], [0.57, 0.24], [0.73, 0.30],
    [0.25, 0.38], [0.38, 0.34], [0.60, 0.37], [0.73, 0.40],
    [0.34, 0.43], [0.48, 0.40], [0.53, 0.50], [0.67, 0.52],
    [0.30, 0.54], [0.45, 0.59], [0.67, 0.62],
    [0.39, 0.65], [0.60, 0.72], [0.49, 0.74],
  ]
  for (const [u, v, authoredScale, colony] of authoredSites ?? legacySites) {
    if (patches.length === 5) break
    const x = bounds.min.x + size.x * u
    const y = bounds.min.y + size.y * v
    const center = probe(x, y)
    if (!center || occupied.some(socket => socket.distanceTo(center.point) < 0.093)
      || patches.some(patch => patch.position.distanceTo(center.point) < 0.12)) continue
    // Sample around the authored placement using the exported mat footprint.
    // The automatic scatter keeps its earlier sampling radius.
    const footprintRadius = colony === 'reef-ricordea-florida' ? .082 : .158
    const supportRadius = authoredScale === undefined ? .021 : footprintRadius * authoredScale
    const supported = [[-supportRadius, 0], [supportRadius, 0], [0, -supportRadius], [0, supportRadius]].every(([dx, dy]) => {
      const edge = probe(x + dx, y + dy)
      return edge && center.normal.dot(edge.normal) > 0.62
        && Math.abs(edge.point.sub(center.point).dot(center.normal)) < 0.014
    })
    if (!supported) continue
    patches.push({
      position: center.point.addScaledVector(center.normal, -0.004),
      orientation: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), center.normal)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), u * 11)),
      scale: authoredScale ?? (0.33 + 0.08 * v),
      colony,
    })
  }
  return patches
}

/**
 * Builds `THREE.InstancedMesh` batches (AQ-95 AC #4) to scatter colonial polyp
 * and companion coral variations across the rock foundation with randomized
 * scale and orientation in a single draw call per template primitive.
 */
function buildInstancedCoralScatters(
  rockRoot: THREE.Object3D,
  coralTemplates: ReadonlyMap<string, THREE.Object3D>,
  mounts: readonly ModularCoralMountEntry[],
  socketNodes: ReadonlyMap<string, THREE.Object3D>,
  foundationMeshes: THREE.Mesh[],
  options: ({ paused?: boolean; reducedMotion?: boolean; actinicLevel?: number } & EncrustingOptions) | undefined,
  materialControllers: Array<ReturnType<typeof applyCoralRawMaskMaterial>>,
  geometryBindings: CoralMaterialBoundBinding[],
): THREE.InstancedMesh[] {
  const instancedMeshes: THREE.InstancedMesh[] = []
  if (mounts.length === 0) return instancedMeshes

  const scatterGroups = new Map<
    string,
    Array<{
      position: THREE.Vector3
      yawRad: number
      tiltXRad: number
      tiltZRad: number
      orientation?: THREE.Quaternion
      scale: number
      palette: CoralPaletteOverride
      rimTint: CoralActinicRimTint
    }>
  >()

  const dummy = new THREE.Object3D()
  const companionMounts = options?.encrustingFaceSites && !options.retainSocketScatter ? [] : mounts
  companionMounts.forEach((mount, idx) => {
    const socketNode = socketNodes.get(mount.socketName)
    if (!socketNode) return
    const seed = (idx + 1) * 2654435761
    const hash01 = (salt: number) => (((seed ^ (salt * 1597334677)) >>> 0) % 1000) / 1000
    const scatterAssetId = coralTemplates.has(ZOANTHID_SCATTER_ASSET_ID)
      ? ZOANTHID_SCATTER_ASSET_ID
      : mount.coralAssetId
    if (!coralTemplates.has(scatterAssetId)) return

    const angle = hash01(1) * Math.PI * 2
    const radius = 0.018 + hash01(2) * 0.012
    const pos = socketNode.position.clone().add(
      new THREE.Vector3(Math.cos(angle) * radius, -0.008 + hash01(3) * 0.004, Math.sin(angle) * radius),
    )
    const rimTint: CoralActinicRimTint =
      idx % 3 === 0 ? 'cyan' : idx % 3 === 1 ? 'magenta' : 'neon-green'
    const list = scatterGroups.get(scatterAssetId) ?? []
    list.push({
      position: pos,
      yawRad: mount.yawRad + (hash01(4) - 0.5) * 2.4,
      tiltXRad: (hash01(5) - 0.5) * 0.16,
      tiltZRad: (hash01(6) - 0.5) * 0.16,
      scale: mount.scale * (0.14 + hash01(7) * 0.06),
      palette: mount.scatterPaletteOverride ?? mount.paletteOverride ?? PALETTE_ZOANTHID_ORANGE_GREEN,
      rimTint,
    })
    scatterGroups.set(scatterAssetId, list)
  })

  const matAssetId = ZOANTHID_SCATTER_ASSET_ID
  const faceGroups = new Map<string, string>()
  if ((options?.encrustingFaceSites || scatterGroups.has(matAssetId)) && foundationMeshes.length > 0) {
    const occupied = [...socketNodes.values()].map(socket => socket.position)
    for (const patch of sampleEncrustingFaces(rockRoot, foundationMeshes, occupied, options?.encrustingFaceSites)) {
      const assetId = patch.colony ?? matAssetId
      if (!coralTemplates.has(assetId)) continue
      const groupId = options?.encrustingFaceSites ? `encrusting-face_${assetId}` : assetId
      if (options?.encrustingFaceSites) faceGroups.set(groupId, assetId)
      const group = scatterGroups.get(groupId) ?? []
      group.push({
        ...patch, yawRad: 0, tiltXRad: 0, tiltZRad: 0,
        palette: group[0]?.palette ?? (patch.colony ? PALETTE_RICORDEA : PALETTE_ZOANTHID_ORANGE_GREEN),
        rimTint: group[0]?.rimTint ?? 'cyan',
      })
      scatterGroups.set(groupId, group)
    }
  }

  for (const [groupId, placements] of scatterGroups.entries()) {
    const isAuthoredFace = faceGroups.has(groupId)
    const assetId = faceGroups.get(groupId) ?? groupId
    const template = coralTemplates.get(assetId)
    if (!template || placements.length === 0) continue
    template.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return
      const reefPrimitive = child.userData?.reefPrimitive ?? child.parent?.userData?.reefPrimitive
      const role: CoralPrimitiveRole =
        reefPrimitive?.role === 'coral-soft' ||
        child.name.includes('crown') ||
        child.name.includes('anemone') ||
        child.name.includes('zoanthid') ||
        child.name.includes('brain')
          ? 'coral-soft'
          : 'coral-rigid'
      const firstPlacement = placements[0]!
      const baseMat = Array.isArray(child.material) ? child.material[0] : child.material
      const stdMat =
        baseMat instanceof THREE.MeshStandardMaterial ? baseMat.clone() : new THREE.MeshStandardMaterial()
      const binding = applyCoralRawMaskMaterial(stdMat, {
        role,
        paletteOverride: firstPlacement.palette,
        fluorescenceTint: ACTINIC_RIM_TINT_HEX[firstPlacement.rimTint],
        paused: options?.paused,
        reducedMotion: options?.reducedMotion,
        actinicLevel: options?.actinicLevel,
      })
      ensureCoralShaderBounds(child.geometry, role, binding.uniforms.uFlowAmplitudeM.value)
      geometryBindings.push({ geometry: child.geometry, role, binding })
      materialControllers.push(binding)

      const instanced = new THREE.InstancedMesh(child.geometry, binding.material, placements.length)
      instanced.name = `instanced_${groupId}_${child.name}`
      instanced.userData.reefPrimitive = { ...reefPrimitive, role }
      if (isAuthoredFace) instanced.userData.encrustingFace = true
      instanced.castShadow = true
      instanced.receiveShadow = true
      instanced.customDepthMaterial = binding.depthMaterial
      placements.forEach((p, i) => {
        dummy.position.copy(p.position)
        if (p.orientation) dummy.quaternion.copy(p.orientation)
        else dummy.rotation.set(p.tiltXRad, p.yawRad, p.tiltZRad, 'YXZ')
        dummy.scale.setScalar(p.scale)
        dummy.updateMatrix()
        instanced.setMatrixAt(i, dummy.matrix)
      })
      instanced.instanceMatrix.needsUpdate = true
      rockRoot.add(instanced)
      instancedMeshes.push(instanced)
    })
  }

  return instancedMeshes
}

/** Raise the foundation only; child sockets inherit the same transform. */
function raiseFoundation(rockRoot: THREE.Object3D, heightScale: number) {
  if (!Number.isFinite(heightScale) || heightScale <= 0) throw new Error('Invalid foundation height scale')
  if (heightScale === 1) return
  const rocks: THREE.Mesh[] = []
  rockRoot.traverse(node => {
    if (node instanceof THREE.Mesh && (node.userData?.reefPrimitive?.role === 'rock' || node.parent?.userData?.reefPrimitive?.role === 'rock' || node.name.toLowerCase().includes('live_rock'))) rocks.push(node)
  })
  if (!rocks.length || rocks.some(node => node.parent !== rockRoot)) throw new Error('Foundation rise requires direct rock mesh children')
  for (const rock of rocks) {
    rock.position.y *= heightScale
    rock.scale.y *= heightScale
  }
}

/**
 * Mounts modular coral templates onto named `socket_*` nodes of a live-rock island scene graph,
 * applies the 3D coralline/aragonite shader (`applyLiveRockMaterial`) to the rock foundation,
 * binds `applyCoralRawMaskMaterial` with large, lush mature-reef colony proportions, and
 * populates `THREE.InstancedMesh` coral scatter batches for minimal draw calls (AQ-95).
 */
export function assembleCoralsOnRockSockets(
  rockRoot: THREE.Object3D,
  coralTemplates: ReadonlyMap<string, THREE.Object3D>,
  mounts: readonly ModularCoralMountEntry[],
  options?: {
    paused?: boolean
    reducedMotion?: boolean
    actinicLevel?: number
    preserveAuthoredRock?: boolean
    rockDetailMap?: THREE.Texture
    foundationHeightScale?: number
    includeScatter?: boolean
  } & EncrustingOptions,
): {
  mountedCorals: AssembledCoralBinding[]
  instancedMeshes: THREE.InstancedMesh[]
  update(timeSeconds: number, paused?: boolean, reducedMotion?: boolean): void
} {
  raiseFoundation(rockRoot, options?.foundationHeightScale ?? 1)
  const foundationMeshes: THREE.Mesh[] = []
  const preserveAuthoredRock = options?.preserveAuthoredRock === true
  rockRoot.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    const reefPrim = node.userData?.reefPrimitive ?? node.parent?.userData?.reefPrimitive
    if (reefPrim?.role === 'rock' || node.name.toLowerCase().includes('live_rock')) {
      if ((!preserveAuthoredRock || options?.encrustingFaceSites) && (node.geometry.getAttribute('position')?.count ?? 0) > 100) {
        foundationMeshes.push(node)
      }
      if (preserveAuthoredRock) return
      const rockMats = (Array.isArray(node.material) ? node.material : [node.material]).map(mat => {
        const stdMat = mat instanceof THREE.MeshStandardMaterial ? mat.clone() : new THREE.MeshStandardMaterial()
        return applyLiveRockMaterial(stdMat, options?.rockDetailMap)
      })
      node.material = Array.isArray(node.material) ? rockMats : rockMats[0]
    }
  })

  if (!preserveAuthoredRock && foundationMeshes.length > 0) {
    sculptOrganicRockContour(rockRoot)
  }

  const socketNodes = new Map<string, THREE.Object3D>()
  rockRoot.updateMatrixWorld(true)
  const rootInverse = rockRoot.matrixWorld.clone().invert()
  rockRoot.traverse(node => {
    if (/^socket_[a-z_]+_\d{2}$/.test(node.name)) {
      // Exported sockets are children of the foundation mesh. Resolve their
      // real root-space pose after the rise, then mount undistorted colonies.
      const transform = new THREE.Matrix4().multiplyMatrices(rootInverse, node.matrixWorld)
      const anchor = new THREE.Object3D(); anchor.name = node.name
      transform.decompose(anchor.position, anchor.quaternion, anchor.scale)
      const up = new THREE.Vector3(0, 1, 0)
      const originalNormal = up.clone().applyQuaternion(anchor.quaternion)
      const normal = up.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(transform)).normalize()
      anchor.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(originalNormal, normal))
      socketNodes.set(node.name, anchor)
    }
  })

  const mountedCorals: AssembledCoralBinding[] = []
  const geometryBindings: CoralMaterialBoundBinding[] = []
  const instancedControllers: Array<ReturnType<typeof applyCoralRawMaskMaterial>> = []
  const isLeftIsland = socketNodes.has('socket_sps_crest_01')
  const companionSpecs = foundationMeshes.length > 0
    ? isLeftIsland
      ? EXTRA_COMPANION_CLUSTERS_LEFT
      : EXTRA_COMPANION_CLUSTERS_RIGHT
    : []

  for (const mount of mounts) {
    const expectedArchetype = inferSocketArchetype(mount.socketName)
    if (!expectedArchetype || expectedArchetype !== mount.archetype) {
      throw new Error(`Socket "${mount.socketName}" archetype "${expectedArchetype ?? 'unknown'}" does not match mount archetype "${mount.archetype}".`)
    }

    const socketNode = socketNodes.get(mount.socketName)
    if (!socketNode) {
      throw new Error(`Socket node "${mount.socketName}" not found on rock foundation.`)
    }

    const template = coralTemplates.get(mount.coralAssetId)
    if (!template) {
      throw new Error(`Coral template "${mount.coralAssetId}" not found for socket "${mount.socketName}".`)
    }

    const cloneRoot = new THREE.Group()
    cloneRoot.name = `mounted_${mount.socketName}_${mount.coralAssetId}`
    const instance = template.clone(true)
    cloneRoot.add(instance)
    cloneRoot.position.copy(socketNode.position)
    if (mount.offsetM) {
      cloneRoot.position.x += mount.offsetM[0]
      cloneRoot.position.y += mount.offsetM[1]
      cloneRoot.position.z += mount.offsetM[2]
    }
    cloneRoot.quaternion.copy(socketNode.quaternion)
    cloneRoot.rotateY(mount.yawRad)
    if (mount.tiltXRad) cloneRoot.rotateX(mount.tiltXRad)
    if (mount.tiltZRad) cloneRoot.rotateZ(mount.tiltZRad)
    cloneRoot.scale.setScalar(mount.scale)

    const materialControllers: Array<ReturnType<typeof applyCoralRawMaskMaterial>> = []
    bindCoralInstanceMaterials(
      instance,
      mount.paletteOverride,
      mount.columnPaletteOverride,
      options,
      materialControllers,
      geometryBindings,
      mount.rigidPaletteOverride,
      mount.preserveSkeletonShape,
    )

    // Attach lush companion reef-garden sub-colonies when mounting onto the live aquarium rock
    for (const comp of companionSpecs) {
      if (comp.parentSocket !== mount.socketName) continue
      const compTemplate = coralTemplates.get(comp.coralAssetId)
      if (!compTemplate) continue
      const compGroup = new THREE.Group()
      const compInstance = compTemplate.clone(true)
      compGroup.add(compInstance)
      compGroup.position.set(comp.localOffsetM[0], comp.localOffsetM[1], comp.localOffsetM[2])
      compGroup.rotateY(comp.yawRad)
      compGroup.rotateX(comp.tiltXRad)
      compGroup.rotateZ(comp.tiltZRad)
      compGroup.scale.setScalar(comp.scale)
      bindCoralInstanceMaterials(
        compInstance,
        comp.paletteOverride,
        comp.columnPaletteOverride,
        options,
        materialControllers,
        geometryBindings,
        comp.rigidPaletteOverride,
        comp.preserveSkeletonShape,
      )
      cloneRoot.add(compGroup)
    }

    rockRoot.add(cloneRoot)
    mountedCorals.push({
      socketName: mount.socketName,
      coralAssetId: mount.coralAssetId,
      root: cloneRoot,
      materialControllers,
    })
  }

  const instancedMeshes = options?.includeScatter === false
    ? []
    : buildInstancedCoralScatters(
      rockRoot,
      coralTemplates,
      mounts,
      socketNodes,
      foundationMeshes,
      options,
      instancedControllers,
      geometryBindings,
    )

  return {
    mountedCorals,
    instancedMeshes,
    update(timeSeconds: number, paused = false, reducedMotion = false) {
      for (const mounted of mountedCorals) {
        for (const controller of mounted.materialControllers) {
          controller.update(timeSeconds, paused, reducedMotion)
        }
      }
      for (const controller of instancedControllers) {
        controller.update(timeSeconds, paused, reducedMotion)
      }
      // Controllers expose their uniforms. If a caller raises the amplitude,
      // extend the shared local sphere before this frame's camera/shadow cull.
      for (const item of geometryBindings) {
        ensureCoralShaderBounds(item.geometry, item.role, item.binding.uniforms.uFlowAmplitudeM.value)
      }
    },
  }
}
/**
 * Instantiates rigid 3D obstacle volumes and socket-derived species-compatible
 * habitat anchors for an assembled modular live-rock + coral island at
 * uniform proportion-preserving scale (`uniformScale`).
 *
 * AQ-82: the rigid volumes are the measured rock parts plus one tight
 * calcified-base box per branching-SPS crest mount — the old monolithic
 * `coral-canopy-crest` boxes are gone, so fish can swim close to and shelter
 * among the permeable coral crowns. Anchors are derived from the measured
 * canonical socket positions (`SOCKET_ANCHOR_POSITIONS_M`) plus mount offsets
 * when `mountedOrigins` is omitted, or the copied positions of the actual
 * mounted roots when it is supplied. `mounts` defaults to the island's
 * default mounts. Rock ledges and one sand burrow per island are also emitted.
 * An anchor is emitted
 * only when its socket has a mount: an unmounted socket is a bare rock
 * feature, not a coral interaction. `rockCrevice` is not derived (no
 * measured cave-mouth coordinates; AQ-14.3 AC #3).
 */
export function instantiateModularReefHabitat(
  islandKind: 'left' | 'right',
  uniformScale: number,
  position: Vec3,
  prefix: string,
  yaw = 0,
  mounts: readonly ModularCoralMountEntry[] = islandKind === 'left' ? DEFAULT_LEFT_ISLAND_MOUNTS : DEFAULT_RIGHT_ISLAND_MOUNTS,
  waterBounds: AxisAlignedBox = AQUARIUM_WATER_BOUNDS,
  mountedOrigins?: MountedCoralOrigins,
): {
  obstacles: SolidObstacleVolume[]
  anchors: HabitatAnchorLocation[]
} {
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  // An explicit runtime map is fail-closed: every supplied mount must have a
  // finite actual mounted-root origin, with no fallback to stale reports.
  // The copied origins already include mount.offsetM, so they are not added
  // again during anchor derivation.
  const canonicalSocketOrigins: Record<string, Readonly<Vec3>> = Object.create(null)
  for (const [socketName, [x, y, z]] of Object.entries(SOCKET_ANCHOR_POSITIONS_M[islandKind])) {
    canonicalSocketOrigins[socketName] = { x, y, z }
  }
  const socketOrigins = mountedOrigins === undefined
    ? canonicalSocketOrigins
    : snapshotExplicitMountedOrigins(mountedOrigins, mounts)
  const hasMountedOrigins = mountedOrigins !== undefined
  const transform = (pt: Vec3): Vec3 => ({
    x: (pt.x * cosY + pt.z * sinY) * uniformScale + position.x,
    y: pt.y * uniformScale + position.y,
    z: (-pt.x * sinY + pt.z * cosY) * uniformScale + position.z,
  })

  const mountBySocket = new Map(mounts.map(mount => [mount.socketName, mount]))
  // The islands extend past the swimming volume at the tank edges, so an
  // anchor derived from an outer socket can land outside swimmable water.
  // Clamp every anchor into the bounds shrunk by the largest
  // anchor-approach clearance (0.08 body radius + 0.03 margin), so every
  // emitted anchor is a safe point for every species under AQ-82's reduced
  // clearance. The clamp moves an outer anchor at most ~0.2 m inward along
  // one axis; height and depth stay at the socket.
  const anchorMargin = MAX_FISH_BODY_RADIUS_M + ANCHOR_APPROACH_MARGIN_M
  const clampAnchor = (pt: Vec3): Vec3 => ({
    x: Math.min(Math.max(pt.x, waterBounds.min.x + anchorMargin), waterBounds.max.x - anchorMargin),
    y: Math.min(Math.max(pt.y, waterBounds.min.y + anchorMargin), waterBounds.max.y - anchorMargin),
    z: Math.min(Math.max(pt.z, waterBounds.min.z + anchorMargin), waterBounds.max.z - anchorMargin),
  })
  const rawObstacles = islandKind === 'left' ? LEFT_ISLAND_LOCAL_OBSTACLES_M : RIGHT_ISLAND_LOCAL_OBSTACLES_M
  const localObstacles: Array<{ id: string; min: [number, number, number]; max: [number, number, number] }> = [...rawObstacles]
  // Tight calcified-base boxes for the branching-SPS crest stalks: the only
  // rigid coral geometry. Each protrudes above the rock top (crest sockets
  // sit at/above it); plate/brain stalks sit inside the rock AABB already
  // and need no separate box. Soft anemone/Euphyllia columns are not rigid.
  for (const socket of mountBySocket.keys()) {
    if (!socket.startsWith('socket_sps_crest_')) continue
    const socketOrigin = socketOrigins[socket]
    if (!socketOrigin) {
      if (hasMountedOrigins) throw new Error(`Mounted coral origin for socket "${socket}" is missing.`)
      continue
    }
    const { x: sx, y: sy, z: sz } = socketOrigin
    localObstacles.push({
      id: `coral-base-${socket}`,
      min: [sx - CORAL_BASE_HALF_EXTENT_M, sy, sz - CORAL_BASE_HALF_EXTENT_M],
      max: [sx + CORAL_BASE_HALF_EXTENT_M, sy + CORAL_BASE_HEIGHT_M, sz + CORAL_BASE_HALF_EXTENT_M],
    })
  }
  const obstacles: SolidObstacleVolume[] = localObstacles.map(part => {
    const corners: Vec3[] = []
    for (const x of [part.min[0], part.max[0]]) {
      for (const y of [part.min[1], part.max[1]]) {
        for (const z of [part.min[2], part.max[2]]) {
          corners.push(transform({ x, y, z }))
        }
      }
    }
    return {
      id: `${prefix}-${part.id}`,
      bounds: {
        min: {
          x: Math.min(...corners.map(c => c.x)),
          y: Math.min(...corners.map(c => c.y)),
          z: Math.min(...corners.map(c => c.z)),
        },
        max: {
          x: Math.max(...corners.map(c => c.x)),
          y: Math.max(...corners.map(c => c.y)),
          z: Math.max(...corners.map(c => c.z)),
        },
      },
    }
  })

  const anchors: HabitatAnchorLocation[] = []
  for (const spec of SOCKET_ANCHOR_SPECS[islandKind]) {
    const mount = mountBySocket.get(spec.socket)
    if (!mount) continue
    const socketOrigin = socketOrigins[spec.socket]
    if (!socketOrigin) {
      if (hasMountedOrigins) throw new Error(`Mounted coral origin for socket "${spec.socket}" is missing.`)
      continue
    }
    const offset = hasMountedOrigins ? [0, 0, 0] : mount.offsetM ?? [0, 0, 0]
    const local: Vec3 = {
      x: socketOrigin.x + offset[0],
      y: socketOrigin.y + offset[1] + spec.liftM,
      z: (spec.zMode === 'front' ? FRONT_PROUD_Z_LOCAL_M : socketOrigin.z + offset[2]) + (spec.zShiftM ?? 0),
    }
    anchors.push({
      id: `${prefix}-anchor-${spec.socket}-${spec.anchor}`,
      anchor: spec.anchor,
      compatibleSpecies: [...spec.compatibleSpecies],
      position: clampAnchor(transform(local)),
    })
  }

  // Rock ledges serve two roles: grazing surfaces (tang, angelfish) and
  // perches (blenny). Both hover ABOVE the ledge, not in front of it:
  // the established grazing geometry is the ledge position raised by the
  // legacy clearance plus a small margin, in WORLD units (0.60 m above
  // the ledge — inside the coral canopy, clear of the rock alone; pinned
  // by reef-mesh-navigation.test.ts, which expects the grazing anchor
  // inside the coral envelope). A point just above the rock face cannot
  // be AABB-safe — the rock slab AABB fills it — so the front plane used
  // for socket anchors would put the grazer ~1.3 m world in front of the
  // ledge instead of above it. The grazing anchor keeps its historical
  // id (`${prefix}-${ledge.id}`); the perch shares the same hover point
  // with its own id. NOTE: these two anchors are the documented
  // exception to the "every anchor is an AABB safe point" rule — they sit
  // inside the expanded rock AABB (and inside the coral envelope) by
  // design, so AABB routing approaches them via the interaction offset
  // rather than onto them; the safe-point test below skips them.
  const rawLedges = islandKind === 'left' ? LEFT_ISLAND_LOCAL_GRAZING_LEDGES_M : RIGHT_ISLAND_LOCAL_GRAZING_LEDGES_M
  const grazeClearanceOffsetM = Math.max(MIN_FISH_CLEARANCE, fishClearanceRadius('yellow-tang')) + 0.03
  for (const ledge of rawLedges) {
    const worldPt = transform({ x: ledge.pos[0], y: ledge.pos[1], z: ledge.pos[2] })
    const hover = clampAnchor({ x: worldPt.x, y: worldPt.y + grazeClearanceOffsetM, z: worldPt.z })
    anchors.push({
      id: `${prefix}-${ledge.id}`,
      anchor: 'grazingSurface',
      compatibleSpecies: ['yellow-tang', 'flame-angelfish'],
      position: hover,
    })
    anchors.push({
      id: `${prefix}-anchor-${ledge.id}-rockPerch`,
      anchor: 'rockPerch',
      compatibleSpecies: ['tailspot-blenny'],
      position: hover,
    })
  }

  // Sand burrow entrance on open sand in front of the island, at the lowest
  // swimmable plane. Local y is derived from the world target so the anchor
  // lands on the same plane at every island scale.
  const burrowLocalY = (SAND_BURROW_WORLD_Y_M - position.y) / uniformScale
  anchors.push({
    id: `${prefix}-anchor-sand-burrow`,
    anchor: 'sandBurrowEntrance',
    compatibleSpecies: ['firefish', 'yellow-watchman-goby'],
    position: clampAnchor(transform({ x: 0, y: burrowLocalY, z: SAND_BURROW_FRONT_Z_LOCAL_M })),
  })

  return { obstacles, anchors }
}
