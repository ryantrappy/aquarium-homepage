import type { EquipmentKind } from '../../lib/equipment-inspection'
import { createWallPump } from './wall-pump'
import { createReefFlowController, evaluateReefCurrentAtPosition } from './wall-pump-flow'
import { createWaterDisturbances } from './water-disturbances'
import type { ReefFoodMode } from '../../lib/reef-foods'
import type { NetworkPumpDisplay } from '../../lib/network-pump'
import { createWallReservoir } from './wall-reservoir'
import type { DiskReservoirDisplay } from '../../lib/disk-reservoir'
import { createWallHeater, WALL_HEATER_OBSTACLE_ID, type WallHeaterDisplay } from './wall-heater'
import type { CapsuleClearanceQuery } from '../../simulation/mesh-navigation'
import type { ReefWebGPU } from './webgpu'
import { evaluateWebGPUPhotoperiod, type EvaluatedWebGPUPhotoperiod } from './webgpu-photoperiod'
import {
  DEFAULT_HABITAT_PRESET,
  normalizeHabitatPreset,
  type HabitatPreset,
} from '../../lib/habitat-preset'
import {
  RIO_NEGRO_SPECIES,
  getRioNegroSpeciesById,
  isRioNegroSpeciesId,
  mapServicesToRioNegroSpecies,
  resolveRioNegroAmbientCompanions,
  type RioNegroSpeciesId,
} from '../../lib/rio-negro-species'
import {
  RIO_NEGRO_FISH_MODEL_URLS,
  RIO_NEGRO_HARDSCAPE_URLS,
  assembleRioNegroHabitat,
  rioNegroContactFootprints,
  rioNegroFishModelScale,
  rioNegroFishRenderLength,
  type RioNegroHabitatAssembly,
  type RioNegroHardscapeTemplates,
} from './rio-negro-habitat'
import {
  RIO_NEGRO_DEPTH_HAZE_ALPHA,
  evaluateRioNegroPhotoperiod,
} from './rio-negro-optics'
import {
  clampRioNegroServicePreferredPosition,
  evaluateRioNegroCompanionPreferredPosition,
  evaluateRioNegroWorldYRange,
  stepRioNegroSwimmerStrata,
} from './rio-negro-runtime'
import {
  AUTO_PHOTOPERIOD_SAMPLE_INTERVAL_MS,
  DEFAULT_LIGHTING_MODE,
  DEFAULT_WEATHER_MODE_ENABLED,
  dampPhotoperiodWeights,
  DEFAULT_WEATHER_MODE,
  normalizeLightingMode,
  normalizeWeatherMode,
  photoperiodWeightsDistance,
  resolvePhotoperiodWeights,
  type LightingMode,
  type PhotoperiodWeights,
  type WeatherMode,
} from '../../lib/lighting-settings'
import {
  CLEAR_WEATHER_CLOUD_MODULATION,
  createWeatherCloudController,
  type WeatherCloudModulation,
} from './weather-clouds'
import { createRainShowerController } from './rain-shower'
import { setSurfaceInputs } from './surface-inputs'
import { captureCanvasBlob } from '../../lib/aquarium-snapshot'
import {
  DEFAULT_TERRITORY_ZONING_ENABLED,
  resolveCategoryTerritoryMap,
  resolveServiceTerritorySector,
} from '../../lib/territory-zoning'
import { CLEANING_STATION_CLEANER_SPECIES_ID, getSpeciesBehaviorProfile, isCleaningStationClientSpecies } from '../../lib/fish-behavior'
import { findWaterRoute, isWaterSegmentSafe } from '../../simulation/habitat-navigation'
import { findMeshRoute } from '../../simulation/mesh-navigation'
import { createRetinaAntialias } from './retina-antialias'
import type { OverviewFaces } from './reef-overview'
import { loadReefVisibility } from './reef-visibility'
import * as THREE from 'three'
import { applyLiveRockMaterial } from './coral-material'
import { mountedAnemoneCrownZones, mountedAnemoneHosts, type AnemoneCrownZone } from './anemone-host'
import {
  CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
  CLOWNFISH_DEFLECTOR_RADIUS_M,
  createAnemoneDeflectionController,
} from './anemone-deflection'
import { createCoralPolypResponseController } from './coral-polyp-response'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { MissingModelTexture, validateAquariumModel } from './model-validation'
import { disposeTree } from './dispose-tree'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { ServiceConfig } from '../../lib/services'
import type { EatenServiceRecord } from '../../lib/predation-settings'
import { createPredationController, type PredationCallbacks } from './predation'
import { createFeedingController, type FeedingCallbacks, type FeedingDropOptions } from './feeding'
import { createFeedingVisuals } from './feeding-visuals'
import {
  TRIDACNA_CLAM_CORAL_ID,
  createClamReactionController,
  resolveClamDemoMode,
  type ClamReactionSnapshot,
  type ClamWorldTarget,
} from './clam-reaction'
import {
  createCleaningStationController,
  isCleanerDemoEnabled,
  syncCleaningStationAnchors,
  type CleaningStationActor,
  type CleaningStationCallbacks,
  type CleaningStationSnapshot,
} from './cleaning-station'
import {
  PISTOL_SHRIMP_SPECIES_ID,
  createPistolBurrowMoundMesh,
  createPistolSandPuffVisual,
  createPistolShrimpSymbiosisController,
  type PistolSymbiosisSnapshot,
} from './pistol-shrimp-symbiosis'
import {
  LONGNOSE_HAWKFISH_SPECIES_ID,
  createHawkfishPerchController,
  type HawkfishPerchSnapshot,
} from './hawkfish-perch'
import {
  FEATHER_DUSTER_COLONY_URL,
  createFeatherDusterColonyController,
  type FeatherDusterColonySnapshot,
} from './feather-duster-colony'
import { getGrouperStrikeClip } from './grouper-strike-clip'
import { getFishById, isInvertebrateSpecies, SNOWFLAKE_MORAY_EEL_ID, SPOTTED_GARDEN_EEL_ID } from '../../lib/fish'
import {
  applyGardenEelProceduralOverlay,
  createGardenEelBurrowCollar,
  createGardenEelState,
  evaluateGardenEelPose,
  isBurrowClearOfFootprints,
  isGardenEelSpecies,
  resolveGardenEelBurrowSites,
  resolveGardenEelColonyCompanions,
  stepGardenEelColony,
  triggerGardenEelStartle,
  type GardenEelBurrowSite,
  type GardenEelRuntimeState,
} from './garden-eel-colony'
import {
  DEFAULT_LEFT_ISLAND_MOUNTS,
  WIDE_ISLAND_ENCRUSTING_SITES,
  DEFAULT_RIGHT_ISLAND_MOUNTS,
  LIVE_ROCK_ISLAND_URLS,
  MODULAR_CORAL_ASSET_URLS,
  assembleCoralsOnRockSockets,
  coralTemplateIdsForAssembly,
  instantiateModularReefHabitat,
  snapshotMountedCoralOrigins,
} from './reef-assembly'
import {
  DEFAULT_AQUARIUM_OPTICS_CONFIG,
  DEPTH_HAZE_END_Z,
  DEPTH_HAZE_START_Z,
  KEY_LIGHT_POSITION,
  LIGHT_SHAFT_BAND_CENTERS,
  LIGHT_SHAFT_BAND_WIDTH_M,
  LIGHT_SHAFT_REACH_FADE_M,
  LIGHT_SHAFT_SLANT_PER_M,
  LIGHT_SHAFT_SWAY_AMPLITUDE_M,
  SUN_DIRECTION,
  WATER_SURFACE_Y,
  createRestrainedCausticLightController,
  createParticleSprite,
  bubbleEmitterForRockFootprint,
  evaluateBubblePosition,
  evaluateDepthTintedColor,
  evaluateFixtureIntensities,
  evaluateFluorescenceActinicFactor,
  evaluateSuspendedParticlePosition,
  lightShaftBandReach,
} from './underwater-optics'
import { SURFACE_WAVE_GLSL } from './surface-waves'
import { RaymarchedShaftPass, SHAFT_BEAM_GLSL } from './light-shafts'
import { createAragoniteSandBed, evaluateAragoniteSandTilt, evaluateAragoniteSandWorldY, getRockFootprintsForViewport, INVERTEBRATE_MAX_SAND_Z, type RockFootprint } from './aragonite-sand'
import { reefPlacementsForViewport } from './reef-layout'
import { hasReadyRightIslandCollider, resolveAvailableSnowflakeMorayResidence, resolveNsaMorayResidence, resolveReefFreshMorayResidence, SNOWFLAKE_MORAY_CAVE_COLLISION_RADIUS_M, SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M, type MorayResidence } from './moray-residence'
import { CENTER_ARCH_URL, CENTER_ARCH_MOUNTS, centerArchPerchHints, createCenterArch, disposeCenterArchMaterials } from './reef-arch'
import { NSA_ENCRUSTING_FACE_SITES, NSA_KIT_URL, NSA_REVIEW_CORAL_LAYOUTS, NSA_SUBSTRATE_CONTACTS, RUBBLE_TALUS_URL, createNsaReviewReef, createRubbleTalusGroundingAprons, disposeRubbleTalusMaterials } from './reef-nsa'
import { createNsaHabitatAnchors } from './reef-nsa-habitat'
import {
  REEF_FRESH_CORAL_URLS,
  REEF_FRESH_ISLAND_ID,
  REEF_FRESH_LIVEROCK_URL,
  REEF_FRESH_RUBBLE_URL,
  assembleReefFreshScene,
  createReefFreshHabitatAnchors,
  reefFreshAssetUrls,
  reefFreshContactFootprints,
  reefFreshLayoutForViewport,
  reefFreshLocalToWorld,
  resolveReefFreshQuality,
  type ReefFreshAssemblyResult,
  type ReefFreshQuality,
} from './reef-fresh'
import {
  createRioNegroSandSiftController,
  type RioNegroSandSiftActor,
  type RioNegroSpeciesPostureOverride,
} from './rio-negro-behaviors'
import { createGlassEnclosure, glassEnclosureLayout } from './glass-enclosure'
import { createWaterSurface } from './water-surface'
import { WaterRadianceProbeManager } from './water-radiance-probe'
import { HUD_OBSTACLE_ID_PREFIX, HUD_OBSTACLE_MARGIN_PX, collectHudObstacleRects, estimateCaptionRect, resolveLabelDeconflicts, type LabelRect } from './fish-label-layout'
import {
  MOBILE_ROTATE_MEDIA_QUERY,
  clientDeltaToStageDelta,
  clientPointToStage,
  isElementInRotatedStage,
  isNarrowPortraitStage,
} from '../../lib/viewport-orientation'
import { ENVIRONMENT_MAP_INTENSITY, applyEnvironmentMapIntensity, createAquariumEnvironmentMap } from './environment-map'
import { anchorApproachClearanceM, meshQueryForSpecies, movementSafety, createSwimmingFish, seedForId, startleFish, stepSwimmingSchool, triggerGlassTapStartle, type SwimmingFish, type WaterHabitat } from './motion'
import { createPointerPresenceTracker } from './pointer-reactions'
import { measureRockPerches, createReefMeshNavigation, createRockFallbackObstacles, createMountedCoralFallbackObstacles, createSurfaceCoralObstacles, MESH_NAVIGATION_COLLISION_RADIUS_M, type ReefMeshIslandInput } from './reef-mesh-navigation'
import { applyFishTurningRigOverlay, bindFishTurningRig, stepFishTurnKinematics, evaluateSpriteTurnScaleX, type FishTurningRig } from './fish-turning'
import { SPRITE_PLANE_WIDTH, fishBodyRadiusM, fishClearanceRadius, fishModelScale, fishRenderLength, fishSpriteScale } from './fish-scale'
import { canRunFishSceneLoop, evaluateTieredVerticalDepthRange, findSafeFishHeading, findSafeFishSpawn, fishSceneStatus, fishSpawnPreference, fishSpawnSlotsForServices, initialSwimYaw, isSafeFishPosition, resolveHostAnemoneSpawnPreference } from './fish-spawn'
import { EMPTY_FISH_EXTENSIONS, type FishExtensionConfig } from '../../simulation/fish-extensions'
import { consumeFrameSteps, createFrameClock, SIMULATION_STEP_SECONDS, suspendFrameClock } from './clock'
import { canTapClam, handleArtworkTextureFailure, nearestVisibleIntersection, readArtworkAlpha, type SpriteMasks } from './alpha-picking'
import { applyFishLinkVisibility, isLabelSampleExposed } from './fish-link-focus'
import { projectFishBodyBounds, projectFishLinkBounds } from './fish-link-projection'
import { fishModelUrl, webglFallbackModels } from './fish-models'
import { bindSharedFishGait } from './fish-gait'
import { computeFishClipPlaybackRate, createFishClipPlayer, type FishClipPlayer } from './fish-animation'
import { bindFishFlexToModel, updateFishFlex, type FishFlexBinding } from './fish-flex-material'
import { bindWebGPUSpeciesDisplay, type WebGPUSpeciesDisplay } from './webgpu-species-display'
import { reefFreshGrouperShadeAnchors, sampleGrouperLedgeShade } from './fish-species-display'
import { reconcileFishInhabitants, refreshFishLink } from './fish-inhabitants'
import { SCHOOL_TOTAL_COUNT, isSchoolSpecies, resolveSchoolPopulation, schoolmateSpawnOffset } from './school-population'
import { applyCaustics, createCaustics } from './caustics'
import { AdaptiveQualityController, LAZY_MAX_CONCURRENT_LOADS, QUALITY_TIERS, consumeLodAnimationDelta, createLodAnimationDeltaState, orderLazyLoadQueue, phase0SpeciesIds, projectedFishLengthPx, selectFishLod, shaftModeForTier, type FishLod, type QualityTier } from './runtime-quality'
import { FRAME_RATE_PUSH_INTERVAL_MS, FrameRateSampler, type FrameRateSample } from './frame-rate'
import {
  DEFAULT_CAMERA_DISTANCE_M,
  DEFAULT_CAMERA_TARGET,
  DEFAULT_CAMERA_ZOOM_STATE,
  MAX_CAMERA_DISTANCE_M,
  OVERVIEW_CAMERA_FOV_DEGREES,
  clampCameraZoomState,
  dampCameraZoomState,
  followFishCameraState,
  isOverviewZoomState,
  overviewHalfWidthAtDepth,
  panCameraZoomState,
  stepZoomDistance,
  zoomStateForFishPosition,
  zoomStateForFocalArea,
  zoomToCursor,
  type CameraZoomState,
  type FocalAreaId,
} from './camera-zoom'
import {
  resolveFishBehaviorActivity,
  type CameraFollowChangeEvent,
  type CameraFollowChangeReason,
  type FishBehaviorActivity,
  type FishInspectionInfo,
} from './fish-inspection'
export type {
  CameraFollowChangeEvent,
  CameraFollowChangeReason,
  FishBehaviorActivity,
  FishInspectionInfo,
} from './fish-inspection'
import {
  LOOKDEV_PRESETS,
  lookDevCameraState,
  resolveLookDevConfig,
  summarizeLookDevAssetBytes,
  summarizeLookDevTiming,
  type LookDevBridge,
  type LookDevCaptureSnapshot,
  type LookDevPreset,
} from './lookdev'

export interface AquariumController {
  setLightingMode?(mode: LightingMode): void
  setWeatherMode?(mode: WeatherMode): void
  setWeatherModeEnabled?(enabled: boolean): void
  getWeatherCloudSnapshot?(): WeatherCloudModulation
  setTerritoryZoningEnabled?(enabled: boolean): void
  setHabitatPreset?(preset: HabitatPreset): void
  getHabitatPreset?(): HabitatPreset
}

export type SceneStatus = 'loading' | 'ready' | 'failed'
export interface AquariumController {
  setNetworkPump?(display?: NetworkPumpDisplay): void
  setDiskReservoir?(display?: DiskReservoirDisplay): void
  setWallHeater?(display?: WallHeaterDisplay): void
  getEquipmentBounds?(kind: EquipmentKind): LabelRect | undefined
  onEquipmentTap?(listener?: (kind: EquipmentKind) => void): void
  setInspectedEquipment?(kind?: EquipmentKind): void
  update(services: ServiceConfig[], paused: boolean, configurationReady?: boolean): void
  activate(id: string): void
  serviceAt(x: number, y: number): string | undefined
  canActivate(id: string, x?: number, y?: number): boolean
  dispose(): void
  zoomIn(): boolean
  zoomOut(): boolean
  zoomToFocalArea(id: FocalAreaId): boolean
  resetZoom(): boolean
  isZoomed(): boolean
  getCameraZoom(): CameraZoomState
  focusServiceFish?(id: string, options?: { follow?: boolean }): boolean
  followServiceFish?(id: string): boolean
  stopFollowingFish?(): void
  getFocusedServiceId?(): string | undefined
  getFollowingServiceId?(): string | undefined
  getFishInspectionInfo?(id: string): FishInspectionInfo | undefined
  setCameraFollowListener?(listener: ((event: CameraFollowChangeEvent) => void) | undefined): void
  setPredation?(enabled: boolean, onEatenChange?: (records: readonly EatenServiceRecord[]) => void): void
  restockEatenFish?(): void
  feedFish?(options?: { clientX?: number; clientY?: number; mode?: ReefFoodMode }): boolean
  getActiveFoodCount?(): number
  getCleaningStationSnapshot?(): CleaningStationSnapshot
  triggerCleaningVisit?(clientServiceId?: string): boolean
  setPointerReactionsEnabled?(enabled: boolean): void
  setPointerPresence?(point: { clientX: number; clientY: number } | null): void
  tapGlass?(options: { clientX: number; clientY: number }): boolean
  captureSnapshot?(): Promise<Blob | null>
}
declare global {
  interface Window {
    __AQUARIUM_LOOKDEV__?: LookDevBridge
    __AQUARIUM_CLEANING__?: {
      readonly demoEnabled: boolean
      getSnapshot(): CleaningStationSnapshot
      triggerVisit(clientServiceId?: string): boolean
      focusStation(): boolean
    }
    __AQUARIUM_GARDEN_EELS__?: {
      getSnapshot(): Array<{
        id: string
        schoolmate: boolean
        burrow: GardenEelBurrowSite
        emergence: number
        alarmSeconds: number
        strikeIntensity: number
      }>
      startleAt(x: number, y: number, z: number, radiusM?: number): number
    }
    __AQUARIUM_PISTOL_SHRIMP__?: {
      getSnapshot(): PistolSymbiosisSnapshot
      focusBurrow(): boolean
    }
    __AQUARIUM_HAWKFISH__?: {
      getSnapshot(): HawkfishPerchSnapshot
      triggerHop(hawkId?: string): boolean
      focusHawkfish(): boolean
    }
    __AQUARIUM_FEATHER_DUSTERS__?: {
      getSnapshot(): FeatherDusterColonySnapshot
      triggerFlinch(clusterId?: string): boolean
      focusCluster(index?: number): boolean
    }
    __AQUARIUM_HABITAT__?: {
      getPreset(): HabitatPreset
      setPreset(preset: HabitatPreset): void
      getSnapshot(): {
        preset: HabitatPreset
        rioNegroActive: boolean
        leafInstances: number
        fishCount: number
        companionCount: number
        species: string[]
        memory?: { geometries?: number; textures?: number }
      }
    }
    __AQUARIUM_PERF__?: {
      backend: 'webgpu' | 'webgl'
      reefQuality: string
      qualityTier: string
      shaftMode: string
      pixelRatio: number
      samples: number
      drawingBuffer: [number, number]
      depthBuffer: [number, number]
      shaftBuffer: [number, number]
      bloomBuffer: [number, number]
      frames: number
      meanFrameIntervalMs: number
      p50FrameIntervalMs: number
      p95FrameIntervalMs: number
      meanSimMs: number
      meanPhysicsMs: number
      meanLabelsMs: number
      meanDepthPrepassMs: number
      meanMainRenderMs: number
      meanScenePassMs: number
      meanPostPassMs: number
      meanShaftPassMs: number
      meanTotalRenderMs: number
      shadowUpdateRate: number
      drawCalls: number
      triangles: number
      reset(): void
    }
  }
}
export interface AquariumController {
  tapClamAt?(clientX: number, clientY: number): boolean
  triggerClamFlinch?(): boolean
  getClamReactionState?(): ClamReactionSnapshot | undefined
}

type ReefLayout = 'reef-fresh' | 'nsa' | 'legacy-wide' | 'legacy-narrow'

type Inhabitant = { service: ServiceConfig; presentationSpeciesId?: RioNegroSpeciesId; root: THREE.Group; motion: SwimmingFish; clipPlayer?: FishClipPlayer; turningRig?: FishTurningRig; flex?: FishFlexBinding; display?: WebGPUSpeciesDisplay; anchor?: HTMLAnchorElement; captionEl?: HTMLElement | null; captionWidth?: number; captionHeight?: number; visible: boolean; fallback: boolean; releasedFocus: boolean; artwork?: THREE.Mesh; artworkUnavailable?: boolean; schoolmate: boolean; lod: FishLod; lodModel?: THREE.Object3D; headBone?: THREE.Bone; cleaningPitchOffset?: number; gardenEel?: GardenEelRuntimeState; burrowCollar?: THREE.Mesh }

/**
 * Composes local and world matrices for a static scene subtree once and disables
 * redundant per-frame `matrixAutoUpdate` recomputation (`AQ-182`). Call again
 * whenever layout or resize mutates transforms in that subtree.
 */
export function freezeStaticMatrixSubtree(root: THREE.Object3D): void {
  root.traverse(object => {
    object.matrixAutoUpdate = true
  })
  root.updateMatrixWorld(true)
  root.traverse(object => {
    object.matrixAutoUpdate = false
  })
}

function hasAuthoredSnowflakeMorayModel(model?: GLTF): boolean {
  return Boolean(model && model.animations.length === 1 && model.animations[0]?.name === 'crevice_idle'
    && model.scene.getObjectByName('head') instanceof THREE.Bone)
}

export function createAquarium(canvas: HTMLCanvasElement, overlay: HTMLElement, initialServices: ServiceConfig[], initialPaused: boolean, status: (status: SceneStatus) => void, focusFallback: () => HTMLElement | null = () => null, fishExtensions: FishExtensionConfig = EMPTY_FISH_EXTENSIONS, onFrameRate?: (sample: FrameRateSample | null) => void, initialConfigurationReady = true, gpu?: ReefWebGPU, initialReefQuality?: ReefFreshQuality): AquariumController {
  const lookDevConfig = import.meta.env.DEV ? resolveLookDevConfig(window.location.search, true) : undefined
  const reefOverride = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('reef') : null
  const reefQuality = initialReefQuality ?? resolveReefFreshQuality(typeof window !== 'undefined' ? window.location.search : undefined)
  const cleanerDemoEnabled = isCleanerDemoEnabled(typeof window !== 'undefined' ? window.location.search : undefined)
  const elevatedReefQuality = reefQuality !== 'standard'
  // ?reefQuality=max keeps full 2x Retina DPR; ?reefQuality=medium/high uses 1.5x (44% fewer main-pass
  // fragments while preserving crisp Retina detail and 4K/zero-decimation assets, AQ-118).
  const elevatedPixelRatioCap = reefQuality === 'max' ? 2 : QUALITY_TIERS.high.pixelRatioCap
  function reefLayoutForWidth(w: number, h: number): ReefLayout {
    if (reefOverride === 'nsa') return 'nsa'
    if (reefOverride === 'legacy') return isNarrowPortraitStage(w, h) ? 'legacy-narrow' : 'legacy-wide'
    return 'reef-fresh'
  }
  const pixelRatio = lookDevConfig ? 1 : Math.min(devicePixelRatio, elevatedReefQuality ? elevatedPixelRatioCap : 1.5)
  // Max already renders four pixels per CSS pixel on Retina displays.
  // Resolve edges on the finished image instead of multisampling the whole tank.
  const useRetinaAA = reefQuality === 'max' && pixelRatio >= 2
  const gl = gpu ? undefined : new THREE.WebGLRenderer({ canvas, antialias: !useRetinaAA, alpha: false, powerPreference: 'high-performance' })
  const renderer = gpu?.renderer ?? gl!
  const retinaAA = gl && useRetinaAA ? createRetinaAntialias() : undefined
  renderer.setPixelRatio(pixelRatio)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const lighting = gpu?.fixture
  const envIntensity = lighting?.environment ?? ENVIRONMENT_MAP_INTENSITY
  renderer.toneMappingExposure = lighting?.exposure ?? 1.06
  renderer.shadowMap.enabled = true
  // Explicit VSM shadow cadence (AQ-118): the rock and coral mounts are static,
  // and fish cast soft VSM-blurred penumbras. Driving needsUpdate explicitly avoids redundant
  // 2048x2048 shadow + blur passes every frame while refreshing immediately on reef/layout/pause changes.
  if (gl) {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }
  // AQ-70.4 AC #3: Variance Shadow Maps for soft reef-fixture penumbras.
  // A reef LED fixture is a wide multi-emitter source, not a single sun:
  // VSM blurs the shadow map (radius + blurSamples) so sand/rock shadows
  // get soft penumbras instead of sharp outdoor-sun silhouettes. This also
  // removes the PCFSoftShadowMap deprecation warning three r187 emits.
  // Trade-off, judged acceptable: VSM can light-bleed where a bright lit
  // surface sits directly behind a thin occluder; the scene's occluders are
  // chunky live rock and the bias below keeps the bleed restrained.
  // The 2048 map (was 1024) keeps the blur from turning into mush.
  renderer.shadowMap.type = THREE.VSMShadowMap

  // Underwater optics are the single source of truth for the water column
  // (AQ-39 AC #2): background, fog, light intensities, and ripple amplitude
  // all come from DEFAULT_AQUARIUM_OPTICS_CONFIG instead of a second set of
  // literals. The fog/background colour is the config background tinted by
  // Beer-Lambert transmittance at the rear-wall path depth (3.5 m, the
  // aquarium-scale bound in evaluateDepthTransmittance), so distant water
  // loses red first while foreground fish at depth ~0 stay un-veiled.
  // '#183654' tinted at 3.5 m is '#082d50'. This is a static setup-time
  // colour, so pause / prefers-reduced-motion need no handling here; the
  // animated optics (caustics, ripples, particles) already freeze below.
  const optics = lighting?.optics ?? DEFAULT_AQUARIUM_OPTICS_CONFIG
  const waterColumnColor = evaluateDepthTintedColor(optics.backgroundHex, 3.5)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(lighting?.background ?? '#041c38')
  scene.fog = new THREE.Fog('#052548', optics.fogNear, optics.fogFar)
  const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1, .1, 60)
  camera.position.set(DEFAULT_CAMERA_TARGET.x, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_TARGET.z + DEFAULT_CAMERA_DISTANCE_M)
  camera.lookAt(DEFAULT_CAMERA_TARGET.x, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_TARGET.z)

  // Camera zoom into focal areas (AQ-62 AC #1/#2): the camera stays front-on
  // and dollies toward a focal target inside the water volume. `current` is
  // what is rendered; `desired` is what the user asked for. render() damps
  // current toward desired each frame, so zooming is a smooth interpolated
  // transition — unless prefers-reduced-motion is set, in which case the
  // camera snaps instantly (AQ-62 AC #5). Labels and raycast picking read
  // the live camera every frame (projectFishLinkBounds / nearest), so they
  // stay accurate at every zoom state by construction (AQ-62 AC #4).
  let cameraZoomCurrent: CameraZoomState = { ...DEFAULT_CAMERA_ZOOM_STATE }
  let cameraZoomDesired: CameraZoomState = { ...DEFAULT_CAMERA_ZOOM_STATE }
  let focusedServiceId: string | undefined
  let followingServiceId: string | undefined
  let cameraFollowListener: ((event: CameraFollowChangeEvent) => void) | undefined
  function emitCameraFollowChange(reason: CameraFollowChangeReason) {
    if (disposed) return
    cameraFollowListener?.({
      followingServiceId,
      focusedServiceId,
      zoomed: !isOverviewZoomState(cameraZoomDesired),
      reason,
    })
  }
  function applyCameraZoom() {
    camera.position.set(cameraZoomCurrent.targetX, cameraZoomCurrent.targetY, cameraZoomCurrent.targetZ + cameraZoomCurrent.distance)
    camera.lookAt(cameraZoomCurrent.targetX, cameraZoomCurrent.targetY, cameraZoomCurrent.targetZ)
    camera.updateProjectionMatrix()
  }
  function setCameraZoomDesired(next: CameraZoomState) {
    pump?.inspect(false)
    reservoir?.inspect(false)
    heater?.inspect(false)
    cameraZoomDesired = clampCameraZoomState(next)
    // Apply once immediately so zoom responds while paused (no animation
    // loop): render() snaps when the loop is stopped, and damps when it runs.
    render(0, true)
    return !isOverviewZoomState(cameraZoomDesired)
  }

  // Runtime-generated PMREM environment map (AQ-71): procedural IBL from the
  // tank's own palette, generated once here. scene.background stays the
  // Beer-Lambert-tinted water colour from AQ-39.
  const environmentMap = gpu ? gpu.environment() : createAquariumEnvironmentMap(gl!)
  if (environmentMap) scene.environment = environmentMap.texture

  // Overhead multi-tier reef LED lighting rig:
  // 1) Restrained turquoise sky hemisphere + deep shadow-indigo ground fill so cast shadows stay rich & dramatic
  const hemiLight = new THREE.HemisphereLight('#38aef0', '#0d1e3b', lighting?.hemisphere ?? 0.34)
  scene.add(hemiLight)
  // 2) Dominant overhead 16,000K reef daylight key light aimed straight down onto the reef canopy & arch
  //    Carries ~89% of fixture power with a tightened 2048px VSM map so overhangs, plates, and the central arch cast unmistakable shade.
  const fixture = evaluateFixtureIntensities(optics.fixtureWhiteBalance, optics.fixtureTotalIntensity)
  const keyLight = new THREE.DirectionalLight(lighting?.keyColor ?? '#e8f6ff', fixture.keyLightIntensity)
  keyLight.position.set(KEY_LIGHT_POSITION.x, KEY_LIGHT_POSITION.y, KEY_LIGHT_POSITION.z)
  keyLight.target.position.set(0.0, -2.0, -1.55)
  scene.add(keyLight.target)
  keyLight.castShadow = true
  if (gpu) {
    keyLight.shadow.autoUpdate = false
    // Match the exact ~9.1 cm physical penumbra width of the 2048/r15 WebGL VSM map
    // at 1024x1024 / r7.5 / 8 blur samples (6x lower VSM blur bandwidth on WebGPU while
    // preserving AQ-153's live shadow refresh cadence and keeping WebGL untouched, AQ-182).
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.radius = 7.5
    keyLight.shadow.blurSamples = 8
  } else {
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.radius = 15
    keyLight.shadow.blurSamples = 12
  }
  keyLight.shadow.camera.near = 4.5
  keyLight.shadow.camera.far = 14.0
  keyLight.shadow.camera.left = -6.2
  keyLight.shadow.camera.right = 6.2
  keyLight.shadow.camera.top = 4.2
  keyLight.shadow.camera.bottom = -4.2
  keyLight.shadow.bias = -0.0004
  keyLight.shadow.normalBias = 0.006
  scene.add(keyLight)
  // 3) Restrained royal-blue actinic shadow fill (cools cast shade indigo without washing it out) + gentle back-rim
  const fillLight = new THREE.DirectionalLight('#1a58e8', fixture.fillLightIntensity)
  fillLight.position.set(-2.4, 6.8, -0.4)
  scene.add(fillLight)
  const rimLight = new THREE.DirectionalLight('#24a8ee', lighting?.rim ?? 0.28)
  rimLight.position.set(0.2, 5.2, -4.6)
  scene.add(rimLight)

  const causticLightController = createRestrainedCausticLightController(keyLight, fillLight, {
    keyLightIntensity: fixture.keyLightIntensity,
    fillLightIntensity: fixture.fillLightIntensity,
  })

  // Programmable WebGPU LED photoperiod state (AQ-171) & optional passing-cloud Weather Mode (AQ-200).
  // Strictly WebGPU-only so the WebGL compatibility fallback remains visually and functionally untouched.
  let lightingMode: LightingMode = DEFAULT_LIGHTING_MODE
  let habitatPreset: HabitatPreset = DEFAULT_HABITAT_PRESET
  let habitatSwitchGeneration = 0
  let rioNegroHardscapeTemplates: RioNegroHardscapeTemplates | undefined
  let rioNegroAssembly: RioNegroHabitatAssembly | undefined
  const isRioNegroMode = () => Boolean(gpu) && habitatPreset === 'rio-negro'
  const effectiveVisualSpeciesId = (item: Pick<Inhabitant, 'service' | 'presentationSpeciesId'>): string =>
    item.presentationSpeciesId ?? item.service.fishId
  const effectiveBehaviorSpeciesId = (item: Pick<Inhabitant, 'service' | 'presentationSpeciesId'>): string =>
    (item.presentationSpeciesId ? getRioNegroSpeciesById(item.presentationSpeciesId)?.behaviorProxySpeciesId : undefined) ?? item.service.fishId
  const effectiveRenderLength = (item: Pick<Inhabitant, 'service' | 'presentationSpeciesId'>): number =>
    item.presentationSpeciesId ? rioNegroFishRenderLength(item.presentationSpeciesId) : fishRenderLength(item.service.fishId)
  let weatherMode: WeatherMode = DEFAULT_WEATHER_MODE
  let weatherModeEnabled: boolean = DEFAULT_WEATHER_MODE_ENABLED
  let territoryZoningEnabled: boolean = DEFAULT_TERRITORY_ZONING_ENABLED
  const weatherClouds = createWeatherCloudController()
  const rainShower = createRainShowerController()
  let equipmentPhotoperiod: PhotoperiodWeights | undefined
  let photoperiodCurrent: PhotoperiodWeights = resolvePhotoperiodWeights(DEFAULT_LIGHTING_MODE)
  let photoperiodTarget: PhotoperiodWeights = { ...photoperiodCurrent }
  let photoperiodApplied: EvaluatedWebGPUPhotoperiod | undefined
  let lastAutoPhotoperiodSampleMs = 0
  let lastProbeCapturedWeights: PhotoperiodWeights = { ...photoperiodCurrent }
  let lastProbeCaptureMs = 0
  let lastKeyOffsetX = 0
  let lastKeyOffsetY = 0
  let lastKeyOffsetZ = 0

  function applyWebGPUPhotoperiodToScene(
    weights: PhotoperiodWeights,
    weather: WeatherCloudModulation = CLEAR_WEATHER_CLOUD_MODULATION,
  ): EvaluatedWebGPUPhotoperiod | undefined {
    if (!gpu) return undefined
    const hasCloud = weather.cloudCover > 0 || weather.spatialDepth > 0
    const activeHabitat: HabitatPreset = isRioNegroMode() ? 'rio-negro' : 'reef'
    const applied = typeof gpu.setPhotoperiodWeights === 'function'
      ? (hasCloud
          ? gpu.setPhotoperiodWeights(weights, weather, activeHabitat)
          : gpu.setPhotoperiodWeights(weights, undefined, activeHabitat))
      : (activeHabitat === 'rio-negro'
          ? (hasCloud ? evaluateRioNegroPhotoperiod(weights, weather) : evaluateRioNegroPhotoperiod(weights))
          : (hasCloud ? evaluateWebGPUPhotoperiod(weights, weather) : evaluateWebGPUPhotoperiod(weights)))
    photoperiodApplied = applied
    if (!equipmentPhotoperiod || photoperiodWeightsDistance(weights, equipmentPhotoperiod) > 0.0001) {
      equipmentPhotoperiod = weights
      heater?.setPhotoperiod(weights)
      reservoir?.setPhotoperiod(weights)
      pump?.setPhotoperiod(weights)
    }
    renderer.toneMappingExposure = applied.exposure
    if (scene.background instanceof THREE.Color) {
      scene.background.setRGB(applied.backgroundLinear[0], applied.backgroundLinear[1], applied.backgroundLinear[2])
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.setRGB(applied.fogLinear[0], applied.fogLinear[1], applied.fogLinear[2])
    }
    hemiLight.color.setRGB(applied.hemiSkyLinear[0], applied.hemiSkyLinear[1], applied.hemiSkyLinear[2])
    hemiLight.groundColor.setRGB(applied.hemiGroundLinear[0], applied.hemiGroundLinear[1], applied.hemiGroundLinear[2])
    hemiLight.intensity = applied.hemiIntensity
    keyLight.color.setRGB(applied.keyColorLinear[0], applied.keyColorLinear[1], applied.keyColorLinear[2])
    fillLight.color.setRGB(applied.fillColorLinear[0], applied.fillColorLinear[1], applied.fillColorLinear[2])
    rimLight.color.setRGB(applied.rimColorLinear[0], applied.rimColorLinear[1], applied.rimColorLinear[2])
    rimLight.intensity = applied.rimIntensity
    const [ox, oy, oz] = applied.keyPositionOffset
    if (
      Math.abs(ox - lastKeyOffsetX) > 0.02
      || Math.abs(oy - lastKeyOffsetY) > 0.02
      || Math.abs(oz - lastKeyOffsetZ) > 0.02
    ) {
      lastKeyOffsetX = ox
      lastKeyOffsetY = oy
      lastKeyOffsetZ = oz
      shadowRefreshRequired = true
    }
    return applied
  }

  // Real caustic texture (AQ-14.2 AC #2, AQ-70.6 AC #1): one shared
  // procedural cellular texture and time uniform for the sand, live-rock,
  // coral, and fish shaders (see caustics.ts). The WebGPU rear pane
  // reads a filtered reflection without the direct-light patch.
  const caustics = createCaustics(elevatedReefQuality ? 512 : undefined)
  const waterDisturbances = gpu ? createWaterDisturbances() : undefined
  if (waterDisturbances) {
    gpu?.bakeReefCaustics?.(caustics.texture)
    caustics.uniforms.uReefWaveTime = waterDisturbances.uniforms.time
    caustics.uniforms.uReefShimmerTime = waterDisturbances.uniforms.shimmerTime
  }

  // Photoreal aragonite sand bed (AQ-73 / AQ-70.12): the generated PBR
  // trio (grain-scale normal/roughness, non-repeating macro variation),
  // rock-base contact AO, talus mounding, and rear-rising aquascaping slope
  // live in aragonite-sand.ts. This replaces the old inline 256x256 LCG-noise
  // texture with its hard-coded indigo AO blobs, which made the islands read
  // as floating. AQ-70.6: the sand's own caustic ridge network was removed;
  // the shared cellular caustic chunk is applied here instead, so the sand
  // shows the same caustic system as the rock, coral, and fish.
  let contactFootprints: readonly RockFootprint[] | undefined
  const sandBed = createAragoniteSandBed(elevatedReefQuality ? { textureSize: 1024 } : undefined)
  applyEnvironmentMapIntensity(sandBed.group, envIntensity.sand, environmentMap?.texture)
  const sand = sandBed.sandMesh
  // The floor sees the broad, high-contrast focus of the fixture. Keep
  // both wave layers but spread the main cells farther across the bed.
  applyCaustics(sand.material as THREE.MeshStandardMaterial, caustics, {
    threshold: optics.causticSandThreshold,
    scaleA: 0.235,
    scaleB: 0.49,
    maxAdd: lighting?.sand.maxAdd ?? 2.35,
    darkening: lighting?.sand.darkening ?? 0.72,
  })
  if (waterDisturbances) setSurfaceInputs(sand.material, { waterDisturbances: waterDisturbances.uniforms })
  scene.add(sandBed.group)

  // Layered Reef-Tank Backdrop (AQ-14.6 & AQ-39): eliminates the flat paint-bucket wall & sharp horizon line
  // NOTE (AQ-96): the backdrop's old independent sine sunbeams (0.45 Hz /
  // 0.32 Hz) are DELETED — they were a third shaft system disagreeing
  // with the shaft plane and the caustic scroll. The backdrop now carries
  // only the gradient + patina + sand seam; all beams come from the one
  // shared wave field (shaft plane / raymarched pass). There is no
  // uRearTime any more: the backdrop is static, as it should be.
  const rearMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.98, metalness: 0.0 })
  rearMaterial.envMapIntensity = envIntensity.backdrop
  rearMaterial.envMap = environmentMap?.texture ?? null
  rearMaterial.onBeforeCompile = shader => {
    shader.vertexShader = `varying vec3 vRearWorldPos;\n` + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\nvec4 rearWp = modelMatrix * vec4(transformed, 1.0);\nvRearWorldPos = rearWp.xyz;`,
    )
    shader.fragmentShader = `varying vec3 vRearWorldPos;\n` + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float hNorm = clamp((vRearWorldPos.y + 2.8) / ${(WATER_SURFACE_Y + 2.8).toFixed(2)}, 0.0, 1.0);
// Luminous sunlit reef water gradient: deep cobalt at sand base -> vibrant cerulean mid-water -> bright turquoise under surface LEDs
vec3 cBottom = vec3(0.004, 0.024, 0.072);
vec3 cMid = vec3(0.012, 0.088, 0.215);
vec3 cTop = vec3(0.010, 0.103, 0.238);
vec3 waterCol = mix(cBottom, cMid, smoothstep(0.0, 0.54, hNorm));
waterCol = mix(waterCol, cTop, smoothstep(0.46, 1.0, hNorm));

// Subtle aqua water-scatter window behind the central reef arch so the arch opening glows cleanly
vec2 archOffset = (vRearWorldPos.xy - vec2(0.15, -1.55)) / vec2(2.3, 1.35);
float archWindow = exp(-dot(archOffset, archOffset));
waterCol += vec3(0.014, 0.123, 0.224) * archWindow;
// Broad fixture falloff behind the fish, independent of the animated shafts.
float fixtureX = (vRearWorldPos.x + 0.42) / 3.8;
float skylight = exp(-fixtureX * fixtureX) * smoothstep(0.14, 0.98, hNorm);
waterCol += vec3(0.008, 0.108, 0.138) * skylight;

// Natural lateral depth falloff toward the tank flanks so the central reef pops cleanly
float sideFalloff = smoothstep(2.4, 9.6, abs(vRearWorldPos.x));
waterCol *= mix(1.0, 0.42, sideFalloff);

// Subtle rear-glass coralline & reef biofilm patina
float patinaNoise = 0.5 + 0.28 * sin(vRearWorldPos.x * 1.7 + cos(vRearWorldPos.y * 2.3)) + 0.22 * cos(vRearWorldPos.x * 4.1 - vRearWorldPos.y * 3.7);
float patinaMask = smoothstep(0.45, 0.84, patinaNoise) * (1.0 - smoothstep(0.50, 0.88, hNorm)) * 0.12;
vec3 cCorallineGlass = vec3(0.014, 0.018, 0.052);
waterCol = mix(waterCol, cCorallineGlass, patinaMask);

// Deep shadowed rear-sand horizon transition (no bright beige band)
waterCol = mix(vec3(0.006, 0.052, 0.123), waterCol, smoothstep(0.0, 0.24, hNorm));

diffuseColor.rgb = waterCol;
`,
    )
  }
  setSurfaceInputs(rearMaterial, {
    layer: 'rear', waterDisturbances: waterDisturbances?.uniforms,
    rearReflection: gpu ? caustics.uniforms : undefined,
  })
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(16, WATER_SURFACE_Y + 2.8), rearMaterial)
  rear.position.set(0, (WATER_SURFACE_Y - 2.8) / 2, -5.5)
  scene.add(rear)

  // Restrained aquarium-scale depth haze (AQ-86 AC #1): one translucent
  // plane midway between the fish volume and the rear wall, deepening the
  // rear water column without fogging the foreground. No open-ocean fog
  // (AQ-39 §1.1), blue veil, blur, or dark vignette (AQ-14.6 AC #3,
  // AQ-14.2 AC #4) — the plane is static, its alpha peaks at 0.22 at the
  // sand, and it sits behind the fish volume (z < -1.5) by construction.
  const hazeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uHazeAlpha: { value: optics.depthHazeMaxAlpha } },
    vertexShader: 'varying vec2 vHazeUv; void main() { vHazeUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uHazeAlpha;
      varying vec2 vHazeUv;
      void main() {
        float vertical = 1.0 - vHazeUv.y;
        float edgeFade = smoothstep(0.0, 0.10, vHazeUv.x) * (1.0 - smoothstep(0.90, 1.0, vHazeUv.x));
        vec3 hazeColor = mix(vec3(0.012, 0.048, 0.12), vec3(0.004, 0.016, 0.052), vertical);
        float alpha = uHazeAlpha * (0.45 + 0.55 * vertical) * edgeFade;
        gl_FragColor = vec4(hazeColor, alpha);
      }`,
  })
  setSurfaceInputs(hazeMaterial, { layer: 'haze' })
  const hazePlane = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), hazeMaterial)
  // The plane spans y -4.1..5.9: its top edge sits above the visible frame
  // at both viewports (the overview frame tops out near y 4.8 at this depth;
  // zoomed views see less), so no hard haze edge can cross the water. The
  // old 5.4 m plane topped out at y 2.62 — about 23% down the 1440x900 frame
  // — and its top edge read as a dark horizontal band across the whole tank.
  // The bottom edge is hidden behind the sand bed.
  hazePlane.position.set(0, 0.9, (DEPTH_HAZE_START_Z + DEPTH_HAZE_END_Z) / 2)
  hazePlane.renderOrder = 1
  hazePlane.raycast = () => {}
  scene.add(hazePlane)

  // Soft volumetric light shafts (AQ-86 AC #2, upgraded AQ-96/AQ-98):
  // one additive plane just behind the fish volume carrying the three
  // slanted bands from underwater-optics.ts (mirrored by
  // evaluateLightShaftIntensity, so the CPU reference and the shader can
  // never disagree). The upgrade: band sway is driven by the shared
  // surface wave field sampled at each band root (no independent clock),
  // each band fades out past its own hashed depth reach (the centre band
  // over the open arch reaches deepest), a value-noise breakup keeps the
  // beams from reading as solid columns, and a view-angle fade dims them
  // when the camera looks up the beam axis. Bands weaken with depth and
  // freeze with the caustic and ripple channels. This plane is the
  // Balanced/Low tier fallback; on High the raymarched pass replaces it.
  const shaftUniforms = {
    uShaftTime: { value: 0 },
    uShaftAlpha: { value: optics.lightShaftMaxAlpha },
    uSunDir: { value: new THREE.Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z) },
  }
  const shaftMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    // Fragment RGB already contains alpha; add that radiance once.
    premultipliedAlpha: true,
    uniforms: shaftUniforms,
    vertexShader: 'varying vec3 vShaftWorldPos; varying vec2 vShaftUv; void main() { vShaftUv = uv; vec4 shaftWp = modelMatrix * vec4(position, 1.0); vShaftWorldPos = shaftWp.xyz; gl_Position = projectionMatrix * viewMatrix * shaftWp; }',
    fragmentShader: `
      uniform float uShaftTime;
      uniform float uShaftAlpha;
      uniform vec3 uSunDir;
      varying vec3 vShaftWorldPos;
      varying vec2 vShaftUv;
      ${SURFACE_WAVE_GLSL}
      ${SHAFT_BEAM_GLSL}
      void main() {
        float depthFromTop = clamp((2.85 - vShaftWorldPos.y) / 5.6, 0.0, 1.0);
        float depthEnvelope = pow(1.0 - 0.78 * depthFromTop, 1.35);
        float edgeFade = smoothstep(0.0, 0.06, vShaftUv.x) * (1.0 - smoothstep(0.94, 1.0, vShaftUv.x));
        float shaft = 0.0;
${LIGHT_SHAFT_BAND_CENTERS.map((center) => {
  const reach = lightShaftBandReach(center)
  return `        float sway${center === LIGHT_SHAFT_BAND_CENTERS[0] ? 0 : center === LIGHT_SHAFT_BAND_CENTERS[1] ? 1 : 2} = ${LIGHT_SHAFT_SWAY_AMPLITUDE_M.toFixed(2)} * surfaceWaveHeight(vec2(${center.toFixed(2)}, -1.8), uShaftTime);
        float reachFade${center === LIGHT_SHAFT_BAND_CENTERS[0] ? 0 : center === LIGHT_SHAFT_BAND_CENTERS[1] ? 1 : 2} = clamp(1.0 - (depthFromTop - ${reach.toFixed(4)}) / ${LIGHT_SHAFT_REACH_FADE_M.toFixed(2)}, 0.0, 1.0);
        shaft += exp(-pow((vShaftWorldPos.x - (${center.toFixed(2)} + (2.85 - vShaftWorldPos.y) * 0.30 + sway${center === LIGHT_SHAFT_BAND_CENTERS[0] ? 0 : center === LIGHT_SHAFT_BAND_CENTERS[1] ? 1 : 2})) / ${LIGHT_SHAFT_BAND_WIDTH_M.toFixed(2)}, 2.0)) * reachFade${center === LIGHT_SHAFT_BAND_CENTERS[0] ? 0 : center === LIGHT_SHAFT_BAND_CENTERS[1] ? 1 : 2};`
}).join('\n')}
        // Secondary fine diagonal god-ray curtains for balanced/low tiers
        float diagX = vShaftWorldPos.x - (2.85 - vShaftWorldPos.y) * 0.30;
        shaft += 0.55 * exp(-pow((diagX + 0.65) / 0.55, 2.0));
        shaft += 0.55 * exp(-pow((diagX - 1.95) / 0.52, 2.0));
        // Internal fine curtain rays: vertical ray striations beneath surface ripples
        float fineCurtain = 0.45 + 0.55 * shaftValueNoise(vec2(diagX * 3.1 + uShaftTime * 0.05, vShaftWorldPos.y * 0.24));
        float breakup = (0.62 + 0.38 * shaftValueNoise(vec2(diagX * 0.9 + vShaftWorldPos.y * 0.28, uShaftTime * 0.05))) * fineCurtain;
        // View-angle fade: beams read from the side, not when looking up
        // the beam axis (zoomed-in / looking up), where they would band.
        vec3 shaftViewDir = normalize(vShaftWorldPos - cameraPosition);
        float axisFade = 1.0 - smoothstep(0.75, 0.95, abs(dot(shaftViewDir, uSunDir)));
        float alpha = min(shaft, 1.15) * depthEnvelope * edgeFade * breakup * axisFade * uShaftAlpha;
        gl_FragColor = vec4(vec3(0.22, 0.79, 1.08) * alpha * 1.35, alpha);
      }`,
  })
  setSurfaceInputs(shaftMaterial, { layer: 'shafts' })
  const shaftPlane = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), shaftMaterial)
  // Same full-frame height as the haze plane (see above): the old 5.4 m
  // plane ended at the same ~23% screen height and its top edge could read
  // as a faint bright line across the tank.
  shaftPlane.position.set(0, 0.9, DEPTH_HAZE_START_Z - 0.3)
  shaftPlane.renderOrder = 2
  shaftPlane.raycast = () => {}
  scene.add(shaftPlane)

  // The surface is a bounded water-air interface: continuous shared-wave
  // facets, softened Snell-window/TIR shading, rear fade, and front meniscus.
  const waterSurfaceController = createWaterSurface(glassEnclosureLayout(false, optics.surfaceY))
  const waterSurface = waterSurfaceController.mesh
  setSurfaceInputs(waterSurface.material, { layer: 'water', waterDisturbances: waterDisturbances?.uniforms })
  scene.add(waterSurface)

  // Depth-graded suspended particulate (AQ-43 as amended 2026-11-08):
  // 48 motes total — 16 faint foreground motes in the fish volume
  // (z -1.5..+2.8) and 32 background motes behind it (z -4.6..-1.5),
  // so the density reads as a depth cue without clouding the fish.
  const foregroundParticleCount = DEFAULT_AQUARIUM_OPTICS_CONFIG.foregroundSuspendedParticles
  const backgroundParticleCount = DEFAULT_AQUARIUM_OPTICS_CONFIG.backgroundSuspendedParticles
  const foregroundParticlePositions = new Float32Array(foregroundParticleCount * 3)
  const foregroundParticleGeometry = new THREE.BufferGeometry()
  const foregroundParticlePositionAttr = new THREE.BufferAttribute(foregroundParticlePositions, 3)
  foregroundParticleGeometry.setAttribute('position', foregroundParticlePositionAttr)
  const foregroundParticleMaterial = new THREE.PointsMaterial({
    color: '#d8f0ff',
    size: 0.02,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    // AQ-43: soft round disc sprite — without a map every mote rendered
    // as a hard square ("tiny white squares up close", PR #37 check).
    map: createParticleSprite('mote'),
    alphaTest: 0.01,
  })
  const foregroundParticles = gpu?.particles(foregroundParticleGeometry, foregroundParticleMaterial) ?? new THREE.Points(foregroundParticleGeometry, foregroundParticleMaterial)
  foregroundParticles.raycast = () => {}
  scene.add(foregroundParticles)
  const backgroundParticlePositions = new Float32Array(backgroundParticleCount * 3)
  const backgroundParticleGeometry = new THREE.BufferGeometry()
  const backgroundParticlePositionAttr = new THREE.BufferAttribute(backgroundParticlePositions, 3)
  backgroundParticleGeometry.setAttribute('position', backgroundParticlePositionAttr)
  const backgroundParticleMaterial = new THREE.PointsMaterial({
    color: '#d8f0ff',
    size: 0.03,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    // AQ-43: same soft round disc sprite as the foreground motes.
    map: createParticleSprite('mote'),
    alphaTest: 0.01,
  })
  const backgroundParticles = gpu?.particles(backgroundParticleGeometry, backgroundParticleMaterial) ?? new THREE.Points(backgroundParticleGeometry, backgroundParticleMaterial)
  backgroundParticles.raycast = () => {}
  scene.add(backgroundParticles)

  // Sparse bubble streams (AQ-43 as amended 2026-11-08): one pre-allocated
  // Points system, 16 slots per stream, 32 total. Emitters are derived
  // from the live-rock island placements in rebuildHabitat() (one per
  // island; narrow viewports have only the left island, so only one
  // stream — the draw range below hides the unused slots). Normal
  // blending, not additive, so bubbles never become the bright specular
  // dots AQ-43 originally warned about.
  const bubblesPerStream = DEFAULT_AQUARIUM_OPTICS_CONFIG.maxBubbles / 2
  const bubblePositions = new Float32Array(DEFAULT_AQUARIUM_OPTICS_CONFIG.maxBubbles * 3)
  const bubbleGeometry = new THREE.BufferGeometry()
  const bubblePositionAttr = new THREE.BufferAttribute(bubblePositions, 3)
  bubbleGeometry.setAttribute('position', bubblePositionAttr)
  const bubbleMaterial = new THREE.PointsMaterial({
    color: '#eaf7ff',
    // AQ-43: the 0.06 m / 0.6 opacity bump from the PR #32 round only made
    // bigger pale squares — without a map every bubble rendered as a hard
    // square, indistinguishable from the motes. The ring sprite below
    // reads as a rising bubble outline instead, while staying inside the
    // amended restraint (≤16 per stream, normal blending, no additive
    // specular dots). Counts are unchanged.
    size: 0.06,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    map: createParticleSprite('bubble'),
    alphaTest: 0.01,
  })
  const bubbles = gpu?.particles(bubbleGeometry, bubbleMaterial) ?? new THREE.Points(bubbleGeometry, bubbleMaterial)
  bubbles.raycast = () => {}
  bubbleGeometry.setDrawRange(0, 0)
  bubbles.visible = false
  scene.add(bubbles)
  let bubbleEmitters: Readonly<{ x: number; y: number; z: number }>[] = []
  let particleBuffersDirty = true

  const abort = new AbortController(), loader = new GLTFLoader(), modelBases = new Map<string, GLTF>(), coralTemplates = new Map<string, THREE.Object3D>(), reefs: THREE.Object3D[] = []
  let dracoLoader: DRACOLoader | undefined
  if (typeof loader.setDRACOLoader === 'function') {
    dracoLoader = new DRACOLoader()
    const base = typeof import.meta.env?.BASE_URL === 'string' ? import.meta.env.BASE_URL : '/'
    dracoLoader.setDecoderPath(`${base.endsWith('/') ? base : `${base}/`}draco/`)
    loader.setDRACOLoader(dracoLoader)
  }
  let rockDetailMap: THREE.Texture | undefined
  let rockIslandLeftBase: GLTF | undefined, rockIslandRightBase: GLTF | undefined
  let centerArchBase: GLTF | undefined
  let nsaKitBase: GLTF | undefined
  let reefOverview: OverviewFaces | undefined
  let reefVisibility: THREE.Data3DTexture | undefined
  let reefFreshLiverockBase: GLTF | undefined
  let reefFreshRubbleBase: GLTF | undefined
  let reefFreshAssembly: ReefFreshAssemblyResult | undefined
  let activeReefLayout: ReefLayout | undefined
  let pendingReefLayout: ReefLayout | undefined
  let failedReefLayout: ReefLayout | undefined
  const reefLayoutLoads = new Map<ReefLayout, Promise<void>>()
  const readyReefLayouts = new Set<ReefLayout>()
  const sceneAssetLoads = new Map<string, Promise<GLTF>>()
  const authoredReefPlacements: THREE.Object3D[] = []
  let rubbleTalusBase: GLTF | undefined
  let rubbleTalusPlacement: THREE.Object3D | undefined
  let reefControllers: Array<{ update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean): void }> = []
  let coralElapsedSec = 0
  const reducedMotionQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
  let lastReducedMotion = Boolean(reducedMotionQuery?.matches)
  const reefFlow = gpu ? createReefFlowController() : undefined
  const pumpOutletWorld = new THREE.Vector3()
  let disposed = false, failed = false, loaded = false, paused = initialPaused, services = initialServices, fish: Inhabitant[] = []
  const predation = createPredationController()
  const feeding = createFeedingController()
  const cleaningStation = createCleaningStationController({ fastCadence: cleanerDemoEnabled })
  const pistolSymbiosis = createPistolShrimpSymbiosisController()
  const pistolSandPuffs = createPistolSandPuffVisual()
  const pistolMounds = new Map<string, THREE.Group>()
  const rioNegroBehaviors = createRioNegroSandSiftController()
  let rioNegroPostures: ReadonlyMap<string, RioNegroSpeciesPostureOverride> = new Map()
  const rioNegroActorsScratch: RioNegroSandSiftActor[] = []
  let rioNegroElapsedSeconds = 0
  const hawkfishPerch = createHawkfishPerchController()
  const featherDusters = gpu ? createFeatherDusterColonyController() : undefined
  let featherDusterTemplate: THREE.Object3D | undefined
  const feedingVisuals = createFeedingVisuals()
  const feedDropPlane = new THREE.Plane()
  const feedDropHit = new THREE.Vector3()
  const pointerGlassPlane = new THREE.Plane()
  const pointerGlassHit = new THREE.Vector3()
  const pointerPresence = createPointerPresenceTracker()
  let lastPointerWorldPoint: { x: number; y: number; z: number } | null = null
  let pointerReactionsEnabled = true
  scene.add(feedingVisuals.group)
  scene.add(pistolSandPuffs.mesh)
  if (featherDusters) scene.add(featherDusters.group)
  const cleaningCallbacks: CleaningStationCallbacks = {
    canSwim(actorId, end) {
      const actor = [...fish, ...schoolmates].find(item => item.service.id === actorId)
      if (!actor) return false
      const clearance = habitat.meshNavigation !== undefined ? undefined : anchorApproachClearanceM(actor.motion)
      return movementSafety(actor.motion, habitat, end, clearance) === 'clear'
    },
    isPointClear(pos, radiusM) {
      if (habitat.meshNavigation?.queryCapsule) {
        return habitat.meshNavigation.queryCapsule(
          pos,
          pos,
          radiusM,
          { ...habitat.meshNavigation.movementBudget },
        ).status === 'clear'
      }
      try {
        return isWaterSegmentSafe({
          start: pos,
          target: pos,
          waterBounds: habitat.bounds,
          obstacles: habitat.obstacles,
          fishClearanceRadius: radiusM,
          maxAbsXAtDepth: habitat.maxAbsXAtDepth,
        })
      } catch {
        return false
      }
    },
    isSegmentClear(start, end, radiusM) {
      if (habitat.meshNavigation?.queryCapsule) {
        return habitat.meshNavigation.queryCapsule(
          start,
          end,
          radiusM,
          { ...habitat.meshNavigation.movementBudget },
        ).status === 'clear'
      }
      try {
        return isWaterSegmentSafe({
          start,
          target: end,
          waterBounds: habitat.bounds,
          obstacles: habitat.obstacles,
          fishClearanceRadius: radiusM,
          maxAbsXAtDepth: habitat.maxAbsXAtDepth,
        })
      } catch {
        return false
      }
    },
    findRoute(actorId, target) {
      const actor = [...fish, ...schoolmates].find(item => item.service.id === actorId)
      if (!actor) return undefined
      const mesh = habitat.meshNavigation
      if (mesh?.queryCapsule) {
        const query = meshQueryForSpecies(mesh, actor.service.fishId) ?? mesh.queryCapsule
        const r = actor.motion.collisionRadiusM ?? MESH_NAVIGATION_COLLISION_RADIUS_M
        const result = findMeshRoute({
          start: actor.motion.position,
          target,
          waterBounds: habitat.bounds,
          fishClearanceRadius: r,
          spacingM: mesh.spacingM,
          queryCapsule: query,
          budget: { ...mesh.budget },
          maxAbsXAtDepth: habitat.maxAbsXAtDepth,
          lateralClearanceRadius: r,
        })
        if (result.status === 'route') return result.path
        // Fallback: check a verified clear front-water two-hop corridor when A* exhausts
        // its node budget across the wide reef span.
        const start = actor.motion.position
        const direct = query(start, target, r, { ...mesh.movementBudget })
        if (direct.status === 'clear') return [{ ...start }, { ...target }]
        const frontZ = Math.min(habitat.bounds.max.z - 0.18, Math.max(start.z, target.z, 1.45))
        const mid: THREE.Vector3Like = {
          x: (start.x + target.x) * 0.5,
          y: Math.min(habitat.bounds.max.y - 0.25, Math.max(start.y, target.y + 0.45)),
          z: frontZ,
        }
        const hop1 = query(start, mid, r, { ...mesh.movementBudget })
        const hop2 = hop1.status === 'clear' ? query(mid, target, r, { ...mesh.movementBudget }) : undefined
        if (hop2?.status === 'clear') return [{ ...start }, mid, { ...target }]
        return undefined
      }
      try {
        return findWaterRoute({
          start: actor.motion.position,
          target,
          waterBounds: habitat.bounds,
          obstacles: habitat.obstacles,
          fishClearanceRadius: anchorApproachClearanceM(actor.motion),
          maxAbsXAtDepth: habitat.maxAbsXAtDepth,
        })
      } catch {
        return undefined
      }
    },
    sandHeightAt(x, z) {
      return evaluateAragoniteSandWorldY(x, z, isNarrowPortraitStage(width, height), contactFootprints)
    },
    maxAbsXAtDepth(z) {
      return habitat.maxAbsXAtDepth ? habitat.maxAbsXAtDepth(z) : Math.max(Math.abs(habitat.bounds.min.x), Math.abs(habitat.bounds.max.x))
    },
  }
  function buildCleaningActors(
    swimmers: readonly Inhabitant[],
    focusStoppedFlags: readonly boolean[],
    tankWidthM: number,
  ): CleaningStationActor[] {
    return swimmers.map((item, index) => {
      const controlledByPredation = predation.isHunting(item.service.id) || predation.isPreyBeingCaptured(item.service.id)
      const controlledByFeeding = feeding.getActiveFoodCount() > 0 || feeding.isFishFeeding(item.service.id)
      return {
        id: item.service.id,
        speciesId: item.service.fishId,
        position: item.motion.position,
        yaw: item.motion.yaw,
        pitch: item.motion.pitch,
        bank: item.motion.bank,
        speed: item.motion.speed,
        yawVelocityRadPerSec: item.motion.yawVelocityRadPerSec ?? 0,
        pitchVelocityRadPerSec: item.motion.pitchVelocityRadPerSec ?? 0,
        cruiseSpeed: item.motion.behavior.variation.cruiseSpeedTankWidthsPerSecond * tankWidthM,
        turnDegreesPerSecond: item.motion.behavior.variation.turnDegreesPerSecond,
        stopped: Boolean(focusStoppedFlags[index]) || controlledByPredation || controlledByFeeding,
        startled: item.motion.startleSeconds > 0,
        schoolmate: item.schoolmate,
      }
    })
  }
  function refreshCleaningStationAnchors() {
    const swimmers = [...fish, ...schoolmates].filter(item => !predation.isEaten(item.service.id))
    const tankWidthM = Math.max(1, habitat.bounds.max.x - habitat.bounds.min.x)
    const actors = buildCleaningActors(swimmers, swimmers.map(() => false), tankWidthM)
    const stepResult = cleaningStation.step(0, actors, habitat.bounds, cleaningCallbacks)
    syncCleaningStationAnchors(habitat.anchors, stepResult.stations)
  }
  const feedingCallbacks: FeedingCallbacks = {
    canSwim(id, end) {
      const actor = [...fish, ...schoolmates].find(item => item.service.id === id)
      return !!actor && movementSafety(actor.motion, habitat, end) === 'clear'
    },
    isFoodClear(pos) {
      if (habitat.meshNavigation?.queryCapsule) {
        return habitat.meshNavigation.queryCapsule(
          pos,
          pos,
          0.035,
          { ...habitat.meshNavigation.movementBudget },
        ).status === 'clear'
      }
      return !habitat.obstacles.some(obs =>
        pos.x >= obs.bounds.min.x - 0.03 && pos.x <= obs.bounds.max.x + 0.03
        && pos.y >= obs.bounds.min.y - 0.03 && pos.y <= obs.bounds.max.y + 0.03
        && pos.z >= obs.bounds.min.z - 0.03 && pos.z <= obs.bounds.max.z + 0.03
      )
    },
    canFoodMove(start, end, radius) {
      if (habitat.meshNavigation?.queryCapsule) {
        return habitat.meshNavigation.queryCapsule(start, end, radius, { ...habitat.meshNavigation.movementBudget }).status === 'clear'
      }
      // The fallback route helper caps candidate volumes. Only volumes
      // overlapping the swept particle bounds can affect this short move.
      const obstacles = habitat.obstacles.filter(({ bounds }) =>
        bounds.min.x <= Math.max(start.x, end.x) + radius && bounds.max.x >= Math.min(start.x, end.x) - radius
        && bounds.min.y <= Math.max(start.y, end.y) + radius && bounds.max.y >= Math.min(start.y, end.y) - radius
        && bounds.min.z <= Math.max(start.z, end.z) + radius && bounds.max.z >= Math.min(start.z, end.z) - radius,
      )
      try {
        return isWaterSegmentSafe({
          start, target: end,
          waterBounds: { min: { ...habitat.bounds.min, y: -2.8 }, max: { ...habitat.bounds.max, y: optics.surfaceY } },
          obstacles, fishClearanceRadius: radius,
        })
      } catch {
        return false
      }
    },
    sandHeightAt(x, z) {
      return evaluateAragoniteSandWorldY(x, z, width < 600, contactFootprints)
    },
    maxAbsXAtDepth(z) {
      return habitat.maxAbsXAtDepth ? habitat.maxAbsXAtDepth(z) : Math.max(Math.abs(habitat.bounds.min.x), Math.abs(habitat.bounds.max.x))
    },
    onPelletEntry: waterDisturbances?.addPelletEntry,
    ...(gpu && reefFlow ? {
      waterCurrentAt(pos, kind) {
        const flow = reefFlow.getSnapshot()
        const outlet = pump?.group.visible ? pump.getOutletWorldPosition(pumpOutletWorld) : undefined
        return evaluateReefCurrentAtPosition(pos, kind === 'flake' || kind === 'plankton' ? 'flake' : 'pellet', flow, outlet)
      },
    } : {}),
  }
  let predationEatenListener: ((records: readonly EatenServiceRecord[]) => void) | undefined
  const predationCallbacks: PredationCallbacks = {
    canSwim(id, end) {
      const actor = fish.find(item => item.service.id === id)
      return !!actor && movementSafety(actor.motion, habitat, end) === 'clear'
    },
    onStartStrike(predatorServiceId) {
      const predator = fish.find(item => item.service.id === predatorServiceId)
      if (!predator?.clipPlayer) return
      try {
        predator.clipPlayer.playOneShot(getGrouperStrikeClip(), { fadeInSeconds: .125, fadeOutSeconds: .34 })
      } catch (error) {
        console.warn('Could not play grouper strike clip', error)
      }
    },
    onStopStrike(predatorServiceId) {
      const predator = fish.find(item => item.service.id === predatorServiceId)
      predator?.clipPlayer?.stopOneShot()
    },
    onPreyEaten(record) {
      const prey = fish.find(item => item.service.id === record.serviceId)
      if (prey) {
        prey.root.visible = false
        prey.visible = false
        prey.root.scale.set(1, 1, 1)
        if (prey.anchor) applyFishLinkVisibility(prey.anchor, false, focusFallback())
      }
      const wasTrackingEaten = focusedServiceId === record.serviceId || followingServiceId === record.serviceId
      if (focusedServiceId === record.serviceId) {
        focusedServiceId = undefined
      }
      if (followingServiceId === record.serviceId) {
        followingServiceId = undefined
      }
      if (wasTrackingEaten) {
        emitCameraFollowChange('fish-eaten')
      }
    },
    onEatenChange(records) {
      predationEatenListener?.(records)
    },
  }
  function restoreRestockedFish(restoredIds: readonly string[]) {
    if (restoredIds.length === 0) return
    const restoredSet = new Set(restoredIds)
    const occupied = fish
      .filter(item => !restoredSet.has(item.service.id) && !predation.isEaten(item.service.id))
      .map(item => ({
        position: { ...item.motion.position },
        clearance: item.motion.clearance,
        bodyRadiusM: fishBodyRadiusM(item.service.fishId),
      }))
    for (const id of restoredIds) {
      const item = fish.find(candidate => candidate.service.id === id)
      if (!item) continue
      const bodyRadius = fishBodyRadiusM(item.service.fishId)
      const meshCheck = habitat.meshNavigation?.queryCapsule
        ? (candidate: SwimmingFish['position']) =>
          isSafeFishPosition(candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, habitat.bounds, [], habitat.maxAbsXAtDepth)
          && habitat.meshNavigation!.queryCapsule!(
            candidate,
            candidate,
            MESH_NAVIGATION_COLLISION_RADIUS_M,
            { ...habitat.meshNavigation!.movementBudget },
          ).status === 'clear'
        : undefined
      const safe = findSafeFishSpawn(
        item.motion.position,
        habitat.bounds,
        habitat.obstacles,
        item.motion.clearance,
        occupied,
        meshCheck,
        bodyRadius,
        evaluateTieredVerticalDepthRange(item.service.fishId, habitat.bounds, item.motion.clearance)?.worldYRange,
        habitat.maxAbsXAtDepth,
      )
      if (safe) {
        item.motion.position = { ...safe }
        occupied.push({ position: { ...safe }, clearance: item.motion.clearance, bodyRadiusM: bodyRadius })
      }
      item.root.visible = true
      item.root.scale.set(1, 1, 1)
      applyInhabitantRootTransform(item)
      item.root.updateMatrix()
      item.root.updateMatrixWorld()
    }
  }
  // Visual-only schoolmates (AQ-41): no service, no anchor, no link. Kept in
  // a separate list from the service fish so the AQ-64 service reconcile
  // never disposes or refreshes them; they are reconciled with the service
  // list by reconcileSchoolmates() below.
  let schoolmates: Inhabitant[] = []
  const loadedAssets = new Set<GLTF>()
  const glassEnclosure = createGlassEnclosure({
    surfaceY: optics.surfaceY,
    waterDisturbances: waterDisturbances?.uniforms,
    excludeFromReflections: () => [waterSurface, shaftPlane, hazePlane, foregroundParticles, backgroundParticles, bubbles, feedingVisuals.group, pistolSandPuffs.mesh, ...pistolMounds.values(), ...(featherDusters ? [featherDusters.group] : []), ...(reservoir ? [reservoir.group] : []), ...(heater ? [heater.group] : []), ...(pump ? [pump.plumeGroup] : []), ...fish.map(item => item.root), ...schoolmates.map(item => item.root), ...[...fish, ...schoolmates].flatMap(item => item.burrowCollar ? [item.burrowCollar] : [])],
  })
  let pump: ReturnType<typeof createWallPump> | undefined
  let reservoir: ReturnType<typeof createWallReservoir> | undefined
  let heater: ReturnType<typeof createWallHeater> | undefined
  scene.add(glassEnclosure.group)
  gpu?.prepare(scene)
  const probeExclusions = () => [
    waterSurface,
    ...fish.map(item => item.root),
    ...schoolmates.map(item => item.root),
    glassEnclosure.group,
    ...(pump ? [pump.group] : []),
    ...(reservoir ? [reservoir.group] : []),
    ...(heater ? [heater.group] : []),
    shaftPlane,
    hazePlane,
    foregroundParticles,
    backgroundParticles,
    bubbles,
    feedingVisuals.group,
    pistolSandPuffs.mesh,
    ...pistolMounds.values(),
    ...(featherDusters ? [featherDusters.group] : []),
  ]
  const waterRadianceProbe = gl && new WaterRadianceProbeManager(gl, scene, probeExclusions)
  function captureWaterRadianceForHabitatLayout() {
    gpu?.capture(scene, probeExclusions())
    if (waterRadianceProbe) waterSurfaceController.setRadianceProbe(waterRadianceProbe.captureForLayout(narrow ? 'narrow' : 'wide'))
  }
  let glassLayoutNarrow: boolean | undefined
  let glassLayoutHalfWidth: number | undefined
  let habitat: WaterHabitat = {
    bounds: { min: { x: -4, y: -2.25, z: -4.6 }, max: { x: 4, y: 2.8, z: 2.8 } },
    maxAbsXAtDepth: z => Math.min(4, overviewHalfWidthAtDepth(camera.aspect, z)),
    obstacles: [], anchors: [],
  }
  let width = 1, height = 1, labelClock = 0, spawnUnavailable = false
  let lookDevPreset: LookDevPreset = lookDevConfig?.preset ?? 'full-scene'
  let lookDevTimeSeconds = lookDevConfig?.timeSeconds ?? 0
  let lookDevSubjectId = lookDevConfig?.subjectId
  let lookDevTextureRequestId = 0
  let lookDevReady = false, lookDevContextLost = false, lookDevFailure: string | undefined
  let lookDevNeedsStaging = true
  let lookDevConfigurationReady = initialConfigurationReady
  const lookDevCurrentAssets = new Set<string>(), lookDevPendingAssets = new Set<string>(), lookDevFailedAssets = new Set<string>()
  const lookDevRafSamples: number[] = [], lookDevCpuRenderSamples: number[] = [], lookDevFrozenRenderSamples: number[] = []
  let lookDevLastRafTime: number | undefined
  let lookDevCaptureRequested = false
  const lookDevReadyWaiters = new Set<{ resolve: (value: LookDevCaptureSnapshot) => void; reject: (reason: Error) => void }>()
  const lookDevWindowFrames = 120
  const lookDevResetTiming = () => {
    lookDevRafSamples.length = 0
    lookDevCpuRenderSamples.length = 0
    lookDevFrozenRenderSamples.length = 0
    lookDevLastRafTime = undefined
  }
  const recordLookDevSample = (target: number[], value: number) => {
    if (!Number.isFinite(value) || value < 0) return
    target.push(value)
    if (target.length > lookDevWindowFrames) target.shift()
  }
  function lookDevSnapshot(): LookDevCaptureSnapshot {
    const performanceEntries = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
    const rendererInfo = renderer.info
    const buildEnv = import.meta.env as ImportMetaEnv & { VITE_GIT_COMMIT?: string }
    const unresolvedFishIds = [...new Set([...fish, ...schoolmates]
      .filter(item => item.fallback && modelBases.has(item.service.fishId))
      .map(item => item.service.fishId))].sort()
    const failedTextures = [...lookDevFailedAssets].filter(key => key.startsWith('thumbnail:'))
    const currentFailure = lookDevFailure
      ?? (spawnUnavailable ? 'Fish spawn is unavailable for this viewport and service layout.' : undefined)
      ?? (failedTextures.length ? `Current fish thumbnail texture failed: ${failedTextures.join(', ')}` : undefined)
      ?? (unresolvedFishIds.length ? `Loaded fish models still have thumbnail-only inhabitants: ${unresolvedFishIds.join(', ')}.` : undefined)
    return {
      ready: lookDevReady && lookDevConfigurationReady && !lookDevContextLost && !document.hidden && !currentFailure && loaded
        && meshNavigationSettledGeneration === meshNavigationGeneration
        && lookDevPendingAssets.size === 0 && lazyQueue.length === 0
        && failedTextures.length === 0 && unresolvedFishIds.length === 0,
      ...(currentFailure === undefined ? {} : { failure: currentFailure }),
      pendingAssetCount: lookDevPendingAssets.size + lazyQueue.length,
      failedAssets: [...lookDevFailedAssets].sort(),
      unresolvedFishIds,
      commit: buildEnv.VITE_GIT_COMMIT ?? null,
      viewport: { width, height, devicePixelRatio: renderer.getPixelRatio() },
      preset: lookDevPreset,
      seed: lookDevConfig?.seed ?? 0,
      timeSeconds: lookDevTimeSeconds,
      ...(lookDevSubjectId === undefined ? {} : { subjectId: lookDevSubjectId }),
      labelsVisible: lookDevConfig?.labelsVisible ?? true,
      inhabitants: [...fish, ...schoolmates].map(item => ({
        id: item.service.id,
        speciesId: item.service.fishId,
        schoolmate: Boolean(item.schoolmate),
        position: { ...item.motion.position },
        yaw: inspectionYaw(item) ?? item.motion.yaw,
        heightRange: evaluateTieredVerticalDepthRange(item.service.fishId, habitat.bounds, item.motion.clearance)?.worldYRange ?? null,
      })),
      renderer: {
        render: { calls: rendererInfo.render.calls, triangles: rendererInfo.render.triangles, points: rendererInfo.render.points, lines: rendererInfo.render.lines },
        memory: { geometries: rendererInfo.memory.geometries, textures: rendererInfo.memory.textures },
      },
      timing: {
        rafInterval: summarizeLookDevTiming(lookDevRafSamples) ?? null,
        cpuRenderCall: summarizeLookDevTiming(lookDevCpuRenderSamples) ?? null,
        frozenPoseRenderCall: summarizeLookDevTiming(lookDevFrozenRenderSamples) ?? null,
        windowFrames: lookDevWindowFrames,
      },
      assets: summarizeLookDevAssetBytes(performanceEntries.map(entry => ({
        name: entry.name,
        encodedBodySize: entry.encodedBodySize,
        transferSize: entry.transferSize,
      }))),
    }
  }
  function waitForLookDevReady(): Promise<LookDevCaptureSnapshot> {
    const snapshot = lookDevSnapshot()
    if (snapshot.ready) return Promise.resolve(snapshot)
    if (snapshot.failure) return Promise.reject(new Error(snapshot.failure))
    return new Promise((resolve, reject) => lookDevReadyWaiters.add({ resolve, reject }))
  }
  function rejectLookDevWaiters(error: Error) {
    lookDevReadyWaiters.forEach(waiter => waiter.reject(error))
    lookDevReadyWaiters.clear()
  }
  function failLookDevCapture(reason: string) {
    if (!lookDevConfig || lookDevFailure) return
    lookDevFailure = reason
    rejectLookDevWaiters(new Error(reason))
  }
  function lookDevCameraTarget() {
    const target = lookDevSubjectId ? fish.find(item => item.service.id === lookDevSubjectId) : undefined
    const position = target?.motion.position
    return clampCameraZoomState(lookDevCameraState(lookDevPreset, position, width < 600))
  }
  function applyLookDevCamera() {
    if (!lookDevConfig) return
    focusedServiceId = undefined
    followingServiceId = undefined
    cameraZoomDesired = lookDevCameraTarget()
    cameraZoomCurrent = { ...cameraZoomDesired }
    applyCameraZoom()
  }
  // Only the inspection camera needs a fixed broadside. Never write that
  // angle back into the swimmer when switching between camera presets.
  function inspectionYaw(item: Inhabitant) {
    return lookDevConfig && lookDevPreset === 'fish-macro' && item.service.fishId !== SNOWFLAKE_MORAY_EEL_ID
      ? Math.PI / 2 : undefined
  }
  function applyInhabitantRootTransform(item: Inhabitant) {
    const presentationYaw = inspectionYaw(item)
    const pose = item.motion
    const yaw = presentationYaw ?? pose.yaw
    if (item.gardenEel) {
      const eelPose = evaluateGardenEelPose(item.gardenEel)
      pose.position = { ...eelPose.headPosition }
      pose.yaw = eelPose.yaw
      pose.pitch = 0
      pose.bank = 0
      pose.speed = 0
      if (item.fallback) {
        item.root.position.set(eelPose.rootPosition.x, item.gardenEel.burrow.sandY + eelPose.visibleHeightM * 0.5, eelPose.rootPosition.z)
        item.root.rotation.set(0, 0, 0)
        item.root.scale.setScalar(1)
      } else {
        item.root.position.set(eelPose.rootPosition.x, eelPose.rootPosition.y, eelPose.rootPosition.z)
        item.root.rotation.set(-Math.PI / 2, presentationYaw ?? eelPose.yaw, 0, 'YXZ')
        item.root.scale.setScalar(1)
      }
      if (item.burrowCollar) {
        item.burrowCollar.position.set(item.gardenEel.burrow.x, item.gardenEel.burrow.sandY + 0.002, item.gardenEel.burrow.z)
      }
      return
    }
    if (!item.presentationSpeciesId && isInvertebrateSpecies(item.service.fishId)) {
      const narrow = isNarrowPortraitStage(width, height)
      const clampedSandZ = Math.min(pose.position.z, INVERTEBRATE_MAX_SAND_Z)
      const sandY = evaluateAragoniteSandWorldY(pose.position.x, clampedSandZ, narrow, contactFootprints)
      item.root.position.set(pose.position.x, sandY, clampedSandZ)
      if (item.fallback) {
        item.root.rotation.set(0, 0, 0)
        item.root.scale.set(presentationYaw !== undefined ? 1 : evaluateSpriteTurnScaleX(yaw), 1, 1)
      } else {
        const tilt = evaluateAragoniteSandTilt(pose.position.x, clampedSandZ, yaw, narrow, contactFootprints)
        item.root.rotation.set(tilt.pitch + (item.cleaningPitchOffset ?? 0), yaw, tilt.roll, 'YXZ')
        item.root.scale.setScalar(1)
      }
      return
    }
    const rnPosture = item.presentationSpeciesId ? rioNegroPostures.get(item.service.id) : undefined
    item.root.position.set(pose.position.x, pose.position.y + (rnPosture?.yOffsetM ?? 0), pose.position.z)
    if (item.fallback) {
      item.root.rotation.set(0, 0, 0)
      item.root.scale.set(presentationYaw !== undefined ? 1 : evaluateSpriteTurnScaleX(yaw), 1, 1)
    } else if ((!item.presentationSpeciesId && item.service.fishId === SNOWFLAKE_MORAY_EEL_ID) || presentationYaw !== undefined) {
      item.root.rotation.set(0, yaw, 0, 'YXZ')
      item.root.scale.setScalar(1)
    } else {
      item.root.rotation.set(pose.pitch + (rnPosture?.pitchOffsetRad ?? 0), yaw, pose.bank, 'YXZ')
      item.root.scale.setScalar(1)
    }
  }
  function applyLookDevPresentation() {
    if (!lookDevConfig) return
    for (const item of [...fish, ...schoolmates]) {
      item.motion.pitch = 0
      item.motion.bank = 0
      item.motion.speed = 0
      applyInhabitantRootTransform(item)
      item.root.updateMatrix()
      item.root.updateMatrixWorld()
    }
  }
  function settleLookDevReadiness() {
    if (!lookDevConfig || lookDevReady || lookDevContextLost || lookDevFailure || disposed) return
    if (pendingReefLayout && activeReefLayout !== reefLayoutForWidth(width, height)) return
    if (!lookDevConfigurationReady) return
    if (document.hidden) return
    if (spawnUnavailable) {
      rejectLookDevWaiters(new Error('Fish spawn is unavailable for this viewport and service layout.'))
      return
    }
    if (meshNavigationSettledGeneration !== meshNavigationGeneration) return
    if (!loaded || lookDevPendingAssets.size > 0 || lazyQueue.length > 0 || lazyActiveLoads.size > 0) return
    const failedTextures = [...lookDevFailedAssets].filter(key => key.startsWith('thumbnail:'))
    if (failedTextures.length > 0) {
      rejectLookDevWaiters(new Error(`Current fish thumbnail texture failed: ${failedTextures.join(', ')}`))
      return
    }
    if (lookDevSubjectId && !fish.some(item => item.service.id === lookDevSubjectId)) {
      rejectLookDevWaiters(new Error(`Look-dev subject "${lookDevSubjectId}" is not a configured service id.`))
      return
    }
    // Saved configuration can arrive before or after the starter models.
    // Restage the complete roster against the settled habitat once, rather
    // than capturing whichever retained starter positions won that race.
    if (lookDevNeedsStaging) {
      lookDevNeedsStaging = false
      if (rebuildFish() !== true) {
        rejectLookDevWaiters(new Error('Complete look-dev roster cannot be staged safely.'))
        return
      }
      if (lookDevPendingAssets.size > 0 || lazyQueue.length > 0 || lazyActiveLoads.size > 0) return
    }
    const unresolved = lookDevSnapshot().unresolvedFishIds
    if (unresolved.length > 0) {
      rejectLookDevWaiters(new Error(`Loaded fish models still have thumbnail-only inhabitants: ${unresolved.join(', ')}.`))
      return
    }
    lookDevResetTiming()
    applyLookDevPresentation()
    applyLookDevCamera()
    lookDevReady = true
    try { render(0, true) }
    catch (error) {
      lookDevReady = false
      failLookDevCapture(`Frozen render failed: ${String(error)}`)
      return
    }
    const snapshot = lookDevSnapshot()
    lookDevReadyWaiters.forEach(waiter => waiter.resolve(snapshot))
    lookDevReadyWaiters.clear()
  }
  function beginLookDevAsset(key: string) {
    if (!lookDevConfig) return
    lookDevCurrentAssets.add(key)
    lookDevPendingAssets.add(key)
    lookDevReady = false
    lookDevResetTiming()
  }
  function finishLookDevAsset(key: string, failedAsset = false) {
    if (!lookDevConfig || !lookDevCurrentAssets.has(key)) return
    lookDevPendingAssets.delete(key)
    if (failedAsset) lookDevFailedAssets.add(key)
    else lookDevFailedAssets.delete(key)
    settleLookDevReadiness()
  }
  let meshNavigationGeneration = 0
  let meshNavigationSettledGeneration = 0
  let readyMeshIslandIds: ReadonlySet<string> = new Set()
  const clock = createFrameClock()
  // Keep animation time per inhabitant across artwork swaps and LOD changes.
  const animationDeltas = new WeakMap<SwimmingFish, ReturnType<typeof createLodAnimationDeltaState>>()
  let qualityTier: QualityTier = 'high'
  // Raymarched shaft pass (AQ-98): lazily constructed on the High tier
  // only, disposed on failure (the shaft plane is the fallback). The
  // non-occluders are wired in render() where the pass is created.
  let shaftPass: RaymarchedShaftPass | null = null
  let shaftPassFailed = false
  let shadowFrameCounter = 0
  let shadowRefreshRequired = true
  const perfEnabled = import.meta.env.DEV
    || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('perf') === '1')
  const devPerf = perfEnabled ? {
    frames: 0,
    intervalCount: 0,
    intervalSumMs: 0,
    intervalRing: [] as number[],
    simSumMs: 0,
    physicsSumMs: 0,
    labelsSumMs: 0,
    depthSumMs: 0,
    mainSumMs: 0,
    scenePassSumMs: 0,
    postPassSumMs: 0,
    shaftSumMs: 0,
    shadowUpdates: 0,
    lastShaftMode: 'plane',
    lastDrawCalls: 0,
    lastTriangles: 0,
    lastPublishMs: 0,
    windowFrames: 0,
    windowIntervalCount: 0,
    windowIntervalSumMs: 0,
    windowSimSumMs: 0,
    windowPhysicsSumMs: 0,
    windowLabelsSumMs: 0,
    windowDepthSumMs: 0,
    windowMainSumMs: 0,
    windowScenePassSumMs: 0,
    windowPostPassSumMs: 0,
    windowShaftSumMs: 0,
    windowShadowUpdates: 0,
  } : null
  function perfPercentile(ring: readonly number[], p: number) {
    if (ring.length === 0) return 0
    const sorted = [...ring].sort((a, b) => a - b)
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0
  }
  const devPerfHandle: NonNullable<Window['__AQUARIUM_PERF__']> | undefined = devPerf && typeof window !== 'undefined' ? {
    get backend() { return gpu ? 'webgpu' : 'webgl' },
    get reefQuality() { return reefQuality },
    get qualityTier() { return qualityTier },
    get shaftMode() { return devPerf.lastShaftMode },
    get pixelRatio() { return typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1 },
    get samples() { return gpu ? (gpu.renderer.samples ?? 0) : 0 },
    get drawingBuffer(): [number, number] {
      const s = typeof renderer.getDrawingBufferSize === 'function' ? renderer.getDrawingBufferSize(new THREE.Vector2()) : new THREE.Vector2(width, height)
      return [s.x, s.y]
    },
    get depthBuffer(): [number, number] {
      return shaftPass ? shaftPass.getBufferSizes().depth : (gpu?.getBufferSizes()?.depth ?? [0, 0])
    },
    get shaftBuffer(): [number, number] {
      return shaftPass ? shaftPass.getBufferSizes().shaft : (gpu?.getBufferSizes()?.shaft ?? [0, 0])
    },
    get bloomBuffer(): [number, number] {
      return gpu?.getBufferSizes()?.bloom ?? [0, 0]
    },
    get frames() { return devPerf.frames },
    get meanFrameIntervalMs() { return devPerf.intervalCount ? devPerf.intervalSumMs / devPerf.intervalCount : 0 },
    get p50FrameIntervalMs() { return perfPercentile(devPerf.intervalRing, 0.5) },
    get p95FrameIntervalMs() { return perfPercentile(devPerf.intervalRing, 0.95) },
    get meanSimMs() { return devPerf.frames ? devPerf.simSumMs / devPerf.frames : 0 },
    get meanPhysicsMs() { return devPerf.frames ? devPerf.physicsSumMs / devPerf.frames : 0 },
    get meanLabelsMs() { return devPerf.frames ? devPerf.labelsSumMs / devPerf.frames : 0 },
    get meanDepthPrepassMs() { return devPerf.frames ? devPerf.depthSumMs / devPerf.frames : 0 },
    get meanMainRenderMs() { return devPerf.frames ? devPerf.mainSumMs / devPerf.frames : 0 },
    get meanScenePassMs() { return devPerf.frames ? devPerf.scenePassSumMs / devPerf.frames : 0 },
    get meanPostPassMs() { return devPerf.frames ? devPerf.postPassSumMs / devPerf.frames : 0 },
    get meanShaftPassMs() { return devPerf.frames ? devPerf.shaftSumMs / devPerf.frames : 0 },
    get meanTotalRenderMs() { return devPerf.frames ? (devPerf.depthSumMs + devPerf.mainSumMs + devPerf.shaftSumMs) / devPerf.frames : 0 },
    get shadowUpdateRate() { return devPerf.frames ? devPerf.shadowUpdates / devPerf.frames : 0 },
    get drawCalls() { return devPerf.lastDrawCalls },
    get triangles() { return devPerf.lastTriangles },
    reset() {
      devPerf.frames = 0; devPerf.intervalCount = 0; devPerf.intervalSumMs = 0
      devPerf.intervalRing.length = 0
      devPerf.simSumMs = 0; devPerf.physicsSumMs = 0; devPerf.labelsSumMs = 0
      devPerf.depthSumMs = 0; devPerf.mainSumMs = 0
      devPerf.scenePassSumMs = 0; devPerf.postPassSumMs = 0
      devPerf.shaftSumMs = 0; devPerf.shadowUpdates = 0
    },
  } : undefined
  if (devPerfHandle && typeof window !== 'undefined') window.__AQUARIUM_PERF__ = devPerfHandle
  // Explicit showcase presets are already locked to High at startup. An
  // adaptive controller would request a lower tier on every slow tick,
  // forcing another resize and full render just to restore the same tier.
  const qualityController = elevatedReefQuality ? undefined : new AdaptiveQualityController()
  // AQ-76 lazy-load queue state lives with the other scene state (not beside
  // initialize): resize() -> render() can pump the queue during setup, before
  // the initialize() block below has run, so these must be initialized here.
  let lazyQueue: string[] = []
  // A species leaves the queue before its model has finished decoding.
  // Roster edits during that interval must share the existing request.
  const lazyActiveLoads = new Set<string>()
  const ray = new THREE.Raycaster(), projected = new THREE.Vector3(), sample = new THREE.Vector3(), hitMeshes: THREE.Object3D[] = []
  const reefMeshes: THREE.Object3D[] = []
  let reefMeshTriangleCount = 0
  const fishMeshes: THREE.Object3D[] = []
  const clamReaction = createClamReactionController({ sunDirection: optics.sunDirection })
  const clamDemoMode = gpu && typeof window !== 'undefined'
    ? resolveClamDemoMode(window.location.search)
    : undefined
  if (clamDemoMode) clamReaction.setDemoMode(clamDemoMode)
  let clamWorldTarget: ClamWorldTarget | undefined
  const clamMeshes: THREE.Mesh[] = []
  const clamBoundsBox = new THREE.Box3()
  const clamBoundsCenter = new THREE.Vector3()
  const clamBoundsSize = new THREE.Vector3()
  const anemoneDeflection = createAnemoneDeflectionController()
  const coralPolypResponse = createCoralPolypResponseController()
  const anemoneCrownZones: AnemoneCrownZone[] = []
  const anemoneDeflectorScratch: Array<{
    id: string
    x: number
    y: number
    z: number
    radius: number
    axisX: number
    axisY: number
    axisZ: number
    halfSpan: number
  }> = []
  const anemoneAxisScratch = new THREE.Vector3()
  const visibilitySampleWorld = new THREE.Vector3()
  const visibilityRayEnd = new THREE.Vector3()
  // Meshes belonging to no-service ambient schoolmates (sailfin, chromis,
  // anthias). They sit in hitMeshes as occluders for click picking, but
  // they must never hide a service fish's label: they carry no serviceId,
  // so without this set the visibility test cannot tell them from reef.
  const ambientMeshes = new Set<THREE.Object3D>()
  const ownedSprites = new Set<THREE.Mesh>()
  const spriteMasks: SpriteMasks = new WeakMap()
  const ndcSample = new THREE.Vector2()
  function raycastNdc(ndc: THREE.Vector2) {
    ray.setFromCamera(ndc, camera)
    return nearestVisibleIntersection(ray.intersectObjects(hitMeshes, false), spriteMasks)
  }
  function nearestHit(x: number, y: number) {
    const box = canvas.getBoundingClientRect()
    const { ndcX, ndcY } = clientPointToStage(box, x, y, isElementInRotatedStage(canvas), { width, height })
    return raycastNdc(ndcSample.set(ndcX, ndcY))
  }
  function occlusionBvhQuery(fishId?: string) {
    if (reefMeshTriangleCount <= 5000) return undefined
    const meshNav = habitat.meshNavigation
    if (!meshNav) return undefined
    return (fishId ? meshNav.queryCapsuleForSpecies?.[fishId] : undefined) ?? meshNav.queryCapsule
  }
  function isPointOccludedByReefBvh(point: THREE.Vector3, distToPoint: number, fishId?: string) {
    const bvhQuery = occlusionBvhQuery(fishId)
    if (!bvhQuery || distToPoint <= 0.12) return false
    const t = (distToPoint - 0.08) / distToPoint
    visibilityRayEnd.lerpVectors(camera.position, point, t)
    const res = bvhQuery(
      { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      { x: visibilityRayEnd.x, y: visibilityRayEnd.y, z: visibilityRayEnd.z },
      0.002,
      { maxNodeVisits: 2048, maxTriangleTests: 4096 },
    )
    return res.status === 'blocked'
  }
  function nearest(x: number, y: number) {
    const hit = nearestHit(x, y)
    const id = hit?.object.userData.serviceId as string | undefined
    if (!id || predation.isEaten(id)) return undefined
    if (hit) {
      const item = fish.find(candidate => candidate.service.id === id)
      if (isPointOccludedByReefBvh(hit.point, hit.distance, item?.service.fishId)) return undefined
    }
    return id
  }
  function fishLinkPoint(item: Inhabitant): THREE.Vector3 {
    if (!item.presentationSpeciesId && isInvertebrateSpecies(item.service.fishId)) {
      return item.root.position.clone()
    }
    return item.headBone ? item.headBone.getWorldPosition(new THREE.Vector3()) : item.root.position
  }
  function updateVisibility(item: Inhabitant) {
    if (predation.isEaten(item.service.id)) {
      item.visible = false
      return false
    }
    const artworkUnavailable = Boolean(item.artworkUnavailable)
    const linkPoint = fishLinkPoint(item)
    let visible = artworkUnavailable && Boolean(projectFishLinkBounds(linkPoint, camera, width, height, effectiveRenderLength(item), projected))
    const visibilitySamples = item.headBone ? [[0, 0]] : [[0, 0], [0, .31], [0, -.31], [.13, 0], [-.13, 0]]
    if (!visible && !artworkUnavailable) {
      const bvhQuery = occlusionBvhQuery(item.service.fishId)
      for (const [localY, localZ] of visibilitySamples) {
        if (item.headBone) sample.copy(linkPoint)
        else sample.set(item.fallback ? localZ! : 0, localY!, item.fallback ? 0 : localZ!).applyMatrix4(item.root.matrixWorld)
        visibilitySampleWorld.copy(sample)
        const distToFish = camera.position.distanceTo(sample)
        sample.project(camera)
        if (!Number.isFinite(sample.x) || !Number.isFinite(sample.y) || !Number.isFinite(sample.z) || Math.abs(sample.x) > .96 || Math.abs(sample.y) > .94 || sample.z < -1 || sample.z > 1) continue
        // Occlusion check against reef/sand: when the live rock BVH is built (>5k tris),
        // use an O(log N) hairline capsule ray query instead of brute-forcing ~92k rock/rubble
        // triangles per sample via Three.js Raycaster (AQ-118). Species-aware queries keep a
        // clownfish nested inside its front-facing soft host anemone visible while solid rock
        // and rigid corals still suppress occluded labels and clicks (AQ-58).
        let occludedByRock = false
        if (bvhQuery && distToFish > 0.12) {
          occludedByRock = isPointOccludedByReefBvh(visibilitySampleWorld, distToFish, item.service.fishId)
        } else {
          ndcSample.set(sample.x, sample.y)
          ray.setFromCamera(ndcSample, camera)
          ray.far = distToFish - 0.05
          const occluders = ray.intersectObjects(reefMeshes, false)
          occludedByRock = Boolean(nearestVisibleIntersection(occluders, spriteMasks))
          ray.far = Infinity
        }
        if (!occludedByRock) { visible = true; break }
      }
    }
    item.visible = visible
    if (item.anchor) {
      // A retained focused label is still an exposed native control even if
      // its mesh is covered. Pointer bodies keep using nearest() separately.
      return applyFishLinkVisibility(item.anchor, visible, focusFallback())
    }
    return visible
  }
  function currentMorayResidence(): MorayResidence | undefined {
    const mesh = habitat.meshNavigation
    const query = mesh?.queryCapsule
    if (!query || !hasAuthoredSnowflakeMorayModel(modelBases.get(SNOWFLAKE_MORAY_EEL_ID))) return undefined
    const isClear = (start: MorayResidence['headAxisStart'], end: MorayResidence['headAxisEnd'], radius: number) =>
      query(start, end, radius, { ...mesh.movementBudget }).status === 'clear'
    if (activeReefLayout === 'reef-fresh') {
      const residence = resolveReefFreshMorayResidence(width < 600, readyMeshIslandIds)
      if (residence && isClear(residence.headAxisStart, residence.headAxisEnd, SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M)) return residence
      return undefined
    }
    if (activeReefLayout === 'nsa') {
      const residence = resolveNsaMorayResidence(width < 600, readyMeshIslandIds)
      if (residence && isClear(residence.headAxisStart, residence.headAxisEnd, SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M)) return residence
      return undefined
    }
    const placements = reefPlacementsForViewport(activeReefLayout === 'legacy-narrow')
    return resolveAvailableSnowflakeMorayResidence(placements, hasReadyRightIslandCollider(placements, readyMeshIslandIds), isClear)
  }
  function isSafeCurrentInhabitantPosition(item: Inhabitant): boolean {
    if (item.gardenEel) {
      return isBurrowClearOfFootprints(item.gardenEel.burrow.x, item.gardenEel.burrow.z, contactFootprints)
    }
    if (!item.presentationSpeciesId && item.service.fishId === SNOWFLAKE_MORAY_EEL_ID) {
      const residence = currentMorayResidence()
      if (!residence) return false
      const p = item.motion.position
      return Math.hypot(p.x - residence.position.x, p.y - residence.position.y, p.z - residence.position.z) <= 1e-4
    }
    if (habitat.meshNavigation?.queryCapsule) {
      const r = MESH_NAVIGATION_COLLISION_RADIUS_M
      const { min, max } = habitat.bounds
      const p = item.motion.position
      if (!item.presentationSpeciesId && isInvertebrateSpecies(item.service.fishId) && p.z > INVERTEBRATE_MAX_SAND_Z) return false
      if (!isSafeFishPosition(p, r, habitat.bounds, [], habitat.maxAbsXAtDepth)) return false
      if (
        p.x < min.x + r || p.x > max.x - r ||
        p.y < min.y + r || p.y > max.y - r ||
        p.z < min.z + r || p.z > max.z - r
      ) {
        return false
      }
      return (
        meshQueryForSpecies(habitat.meshNavigation, effectiveBehaviorSpeciesId(item))!(p, p, r, {
          ...habitat.meshNavigation.movementBudget,
        }).status === 'clear'
      )
    }
    if (!item.presentationSpeciesId && isInvertebrateSpecies(item.service.fishId) && item.motion.position.z > INVERTEBRATE_MAX_SAND_Z) {
      return false
    }
    return isSafeFishPosition(
      item.motion.position,
      item.motion.clearance,
      habitat.bounds,
      habitat.obstacles,
      habitat.maxAbsXAtDepth,
    )
  }
  function syncWallHeaterObstacle() {
    for (let i = habitat.obstacles.length - 1; i >= 0; i--) {
      if (habitat.obstacles[i]!.id === WALL_HEATER_OBSTACLE_ID) habitat.obstacles.splice(i, 1)
    }
    const obstacle = heater?.obstacle()
    if (obstacle && habitat.obstacles.length < 32) habitat.obstacles.push(obstacle)
  }
  function wrapCapsuleQueryWithWallHeater(base: CapsuleClearanceQuery): CapsuleClearanceQuery {
    return (start, end, radiusM, remainingWork) => {
      if (heater?.intersectsCapsule(start, end, radiusM)) {
        return { status: 'blocked', reason: 'wall-heater', work: { nodeVisits: 0, triangleTests: 0 } }
      }
      return base(start, end, radiusM, remainingWork)
    }
  }
  function relocateFishClearOfWallHeater() {
    if (!loaded || disposed || failed || !heater?.group.visible) return
    const allInhabitants = [...fish, ...schoolmates].filter(item => item.service.fishId !== SNOWFLAKE_MORAY_EEL_ID && !isGardenEelSpecies(item.service.fishId))
    const affected = allInhabitants.filter(item =>
      heater!.intersectsCapsule(
        item.motion.position,
        item.motion.position,
        habitat.meshNavigation ? MESH_NAVIGATION_COLLISION_RADIUS_M : item.motion.clearance,
      ),
    )
    if (affected.length === 0) return
    const affectedSet = new Set(affected)
    const occupied = allInhabitants
      .filter(item => !affectedSet.has(item))
      .map(item => ({ position: item.motion.position, clearance: item.motion.clearance, bodyRadiusM: fishBodyRadiusM(item.service.fishId) }))
    const meshCheck = habitat.meshNavigation?.queryCapsule
      ? (candidate: SwimmingFish['position']) =>
        isSafeFishPosition(candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, habitat.bounds, [], habitat.maxAbsXAtDepth)
        && habitat.meshNavigation!.queryCapsule!(
          candidate,
          candidate,
          MESH_NAVIGATION_COLLISION_RADIUS_M,
          { ...habitat.meshNavigation!.movementBudget },
        ).status === 'clear'
      : undefined
    for (const item of affected) {
      const relocationBounds = isInvertebrateSpecies(item.service.fishId)
        ? {
            min: habitat.bounds.min,
            max: {
              ...habitat.bounds.max,
              z: Math.min(habitat.bounds.max.z, INVERTEBRATE_MAX_SAND_Z + item.motion.clearance),
            },
          }
        : habitat.bounds
      const relocated = findSafeFishSpawn(
        item.motion.position,
        relocationBounds,
        habitat.obstacles,
        item.motion.clearance,
        occupied,
        meshCheck,
        fishBodyRadiusM(item.service.fishId),
        evaluateTieredVerticalDepthRange(item.service.fishId, relocationBounds, item.motion.clearance)?.worldYRange,
        habitat.maxAbsXAtDepth,
      )
      if (relocated) {
        item.motion.position = relocated
        item.motion.route = []
        item.motion.speed = 0
        applyInhabitantRootTransform(item)
        occupied.push({ position: relocated, clearance: item.motion.clearance, bodyRadiusM: fishBodyRadiusM(item.service.fishId) })
      }
    }
  }
  function failReefSetup(reason: string) {
    failed = true
    renderer.setAnimationLoop(null)
    failLookDevCapture(reason)
    status('failed')
  }
  function rebuildHabitat() {
    if (lookDevConfig) lookDevNeedsStaging = true
    // Invalidate any previous mesh routing before the reefs are replaced; a
    // fresh collider build is kicked off below and applied only if this
    // generation is still current. Until it lands, fish keep AABB routing.
    meshNavigationGeneration++
    const generation = meshNavigationGeneration
    if (lookDevConfig) {
      lookDevReady = false
      lookDevResetTiming()
    }
    habitat.meshNavigation = undefined
    readyMeshIslandIds = new Set()
    particleBuffersDirty = true
    shadowRefreshRequired = true
    authoredReefPlacements.splice(0).forEach(disposeCenterArchMaterials)
    if (rubbleTalusPlacement) { disposeRubbleTalusMaterials(rubbleTalusPlacement); rubbleTalusPlacement = undefined }
    if (reefFreshAssembly) {
      gpu?.setSandContacts?.()
      gpu?.setReefVisibility?.()
      reefFreshAssembly.dispose()
      reefFreshAssembly = undefined
    }
    if (rioNegroAssembly) { scene.remove(rioNegroAssembly.group); rioNegroAssembly.dispose(); rioNegroAssembly = undefined }
    reefs.forEach(reef => { scene.remove(reef) }); reefs.length = 0; hitMeshes.length = 0; reefMeshes.length = 0; fishMeshes.length = 0
    clamWorldTarget = undefined; clamMeshes.length = 0; anemoneCrownZones.length = 0
    reefControllers = []; habitat.obstacles = []; habitat.anchors = []
    cleaningStation.preemptAll('rebuild')
    for (const item of [...fish, ...schoolmates]) item.cleaningPitchOffset = 0
    const isNarrow = width < 600
    if (isRioNegroMode()) {
      habitat.archOpening = undefined
      bubbleEmitters = []
      bubbles.visible = false
      bubbleGeometry.setDrawRange(0, 0)
      sandBed.rubbleInstances.visible = false
      sandBed.shellInstances.visible = false
      sandBed.corallineInstances.visible = false
      if (featherDusters) featherDusters.group.visible = false
      hazeMaterial.uniforms.uHazeAlpha.value = RIO_NEGRO_DEPTH_HAZE_ALPHA
      if (!rioNegroHardscapeTemplates) {
        meshNavigationSettledGeneration = generation
        settleLookDevReadiness()
        return
      }
      const rnAssembled = assembleRioNegroHabitat(rioNegroHardscapeTemplates, isNarrow)
      rioNegroAssembly = rnAssembled
      reefControllers.push(rnAssembled)
      rnAssembled.group.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            applyCaustics(mat, caustics)
          }
        }
      })
      // Keep Rio Negro submerged wood & leaf litter matte warm-amber instead of picking up marine cyan reef envMap glare
      applyEnvironmentMapIntensity(rnAssembled.group, Math.min(0.22, envIntensity.reef * 0.25), environmentMap?.texture)
      gpu?.prepare(rnAssembled.group)
      scene.add(rnAssembled.group)
      reefs.push(rnAssembled.group)
      habitat.obstacles.push(...rnAssembled.obstacles)
      hitMeshes.push(sand)
      syncWallHeaterObstacle()
      meshNavigationSettledGeneration = generation
      settleLookDevReadiness()
      return
    }
    sandBed.rubbleInstances.visible = true
    sandBed.shellInstances.visible = true
    sandBed.corallineInstances.visible = true
    if (featherDusters) featherDusters.group.visible = true
    hazeMaterial.uniforms.uHazeAlpha.value = optics.depthHazeMaxAlpha
    const isReefFresh = activeReefLayout === 'reef-fresh'
    // The portrait layout has a different scale, with no navigable lower opening.
    habitat.archOpening = isReefFresh && width >= 600
      ? reefFreshLocalToWorld({ x: 0.06, y: 0.36, z: 0 }, false)
      : undefined
    const kit = activeReefLayout === 'nsa' ? nsaKitBase : undefined
    const wideLegacy = activeReefLayout === 'legacy-wide'
    if (isReefFresh) {
      if (!reefFreshLiverockBase) {
        meshNavigationSettledGeneration = generation
        settleLookDevReadiness()
        return
      }
    } else if (!kit && (!rockIslandLeftBase || (wideLegacy && !rockIslandRightBase))) {
      meshNavigationSettledGeneration = generation
      settleLookDevReadiness()
      return
    }
    const reducedMotion = Boolean(reducedMotionQuery?.matches)
    const meshIslands: ReefMeshIslandInput[] = []
    const legacyPerches = new Map<THREE.Object3D, WaterHabitat['anchors']>()
    if (isReefFresh) {
      const isNarrow = width < 600
      const rfFootprints = reefFreshContactFootprints(isNarrow, !!gpu)
      bubbleEmitters = rfFootprints.slice(0, 2).map(bubbleEmitterForRockFootprint)
      bubbles.visible = bubbleEmitters.length > 0
      bubbleGeometry.setDrawRange(0, bubbleEmitters.length * bubblesPerStream)
      const gpuMaxAnisotropy = gpu?.renderer.getMaxAnisotropy() ?? gl?.capabilities?.getMaxAnisotropy?.() ?? 1
      const assembled = assembleReefFreshScene({
        webgpu: !!gpu,
        quality: reefQuality,
        rockDetailMap,
        visibility: reefVisibility,
        overviewFaces: reefOverview,
        liverockSource: reefFreshLiverockBase!.scene,
        rubbleSource: reefFreshRubbleBase?.scene,
        coralSources: coralTemplates,
        narrow: isNarrow,
        caustics,
        paused: paused || document.hidden,
        reducedMotion,
        maxAnisotropy: elevatedReefQuality ? gpuMaxAnisotropy : Math.min(8, gpuMaxAnisotropy),
      })
      reefFreshAssembly = assembled
      const clamMount = assembled.mountedCorals.find(entry => entry.coralAssetId === TRIDACNA_CLAM_CORAL_ID)
      gpu?.setReefVisibility?.(reefVisibility, reefFreshLayoutForViewport(isNarrow))
      gpu?.prepare(sandBed.group)
      gpu?.setSandContacts?.(sandBed, assembled.rubbleGroup, isNarrow, rfFootprints, clamMount?.root)
      reefControllers.push(assembled)
      gpu?.prepare(assembled.reefGroup)
      scene.add(assembled.reefGroup)
      reefs.push(assembled.reefGroup)
      if (clamMount) {
        clamMount.root.updateWorldMatrix(true, true)
        clamBoundsBox.setFromObject(clamMount.root)
        if (!clamBoundsBox.isEmpty()) {
          clamBoundsBox.getCenter(clamBoundsCenter)
          clamBoundsBox.getSize(clamBoundsSize)
          clamWorldTarget = {
            x: clamBoundsCenter.x,
            y: clamBoundsBox.max.y,
            z: clamBoundsCenter.z,
            radius: Math.max(0.12, Math.max(clamBoundsSize.x, clamBoundsSize.z) * 0.5),
          }
        }
        clamMount.root.traverse(object => {
          if (object instanceof THREE.Mesh) clamMeshes.push(object)
        })
      }
      applyEnvironmentMapIntensity(assembled.reefGroup, envIntensity.reef, environmentMap?.texture)
      freezeStaticMatrixSubtree(assembled.reefGroup)
      if (gpu && featherDusters && featherDusterTemplate) {
        featherDusters.mountTemplate(featherDusterTemplate, isNarrow)
        const layout = reefFreshLayoutForViewport(isNarrow)
        featherDusters.group.traverse(object => {
          if (!(object instanceof THREE.Mesh)) return
          for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              applyCaustics(mat, caustics)
              if (reefVisibility) setSurfaceInputs(mat, { visibility: { grid: reefVisibility, layout } })
            }
          }
        })
        applyEnvironmentMapIntensity(featherDusters.group, envIntensity.reef, environmentMap?.texture)
        gpu.prepare(featherDusters.group)
      }
      if (assembled.rubbleGroup) {
        gpu?.prepare(assembled.rubbleGroup)
        scene.add(assembled.rubbleGroup)
        reefs.push(assembled.rubbleGroup)
        applyEnvironmentMapIntensity(assembled.rubbleGroup, envIntensity.reef, environmentMap?.texture)
        freezeStaticMatrixSubtree(assembled.rubbleGroup)
      }
      try {
        habitat.anchors.push(...mountedAnemoneHosts(assembled.mountedCorals, REEF_FRESH_ISLAND_ID))
        anemoneCrownZones.push(...mountedAnemoneCrownZones(assembled.mountedCorals))
      } catch (error) {
        console.warn('Reef-fresh host anemone anchor unavailable', error)
      }
      const fallback = createRockFallbackObstacles(assembled.reefGroup, REEF_FRESH_ISLAND_ID)
      if (fallback.status !== 'ready') {
        failReefSetup(`Reef-fresh collision geometry unavailable: ${fallback.reason}`)
        return
      }
      const coralFallback = createMountedCoralFallbackObstacles(assembled.mountedCorals, REEF_FRESH_ISLAND_ID)
      if (coralFallback.status !== 'ready') {
        failReefSetup(`Reef-fresh coral bounds unavailable: ${coralFallback.reason}`)
        return
      }
      habitat.obstacles.push(...fallback.obstacles, ...coralFallback.obstacles)
      meshIslands.push({ reef: assembled.reefGroup, islandId: REEF_FRESH_ISLAND_ID, mountedCorals: assembled.mountedCorals })
    }
    const placements = (isReefFresh || kit ? [] : reefPlacementsForViewport(!wideLegacy)).map(placement => ({
      ...placement,
      rockScene: placement.islandKind === 'left' ? rockIslandLeftBase!.scene : rockIslandRightBase!.scene,
      mounts: placement.islandKind === 'left' ? DEFAULT_LEFT_ISLAND_MOUNTS : DEFAULT_RIGHT_ISLAND_MOUNTS,
    }))
    if (!isReefFresh) {
      const rockFootprints = getRockFootprintsForViewport(!wideLegacy)
      bubbleEmitters = placements.map((placement, index) => {
        const footprint = rockFootprints[index]
        return footprint
          ? bubbleEmitterForRockFootprint(footprint)
          : {
              x: placement.position.x,
              y: DEFAULT_AQUARIUM_OPTICS_CONFIG.bubbleEmitterBaseY,
              z: placement.position.z,
            }
      })
      bubbles.visible = bubbleEmitters.length > 0
      bubbleGeometry.setDrawRange(0, bubbleEmitters.length * bubblesPerStream)
    }
    for (const [i, placement] of placements.entries()) {
      const { islandKind, rockScene, mounts, position, uniformScale, foundationHeightScale, yaw } = placement
      const reef = rockScene.clone(true)
      const assembled = assembleCoralsOnRockSockets(reef, coralTemplates, mounts, {
        foundationHeightScale,
        rockDetailMap,
        encrustingFaceSites: wideLegacy ? WIDE_ISLAND_ENCRUSTING_SITES[islandKind] : undefined,
        retainSocketScatter: true,
        paused: paused || document.hidden,
        reducedMotion,
        // AQ-70.6 AC #3: coral fluorescence scales with the fixture's
        // actinic share.
        actinicLevel: evaluateFluorescenceActinicFactor(optics.fixtureWhiteBalance),
      })
      reefControllers.push(assembled)
      // Real caustics on live rock and coral (AQ-14.2 AC #2). Assembly clones
      // the rock/coral materials per island, so each rebuild patches fresh
      // material instances; applyCaustics also guards against double-patching.
      // Fish materials are patched in bindGlbToInhabitant, not here.
      reef.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!(mat instanceof THREE.MeshStandardMaterial)) continue
          const isRock = Boolean(mat.userData.liveRockShader)
          const isCoral = Boolean(mat.userData.coralRawMasks)
          if (!isRock && !isCoral) continue
          applyCaustics(mat, caustics)
        }
      })
      reef.scale.setScalar(uniformScale)
      reef.position.set(position.x, position.y, position.z)
      reef.rotation.y = yaw
      scene.add(reef)
      reefs.push(reef)
      applyEnvironmentMapIntensity(reef, envIntensity.reef, environmentMap?.texture)

      let surfaceCoralObstacles: ReturnType<typeof createSurfaceCoralObstacles>
      try {
        surfaceCoralObstacles = createSurfaceCoralObstacles(
          assembled.instancedMeshes.filter(batch => batch.userData.encrustingFace), `reef-${i}`,
        )
      } catch (error) {
        failReefSetup(`Reef surface coral geometry unavailable: ${String(error)}`)
        return
      }
      const fallback = createRockFallbackObstacles(reef, `reef-${i}`, surfaceCoralObstacles)
      if (fallback.status !== 'ready') {
        // Never keep swimming with incomplete solid geometry, including on
        // resize. Native service links remain available in the failed view.
        failReefSetup(`Reef collision geometry unavailable: ${fallback.reason}`)
        return
      }
      let result: ReturnType<typeof instantiateModularReefHabitat>
      let hostAnchors: ReturnType<typeof mountedAnemoneHosts>
      try {
        hostAnchors = mountedAnemoneHosts(assembled.mountedCorals, `reef-${i}`)
        anemoneCrownZones.push(...mountedAnemoneCrownZones(assembled.mountedCorals))
        const mountedOrigins = snapshotMountedCoralOrigins(assembled.mountedCorals)
        result = instantiateModularReefHabitat(islandKind, uniformScale, position, `reef-${i}`, yaw, mounts, habitat.bounds, mountedOrigins)
      } catch (error) {
        failReefSetup(`Reef habitat geometry unavailable: ${String(error)}`)
        return
      }
      // Keep the calcified coral bases; historical hand-authored rock bands
      // are replaced by bounds of the same current meshes used for rendering.
      habitat.obstacles.push(...fallback.obstacles, ...result.obstacles.filter(obstacle => obstacle.id.startsWith(`reef-${i}-coral-base-`)))
      legacyPerches.set(reef, result.anchors.filter(anchor => anchor.anchor === 'rockPerch'))
      habitat.anchors.push(...result.anchors.filter(anchor => anchor.anchor !== 'hostAnemone' && anchor.anchor !== 'rockPerch'), ...hostAnchors)
      reef.traverse(object => { if (object instanceof THREE.Mesh) hitMeshes.push(object) })
      meshIslands.push({ reef, islandId: `reef-${i}`, mountedCorals: assembled.mountedCorals, surfaceCoralObstacles })
    }
    const authoredReefs = kit ? createNsaReviewReef(kit.scene)
      : wideLegacy && centerArchBase ? [{ reef: createCenterArch(centerArchBase.scene), islandId: 'reef-center-arch', mounts: CENTER_ARCH_MOUNTS }] : []
    for (const { reef, islandId, mounts } of authoredReefs) {
      authoredReefPlacements.push(reef)
      const encrustingFaceSites = kit ? NSA_ENCRUSTING_FACE_SITES[islandId] : undefined
      if (!kit) legacyPerches.set(reef, centerArchPerchHints(reef))
      const controller = assembleCoralsOnRockSockets(reef, coralTemplates, mounts, {
        paused: paused || document.hidden,
        reducedMotion,
        actinicLevel: evaluateFluorescenceActinicFactor(optics.fixtureWhiteBalance),
        preserveAuthoredRock: true,
        includeScatter: Boolean(encrustingFaceSites),
        encrustingFaceSites,
      })
      reefControllers.push(controller)
      reef.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          if (material instanceof THREE.MeshStandardMaterial) {
            applyCaustics(material, caustics)
          }
        }
        hitMeshes.push(node)
      })
      scene.add(reef)
      reefs.push(reef)
      applyEnvironmentMapIntensity(reef, envIntensity.reef, environmentMap?.texture)
      let surfaceCoralObstacles: ReturnType<typeof createSurfaceCoralObstacles>
      try {
        habitat.anchors.push(...mountedAnemoneHosts(controller.mountedCorals, islandId))
        anemoneCrownZones.push(...mountedAnemoneCrownZones(controller.mountedCorals))
        surfaceCoralObstacles = createSurfaceCoralObstacles(controller.instancedMeshes, islandId)
      } catch (error) {
        failReefSetup(`Reef module ${islandId} habitat geometry unavailable: ${String(error)}`)
        return
      }
      const fallback = createRockFallbackObstacles(reef, islandId, surfaceCoralObstacles)
      if (fallback.status !== 'ready') {
        failReefSetup(`Reef module ${islandId} collision geometry unavailable: ${fallback.reason}`)
        return
      }
      const coralFallback = createMountedCoralFallbackObstacles(controller.mountedCorals, islandId)
      if (coralFallback.status !== 'ready') {
        failReefSetup(`Reef module ${islandId} coral bounds unavailable: ${coralFallback.reason}`)
        return
      }
      habitat.obstacles.push(...fallback.obstacles, ...coralFallback.obstacles)
      meshIslands.push({ reef, islandId, mountedCorals: controller.mountedCorals, surfaceCoralObstacles })
    }
    const rubbleSource = isReefFresh ? undefined : kit ? kit.scene.getObjectByName('reef-nsa-rubble-talus') : rubbleTalusBase?.scene
    if (rubbleSource) {
      const rubble = createRubbleTalusGroundingAprons(rubbleSource, kit ? width < 600 : !wideLegacy, Boolean(kit))
      rubbleTalusPlacement = rubble
      rubble.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          if (material instanceof THREE.MeshStandardMaterial) {
            if (!kit) applyLiveRockMaterial(material, rockDetailMap)
            applyCaustics(material, caustics)
          }
        }
      })
      scene.add(rubble)
      reefs.push(rubble)
      applyEnvironmentMapIntensity(rubble, envIntensity.reef, environmentMap?.texture)
    }
    hitMeshes.push(sand)
    syncWallHeaterObstacle()
    // Mesh routing builds after first paint (~1 s per island on the main
    // thread) and activates only for this generation. Any failure keeps the
    // existing AABB routing; nothing below depends on the mesh being ready.
    createReefMeshNavigation(meshIslands).then(result => {
      if (disposed || generation !== meshNavigationGeneration) return
      if (result.status === 'ready') {
        const baseMesh = result.meshNavigation
        const wrappedSpecies = baseMesh.queryCapsuleForSpecies
          ? Object.fromEntries(
              Object.entries(baseMesh.queryCapsuleForSpecies).map(([speciesId, query]) => [
                speciesId,
                wrapCapsuleQueryWithWallHeater(query),
              ]),
            )
          : undefined
        const wrappedMesh = {
          ...baseMesh,
          queryCapsule: baseMesh.queryCapsule ? wrapCapsuleQueryWithWallHeater(baseMesh.queryCapsule) : undefined,
          queryCapsuleForSpecies: wrappedSpecies,
        }
        habitat.meshNavigation = wrappedMesh
        readyMeshIslandIds = new Set(result.diagnostics.islands.map(island => island.islandId))
        if (isReefFresh && wrappedMesh.queryCapsule) {
          habitat.anchors.push(...createReefFreshHabitatAnchors(
            meshIslands,
            habitat.bounds,
            habitat.maxAbsXAtDepth,
            wrappedMesh.queryCapsule,
            width < 600,
            wrappedMesh.queryCapsuleForSpecies,
          ))
          if (gpu && !isRioNegroMode()) {
            habitat.anchors.push(...reefFreshGrouperShadeAnchors(habitat, keyLight.position, keyLight.target.position))
          }
        } else if (kit && wrappedMesh.queryCapsule) {
          habitat.anchors.push(...createNsaHabitatAnchors(meshIslands, habitat.bounds, habitat.maxAbsXAtDepth, wrappedMesh.queryCapsule))
        } else if (wrappedMesh.queryCapsule) {
          for (const [reef, hints] of legacyPerches) {
            habitat.anchors.push(...measureRockPerches(reef, hints, habitat.bounds, habitat.maxAbsXAtDepth, wrappedMesh.queryCapsule))
          }
        }
        // Relocate any fish or schoolmate that drifted into a coral envelope
        // during the brief AABB window before the async mesh collider resolved.
        const meshCheck = (candidate: SwimmingFish['position']) =>
          isSafeFishPosition(candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, habitat.bounds, [], habitat.maxAbsXAtDepth)
          && wrappedMesh.queryCapsule!(
            candidate,
            candidate,
            MESH_NAVIGATION_COLLISION_RADIUS_M,
            { ...wrappedMesh.movementBudget },
          ).status === 'clear'
        // Fixed cave residents are validated at their authored residence and
        // must never enter the generic open-water relocation search.
        const allInhabitants = [...fish, ...schoolmates].filter(item => item.service.fishId !== SNOWFLAKE_MORAY_EEL_ID && !isGardenEelSpecies(item.service.fishId))
        const occupiedForRelocation: Array<{ position: SwimmingFish['position']; clearance: number; bodyRadiusM?: number }> = []
        for (const item of allInhabitants) {
          if (isSafeCurrentInhabitantPosition(item)) {
            occupiedForRelocation.push({ position: item.motion.position, clearance: item.motion.clearance, bodyRadiusM: fishBodyRadiusM(item.service.fishId) })
          }
        }
        for (const item of allInhabitants) {
          if (isSafeCurrentInhabitantPosition(item)) continue
          const relocationBounds = isInvertebrateSpecies(item.service.fishId)
            ? {
                min: habitat.bounds.min,
                max: {
                  ...habitat.bounds.max,
                  z: Math.min(habitat.bounds.max.z, INVERTEBRATE_MAX_SAND_Z + item.motion.clearance),
                },
              }
            : habitat.bounds
          const relocated = findSafeFishSpawn(
            item.motion.position,
            relocationBounds,
            habitat.obstacles,
            item.motion.clearance,
            occupiedForRelocation,
            meshCheck,
            fishBodyRadiusM(item.service.fishId),
            evaluateTieredVerticalDepthRange(item.service.fishId, relocationBounds, item.motion.clearance)?.worldYRange,
            habitat.maxAbsXAtDepth,
          )
          if (relocated) {
            item.motion.position = relocated
            item.motion.route = []
            item.motion.speed = 0
            applyInhabitantRootTransform(item)
            occupiedForRelocation.push({ position: relocated, clearance: item.motion.clearance, bodyRadiusM: fishBodyRadiusM(item.service.fishId) })
          }
        }
        console.info('Mesh navigation ready', result.diagnostics)
        refreshCleaningStationAnchors()
        if (services.some(service => service.fishId === SNOWFLAKE_MORAY_EEL_ID)) {
          const reconciled = reconcileFish()
          if (reconciled !== undefined) status(fishSceneStatus(!reconciled))
        }
      } else {
        console.warn('Mesh navigation unavailable; staying on AABB routing', result.reason, result.diagnostics)
      }
      meshNavigationSettledGeneration = generation
      settleLookDevReadiness()
    }).catch(error => {
      if (disposed || generation !== meshNavigationGeneration) return
      console.warn('Mesh navigation build failed; staying on AABB routing', error)
      meshNavigationSettledGeneration = generation
      settleLookDevReadiness()
    })
  }
  function retireLookDevTextures(serviceId: string) {
    if (lookDevConfig) {
      const prefix = `thumbnail:${serviceId}:`
      for (const key of [...lookDevCurrentAssets]) if (key.startsWith(prefix)) {
        lookDevCurrentAssets.delete(key)
        lookDevPendingAssets.delete(key)
        lookDevFailedAssets.delete(key)
      }
    }
  }
  function disposeInhabitant(item: Inhabitant) {
    retireLookDevTextures(item.service.id)
    try { item.motion.extensions.dispose() } catch (error) { console.error('Fish extension cleanup failed', error) }
    item.flex?.dispose(); item.flex = undefined
    scene.remove(item.root); item.clipPlayer?.dispose()
    const skeletons = new Set<THREE.Skeleton>()
    item.root.traverse(object => { if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton) })
    skeletons.forEach(skeleton => skeleton.dispose())
    if (item.artwork) {
      ownedSprites.delete(item.artwork); spriteMasks.delete(item.artwork); disposeTree(item.artwork, environmentMap?.texture)
    }
    if (item.burrowCollar) {
      scene.remove(item.burrowCollar)
      item.burrowCollar.geometry.dispose()
      if (item.burrowCollar.material instanceof THREE.Material) item.burrowCollar.material.dispose()
      item.burrowCollar = undefined
    }
    item.anchor?.removeAttribute('data-artwork-error')
  }
  // Bind a loaded GLB to an inhabitant: clone, scale, env intensity, and the
  // clip player + turning rig + body flex. Shared with the lazy-load
  // sprite-to-GLB swap below, so the two paths can never drift apart.
  function bindGlbToInhabitant(item: Inhabitant, base: GLTF) {
    const model = clone(base.scene)
    const visualId = effectiveVisualSpeciesId(item)
    const behaviorId = effectiveBehaviorSpeciesId(item)
    const isFreshwater = Boolean(item.presentationSpeciesId)
    const fallbackModel = gpu || isFreshwater ? undefined : webglFallbackModels[visualId]
    const targetScale = item.presentationSpeciesId
      ? rioNegroFishModelScale(item.presentationSpeciesId)
      : (fallbackModel ? fishRenderLength(visualId) / fallbackModel.swimAxisLength : fishModelScale(visualId))
    model.scale.setScalar(targetScale)
    applyEnvironmentMapIntensity(model, envIntensity.fish, environmentMap?.texture)
    // Only service fish get a serviceId on their meshes (AQ-41 AC #4 / AQ-13):
    // schoolmates must never be pickable, so their meshes stay anonymous.
    model.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      if (!item.schoolmate) object.userData.serviceId = item.service.id
      // On WebGPU, swimming fish project smooth 60 Hz analytical soft shadows onto
      // the sand bed (`WEBGPU_FISH_SHADOW_SLOTS`), letting the 2048x2048 VSM shadow
      // map stay static for live rock and tall SPS corals without per-frame spikes
      // (`AQ-182`). WebGL keeps per-fish VSM shadow casting untouched.
      object.castShadow = !gpu
    })
    item.root.add(model); item.lodModel = model; item.lod = 0
    const caveResident = !isFreshwater && item.service.fishId === SNOWFLAKE_MORAY_EEL_ID
    const gardenEel = !isFreshwater && isGardenEelSpecies(item.service.fishId)
    if (caveResident || gardenEel) {
      const head = model.getObjectByName('head')
      if (caveResident && !(head instanceof THREE.Bone)) {
        throw new Error('The snowflake moray asset is missing its authored head bone.')
      }
      if (head instanceof THREE.Bone) item.headBone = head
    }
    // The player restores the clean clip pose before every turning overlay.
    if (base.animations.length === 1) {
      try {
        const clip = base.animations[0]!
        const initialClipTime = lookDevConfig
          ? (clip.duration > 0 ? lookDevTimeSeconds % clip.duration : 0)
          : (seedForId(item.service.id) % 1500) / 1000
        const rig = !caveResident && !gardenEel && (isFreshwater || !isInvertebrateSpecies(item.service.fishId))
          ? bindFishTurningRig(model, behaviorId) : undefined
        if (rig) rig.pectoralStroke = gpu?.bindPectorals(visualId, model, rig)
          ?? bindSharedFishGait(behaviorId, rig)
        item.clipPlayer = createFishClipPlayer(model, clip, initialClipTime)
        if (rig) {
          item.turningRig = rig
          rig.pectoralStroke?.afterClip?.(item.motion.speed, false, 0)
          rig.pectoralStroke?.seek(lookDevConfig ? lookDevTimeSeconds : initialClipTime)
          try {
            const flexSeed = lookDevConfig ? `${lookDevConfig.seed}:${item.service.id}` : item.service.id
            item.flex = bindFishFlexToModel(model, behaviorId, seedForId(flexSeed), gpu ? clip : undefined)
            if (lookDevConfig) item.flex?.seek(lookDevTimeSeconds)
          } catch (error) {
            console.warn('Fish body flex unavailable; retaining bone-only animation', visualId, error)
          }
        }
      } catch (error) {
        item.clipPlayer?.dispose(); item.clipPlayer = undefined
        console.warn('Fish animation unsupported; retaining static service fish', visualId, error)
      }
    } else console.warn('Fish animation requires one clip; retaining static service fish', visualId)
    if (gpu && !isFreshwater && !isRioNegroMode() && item.clipPlayer) {
      item.display = bindWebGPUSpeciesDisplay(visualId, model, seedForId(item.service.id))
    }
    // AQ-70.6 AC #1 / AQ-70.8 AC #3: the shared cellular caustic chunk is
    // applied after flex binding (flex replaces onBeforeCompile, so the
    // caustics patch must chain on top of it), with the skinned hook so the
    // pattern stays fixed in world space while the fish swims through it.
    // Fish also cast shadows onto the sand and rock now.
    model.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      const mats = Array.isArray(object.material) ? object.material : [object.material]
      const nextMats = item.gardenEel ? mats.map(m => (m instanceof THREE.Material ? m.clone() : m)) : mats
      if (item.gardenEel) object.material = Array.isArray(object.material) ? nextMats : nextMats[0]
      for (const mat of nextMats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          applyCaustics(mat, caustics, { skinned: true })
          if (item.display?.camouflage) setSurfaceInputs(mat, { fishCamouflage: item.display.camouflage })
          if (item.gardenEel) {
            const sandClipY = item.gardenEel.burrow.sandY - 0.006
            mat.userData.gardenEelSandY = sandClipY
            if (!gpu && gl) {
              gl.localClippingEnabled = true
              mat.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -sandClipY)]
            }
          }
        }
      }
    })
    gpu?.prepare(model)
  }
  // Build the thumbnail sprite for an inhabitant with no GLB yet (the
  // no-GLB fallback, stored as `item.artwork`, upgraded to the GLB by
  // `swapFallbackToGlb` when the lazy load lands). There is no distance
  // sprite tier any more: the LOD2 far-fish sprite swap was removed
  // 2026-11-09 at Ryan's direction, so this is the only sprite path left.
  function buildSprite(item: Inhabitant) {
    const species = (item.presentationSpeciesId ? getRioNegroSpeciesById(item.presentationSpeciesId) : undefined) ?? getFishById(item.service.fishId)!
    const spriteScale = item.presentationSpeciesId
      ? rioNegroFishRenderLength(item.presentationSpeciesId) / (SPRITE_PLANE_WIDTH * 0.85)
      : fishSpriteScale(item.service.fishId)
    const textureKey = `thumbnail:${item.service.id}:${++lookDevTextureRequestId}`
    beginLookDevAsset(textureKey)
    // No-fit fallback retains old resources, but callbacks for a removed or
    // replaced service must not rewrite its React-owned current native link.
    const acceptsArtworkCallback = () => !disposed && !failed && ownedSprites.has(sprite)
      && (item.schoolmate || services.some(next => next.id === item.service.id && next.fishId === item.service.fishId))
    const texture = new THREE.TextureLoader().load(species.thumbnail, loadedTexture => {
      finishLookDevAsset(textureKey)
      if (!acceptsArtworkCallback()) return
      const image = loadedTexture.image as HTMLImageElement
      const imageWidth = image.naturalWidth, imageHeight = image.naturalHeight
      if (Number.isFinite(imageWidth) && Number.isFinite(imageHeight) && imageWidth > 0 && imageHeight > 0) {
        sprite.scale.set(spriteScale, spriteScale * (SPRITE_PLANE_WIDTH / .62) * (imageHeight / imageWidth), 1)
        sprite.visible = true
      }
      try { spriteMasks.set(sprite, { texture: loadedTexture, pixels: readArtworkAlpha(image) }) }
      catch (error) { console.warn('Fish artwork alpha unavailable', error) }
      if (!document.hidden) render(0, true)
    }, undefined, error => {
      finishLookDevAsset(textureKey, true)
      if (!acceptsArtworkCallback()) return
      item.artworkUnavailable = true
      handleArtworkTextureFailure(sprite, texture, hitMeshes, spriteMasks, item.anchor)
      sprite.material.map = null // the failure handler already disposed this owned texture
      refreshFishLink(item, item.service, item.anchor)
      console.warn('Fish thumbnail failed to load; native service label remains available', species.thumbnail, error)
      if (!document.hidden) render(0, true)
    }); texture.colorSpace = THREE.SRGBColorSpace
    // Keep the 2D fallback quad hidden until its alpha-masked WebP actually decodes
    // (AQ-116): Three.js initializes pending TextureLoader maps with an opaque 1x1
    // black pixel (alpha 255 > alphaTest 0.2), which otherwise flashed as a dark-blue
    // rectangular bounding-box card while lazy 3D fish GLBs hydrated. Also mark it as
    // a shaft non-occluder so RaymarchedShaftPass's depth override never punches a
    // rectangular cutout through volumetric god rays.
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(SPRITE_PLANE_WIDTH, .62), new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: .2, depthWrite: false, side: THREE.DoubleSide }))
    sprite.visible = false
    sprite.castShadow = false
    sprite.userData.shaftNonOccluder = true
    sprite.scale.set(spriteScale, spriteScale, 1)
    if (!item.schoolmate) sprite.userData.serviceId = item.service.id
    item.root.add(sprite); ownedSprites.add(sprite)
    spriteMasks.set(sprite, { texture }) // pending/failed masks never claim opaque pixels
    return sprite
  }
  // Upgrade a thumbnail-fallback inhabitant to its GLB in place when the
  // background lazy load lands: same position, yaw, motion, anchor, and
  // service link — only the artwork changes. A failed swap keeps the sprite.
  function swapFallbackToGlb(item: Inhabitant) {
    const base = modelBases.get(effectiveVisualSpeciesId(item))
    if (!base || !item.fallback || disposed || failed) return
    const sprite = item.artwork
    try {
      if (sprite) {
        retireLookDevTextures(item.service.id)
        item.root.remove(sprite)
        ownedSprites.delete(sprite); spriteMasks.delete(sprite); disposeTree(sprite, environmentMap?.texture)
        item.artwork = undefined
      }
      bindGlbToInhabitant(item, base)
      // The preview compresses and mirrors X to fake yaw. On a 3D fish X
      // is body thickness, and the model already has its own uniform scale.
      item.root.scale.x = 1
      item.fallback = false
      refreshFishLink(item, item.service, item.anchor)
      rebuildHitMeshes()
      if (!document.hidden) render(0, true)
    } catch (error) {
      console.warn('Fish GLB swap failed; keeping thumbnail fallback', item.service.fishId, error)
    }
  }
  function syncTerritoryZones() {
    const zoneMap = territoryZoningEnabled ? resolveCategoryTerritoryMap(services) : undefined
    const leadSectors = new Map<string, -1 | 0 | 1>()
    for (const item of fish) {
      const sector = zoneMap
        ? resolveServiceTerritorySector(item.service, zoneMap, territoryZoningEnabled)
        : undefined
      item.motion.preferredTerritorySector = sector
      if (sector !== undefined) leadSectors.set(item.service.id, sector)
    }
    for (const mate of schoolmates) {
      const sep = mate.service.id.indexOf('::schoolmate-')
      const leadId = sep >= 0 ? mate.service.id.slice(0, sep) : mate.service.id
      mate.motion.preferredTerritorySector = territoryZoningEnabled ? leadSectors.get(leadId) : undefined
    }
  }
  function disposePistolMounds() {
    for (const mound of pistolMounds.values()) {
      scene.remove(mound)
      disposeTree(mound, environmentMap?.texture)
    }
    pistolMounds.clear()
  }
  function syncPistolBurrows() {
    if (isRioNegroMode()) {
      disposePistolMounds()
      pistolSymbiosis.dispose()
      pistolSandPuffs.sync(pistolSymbiosis.getSandPuffParticles())
      return
    }
    const shrimpIds = fish
      .filter(item => item.service.fishId === PISTOL_SHRIMP_SPECIES_ID && !predation.isEaten(item.service.id))
      .map(item => item.service.id)
    const isNarrow = isNarrowPortraitStage(width, height)
    const footprints = contactFootprints ?? getRockFootprintsForViewport(isNarrow)
    const sites = pistolSymbiosis.syncBurrows(
      shrimpIds,
      isNarrow,
      footprints,
      habitat.bounds,
      (x, z) => evaluateAragoniteSandWorldY(x, z, isNarrow, contactFootprints),
    )
    for (const [id, mound] of [...pistolMounds.entries()]) {
      if (!sites.has(id)) {
        scene.remove(mound)
        disposeTree(mound, environmentMap?.texture)
        pistolMounds.delete(id)
      }
    }
    for (const [id, site] of sites.entries()) {
      let mound = pistolMounds.get(id)
      if (!mound) {
        mound = createPistolBurrowMoundMesh()
        mound.traverse(obj => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            applyCaustics(obj.material, caustics, {
              threshold: optics.causticSandThreshold,
              scaleA: 0.235,
              scaleB: 0.49,
              maxAdd: lighting?.sand.maxAdd ?? 2.35,
              darkening: lighting?.sand.darkening ?? 0.72,
            })
          }
        })
        applyEnvironmentMapIntensity(mound, envIntensity.sand, environmentMap?.texture)
        gpu?.prepare(mound)
        scene.add(mound)
        pistolMounds.set(id, mound)
      }
      mound.position.set(site.x, site.sandY, site.z)
      mound.rotation.set(0, site.facingYaw, 0)
    }
    if (sites.size > 0) {
      const swimmers = [...fish, ...schoolmates].filter(item => !predation.isEaten(item.service.id))
      const initOverrides = pistolSymbiosis.step(
        0,
        swimmers.map(item => ({
          id: item.service.id,
          speciesId: item.service.fishId,
          position: item.motion.position,
          yaw: item.motion.yaw,
          speed: item.motion.speed,
          stopped: false,
          startled: item.motion.startleSeconds > 0,
        })),
        {
          paused: true,
          reducedMotion: Boolean(reducedMotionQuery?.matches),
          flowDirectionX: -1,
          sandHeightAt: (x, z) => evaluateAragoniteSandWorldY(x, z, isNarrow, contactFootprints),
        },
      )
      for (const [actorId, override] of initOverrides) {
        const target = swimmers.find(item => item.service.id === actorId)
        if (!target) continue
        target.motion.position = { ...override.position }
        target.motion.yaw = override.yaw
        target.motion.pitch = override.pitch
        target.motion.bank = override.bank
        target.motion.speed = override.speed
        target.motion.behavior = { ...target.motion.behavior, state: override.behaviorState }
        applyInhabitantRootTransform(target)
        target.root.updateMatrix()
        target.root.updateMatrixWorld()
      }
    }
    pistolSandPuffs.sync(pistolSymbiosis.getSandPuffParticles())
  }
  function syncHawkfishPerches() {
    if (isRioNegroMode()) {
      hawkfishPerch.dispose()
      return
    }
    const hawkIds = fish
      .filter(item => item.service.fishId === LONGNOSE_HAWKFISH_SPECIES_ID && !predation.isEaten(item.service.id))
      .map(item => item.service.id)
    const isNarrow = isNarrowPortraitStage(width, height)
    hawkfishPerch.syncHawks(hawkIds, isNarrow, habitat.bounds)
    if (hawkIds.length > 0) {
      const swimmers = [...fish, ...schoolmates].filter(item => !predation.isEaten(item.service.id))
      const initOverrides = hawkfishPerch.step(
        0,
        swimmers.map(item => ({
          id: item.service.id,
          speciesId: item.service.fishId,
          position: item.motion.position,
          yaw: item.motion.yaw,
          speed: item.motion.speed,
          stopped: false,
          startled: item.motion.startleSeconds > 0,
        })),
        { paused: true, reducedMotion: Boolean(reducedMotionQuery?.matches) },
      )
      for (const [actorId, override] of initOverrides) {
        const target = swimmers.find(item => item.service.id === actorId)
        if (!target) continue
        target.motion.position = { ...override.position }
        target.motion.yaw = override.yaw
        target.motion.pitch = override.pitch
        target.motion.bank = override.bank
        target.motion.speed = override.speed
        target.motion.behavior = { ...target.motion.behavior, state: override.behaviorState }
        applyInhabitantRootTransform(target)
        target.root.updateMatrix()
        target.root.updateMatrixWorld()
      }
    }
  }

  function removeFish() { fish.forEach(disposeInhabitant); fish = []; schoolmates.forEach(disposeInhabitant); schoolmates = []; disposePistolMounds(); pistolSymbiosis.dispose(); rioNegroBehaviors.reset(); rioNegroPostures = new Map(); pistolSandPuffs.sync(pistolSymbiosis.getSandPuffParticles()); hawkfishPerch.dispose() }
  function rebuildHitMeshes() {
    hitMeshes.length = 0
    reefMeshes.length = 0
    reefMeshTriangleCount = 0
    fishMeshes.length = 0
    ambientMeshes.clear()
    reefs.forEach(reef => reef.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      if (object.userData.reefFreshTightBounds) return
      reefMeshes.push(object)
      const g = object.geometry
      reefMeshTriangleCount += g.index ? g.index.count / 3 : (g.getAttribute('position')?.count ?? 0) / 3
    }))
    reefMeshes.push(sand)
    fish.forEach(item => item.root.traverse(object => { if (object instanceof THREE.Mesh) fishMeshes.push(object) }))
    schoolmates.forEach(item => item.root.traverse(object => { if (object instanceof THREE.Mesh) { fishMeshes.push(object); ambientMeshes.add(object) } }))
    hitMeshes.push(...fishMeshes, ...reefMeshes)
  }
  type FishSpawn = { species: NonNullable<ReturnType<typeof getFishById>>; presentationSpeciesId?: RioNegroSpeciesId; clearance: number; position: SwimmingFish['position']; yaw: number; residence?: MorayResidence; burrowSite?: GardenEelBurrowSite }
  function createInhabitant(service: ServiceConfig, spawn: FishSpawn, anchor?: HTMLAnchorElement, schoolmate = false): Inhabitant {
    const { clearance, position, yaw, presentationSpeciesId } = spawn
    const visualId = presentationSpeciesId ?? service.fishId
    const behaviorId = (presentationSpeciesId ? getRioNegroSpeciesById(presentationSpeciesId)?.behaviorProxySpeciesId : undefined) ?? service.fishId
    const root = new THREE.Group(), base = modelBases.get(visualId), fallback = !base
    const caveResident = !presentationSpeciesId && service.fishId === SNOWFLAKE_MORAY_EEL_ID
    if (caveResident && (!base || !spawn.residence || !hasAuthoredSnowflakeMorayModel(base))) {
      throw new Error('The snowflake moray requires its authored GLB and measured right-cave residence.')
    }
    const motion = createSwimmingFish(service.id, behaviorId, position, clearance, fishExtensions, { initialYaw: yaw, collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M })
    const gardenEel = !presentationSpeciesId && spawn.burrowSite ? createGardenEelState(service.id, spawn.burrowSite) : undefined
    const burrowCollar = !presentationSpeciesId && spawn.burrowSite ? createGardenEelBurrowCollar(spawn.burrowSite) : undefined
    const item: Inhabitant = { service, presentationSpeciesId, root, motion, anchor, visible: false, fallback, releasedFocus: false, schoolmate, lod: 0, gardenEel, burrowCollar }
    try {
      if (base) bindGlbToInhabitant(item, base)
      else if (!caveResident) item.artwork = buildSprite(item)
      applyInhabitantRootTransform(item)
      // Schoolmates are never pickable (AQ-41 AC #4 / AQ-13): only service
      // fish get a serviceId on their meshes, so picking can never resolve a
      // click or a focus target to a schoolmate. Their meshes still join
      // hitMeshes for honest occlusion of the fish behind them.
      if (!schoolmate) root.traverse(object => { if (object instanceof THREE.Mesh) object.userData.serviceId = service.id })
      scene.add(root)
      if (burrowCollar) scene.add(burrowCollar)
      return item
    } catch (error) { disposeInhabitant(item); throw error }
  }
  /**
   * Reconciles the visual-only schoolmates with the current service list
   * (AQ-41, AQ-64): a chromis service keeps 5 schoolmates (6 total), an
   * anthias service 3 (4 total). Mates are retained across service updates
   * when their lead fish and species are unchanged, so other fishes' swimming
   * state is never reset; a mate is re-spawned only when its lead is new,
   * its species changed, or its current position is no longer safe in the
   * (possibly resized) habitat. A mate that cannot find a safe spawn is
   * skipped fail-soft — it never fails the whole scene the way a service
   * fish's missing spawn does. Mates cluster around their lead fish's current
   * position with deterministic per-instance offsets (school-population.ts);
   * no schoolCenter anchor is invented — the runtime habitat emits only
   * grazingSurface anchors.
   */
  function reconcileSchoolmates(
    nextServices: readonly ServiceConfig[],
    occupied: Array<{ position: SwimmingFish['position']; clearance: number; bodyRadiusM?: number }>,
    meshSpawnCheck: ((candidate: SwimmingFish['position']) => boolean) | undefined,
    spawns: Map<string, FishSpawn>,
  ) {
    const currentMates = new Map(schoolmates.map(item => [item.service.id, item]))
    const nextMates: Inhabitant[] = []
    if (isRioNegroMode()) {
      const rnMap = mapServicesToRioNegroSpecies(nextServices)
      const companions = resolveRioNegroAmbientCompanions(rnMap)
      for (const comp of companions) {
        const existing = currentMates.get(comp.id)
        if (existing && existing.presentationSpeciesId === comp.speciesId && isSafeCurrentInhabitantPosition(existing)) {
          nextMates.push(existing)
          occupied.push({
            position: existing.motion.position,
            clearance: existing.motion.clearance,
            bodyRadiusM: fishBodyRadiusM(effectiveBehaviorSpeciesId(existing)),
          })
          continue
        }
        const rnSpecies = getRioNegroSpeciesById(comp.speciesId)
        if (!rnSpecies) continue
        const behaviorId = rnSpecies.behaviorProxySpeciesId
        const proxySpecies = getFishById(behaviorId)
        if (!proxySpecies) continue
        const clearance = fishClearanceRadius(behaviorId)
        const worldYRange = evaluateRioNegroWorldYRange(comp.speciesId, habitat.bounds, clearance)
        const { position: preferred, yawJitter } = evaluateRioNegroCompanionPreferredPosition({
          speciesId: comp.speciesId,
          seedHash: seedForId(comp.id),
          sectorBias: comp.sectorBias,
          bounds: habitat.bounds,
          worldYRange,
        })
        const position = findSafeFishSpawn(
          preferred,
          habitat.bounds,
          habitat.obstacles,
          clearance,
          occupied,
          undefined,
          fishBodyRadiusM(behaviorId),
          worldYRange,
          habitat.maxAbsXAtDepth,
          true,
        )
        if (!position) continue
        const preferredYaw = initialSwimYaw(position.x, yawJitter)
        const yaw = findSafeFishHeading(position, preferredYaw, habitat.bounds, habitat.obstacles, clearance, habitat.maxAbsXAtDepth)
        if (yaw === undefined) continue
        nextMates.push(createInhabitant(
          { id: comp.id, name: '', url: '', fishId: behaviorId, isExample: false },
          { species: proxySpecies, presentationSpeciesId: comp.speciesId, clearance, position, yaw },
          undefined,
          true,
        ))
        occupied.push({ position, clearance, bodyRadiusM: fishBodyRadiusM(behaviorId) })
      }
      for (const old of schoolmates) if (!nextMates.includes(old)) disposeInhabitant(old)
      schoolmates = [...nextMates]
      return
    }
    const tankWidth = habitat.bounds.max.x - habitat.bounds.min.x
    const leadPosition = new Map<string, SwimmingFish['position']>()
    for (const service of nextServices) {
      const retained = fish.find(item => item.service.id === service.id)
      if (retained?.service.fishId === service.fishId) leadPosition.set(service.id, { ...retained.motion.position })
      else if (spawns.get(service.id)) leadPosition.set(service.id, { ...spawns.get(service.id)!.position })
    }
    for (const mate of resolveSchoolPopulation(nextServices)) {
      const lead = leadPosition.get(mate.serviceId)
      if (!lead) continue
      const existing = currentMates.get(mate.id)
      if (existing && existing.service.fishId === mate.speciesId
        && isSafeCurrentInhabitantPosition(existing)) {
        nextMates.push(existing)
        occupied.push({ position: existing.motion.position, clearance: existing.motion.clearance, bodyRadiusM: fishBodyRadiusM(existing.service.fishId) })
        continue
      }
      const species = getFishById(mate.speciesId)!
      const clearance = fishClearanceRadius(mate.speciesId)
      const offset = schoolmateSpawnOffset(mate.id, mate.speciesId, tankWidth, mate.index, SCHOOL_TOTAL_COUNT[mate.speciesId] - 1)
      const preferred = { x: lead.x + offset.x, y: lead.y + offset.y, z: lead.z + offset.z }
      const position = findSafeFishSpawn(preferred, habitat.bounds, habitat.obstacles, clearance, occupied, meshSpawnCheck, fishBodyRadiusM(mate.speciesId), evaluateTieredVerticalDepthRange(mate.speciesId, habitat.bounds, clearance)?.worldYRange, habitat.maxAbsXAtDepth, !habitat.archOpening)
      if (!position) continue
      const yaw = findSafeFishHeading(position, Math.atan2(offset.x, offset.z), habitat.bounds, habitat.obstacles, clearance, habitat.maxAbsXAtDepth)
      if (yaw === undefined) continue
      nextMates.push(createInhabitant(
        { id: mate.id, name: '', url: '', fishId: mate.speciesId, isExample: false },
        { species, clearance, position, yaw },
        undefined,
        true,
      ))
      occupied.push({ position, clearance, bodyRadiusM: fishBodyRadiusM(mate.speciesId) })
    }
    // Visual-only Spotted garden eel colony companions on open foreground aragonite sand (AQ-170)
    const gardenEelCompanions = resolveGardenEelColonyCompanions(nextServices)
    if (gardenEelCompanions.length > 0) {
      const narrow = isNarrowPortraitStage(width, height)
      const serviceEelCount = nextServices.filter(service => service.fishId === SPOTTED_GARDEN_EEL_ID).length
      const allBurrows = resolveGardenEelBurrowSites(serviceEelCount + gardenEelCompanions.length, narrow, contactFootprints, habitat.bounds)
      const companionBurrows = allBurrows.slice(serviceEelCount)
      const eelSpecies = getFishById(SPOTTED_GARDEN_EEL_ID)!
      const eelClearance = fishClearanceRadius(SPOTTED_GARDEN_EEL_ID)
      gardenEelCompanions.forEach((companion, idx) => {
        const burrowSite = companionBurrows[idx]
        if (!burrowSite) return
        const existing = currentMates.get(companion.id)
        if (existing && existing.gardenEel && isSafeCurrentInhabitantPosition(existing)) {
          nextMates.push(existing)
          return
        }
        nextMates.push(createInhabitant(
          { id: companion.id, name: '', url: '', fishId: SPOTTED_GARDEN_EEL_ID, isExample: false },
          {
            species: eelSpecies,
            clearance: eelClearance,
            position: { x: burrowSite.x, y: burrowSite.sandY + 0.45, z: burrowSite.z },
            yaw: burrowSite.facingYaw,
            burrowSite,
          },
          undefined,
          true,
        ))
      })
    }
    for (const old of schoolmates) if (!nextMates.includes(old)) disposeInhabitant(old)
    schoolmates = [...nextMates]
  }
  function reconcileFish(): boolean | undefined {
    if (!loaded || disposed || failed) return undefined
    const anchors = new Map(Array.from(overlay.querySelectorAll<HTMLAnchorElement>('a[data-service-id]')).map(anchor => [anchor.dataset.serviceId!, anchor]))
    const rioNegroActive = isRioNegroMode()
    const configuredServices = services.filter(service => getFishById(service.fishId))
    const rnServiceMap = rioNegroActive ? mapServicesToRioNegroSpecies(configuredServices) : undefined
    // Dispose any retained fish whose presentation species changed across habitat or roster edits
    if (fish.some(item => item.presentationSpeciesId !== rnServiceMap?.get(item.service.id))) {
      const keep: Inhabitant[] = []
      for (const item of fish) {
        if (item.presentationSpeciesId !== rnServiceMap?.get(item.service.id)) disposeInhabitant(item)
        else keep.push(item)
      }
      fish = keep
    }
    const current = new Map(fish.map(item => [item.service.id, item]))
    const morayServiceCount = rioNegroActive ? 0 : configuredServices.filter(service => service.fishId === SNOWFLAKE_MORAY_EEL_ID).length
    const morayResidence = !rioNegroActive && morayServiceCount === 1 ? currentMorayResidence() : undefined
    const nextServices = rioNegroActive
      ? configuredServices
      : configuredServices.filter(service => service.fishId !== SNOWFLAKE_MORAY_EEL_ID || Boolean(morayResidence))
    const spawnOrderKey = (id: string) => lookDevConfig ? `${lookDevConfig.seed}:${id}` : id
    const horizontalSlots = fishSpawnSlotsForServices(nextServices)
    const spawns = new Map<string, FishSpawn>()
    const occupied: Array<{ position: SwimmingFish['position']; clearance: number; bodyRadiusM?: number }> = nextServices.flatMap(next => {
      const retained = current.get(next.id)
      const targetPresentation = rnServiceMap?.get(next.id)
      return retained?.service.fishId === next.fishId && retained.presentationSpeciesId === targetPresentation
        ? [{ position: retained.motion.position, clearance: retained.motion.clearance, bodyRadiusM: fishBodyRadiusM(effectiveBehaviorSpeciesId(retained)) }]
        : []
    })
    const refreshRetainedLinks = () => nextServices.forEach(next => {
      const retained = current.get(next.id)
      if (retained?.service.fishId === next.fishId && retained.presentationSpeciesId === rnServiceMap?.get(next.id)) {
        refreshFishLink(retained, next, anchors.get(next.id))
      }
    })
    // Once mesh routing is active, a spawn must also be clear of the rock
    // mesh and the coral envelopes. Before the async build lands there is no
    // mesh to consult, so the existing AABB check is the whole check.
    const meshSpawnCheck = habitat.meshNavigation?.queryCapsule
      ? (candidate: SwimmingFish['position']) => {
          const mesh = habitat.meshNavigation!
          return isSafeFishPosition(candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, habitat.bounds, [], habitat.maxAbsXAtDepth)
            && mesh.queryCapsule!(candidate, candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, { ...mesh.movementBudget }).status === 'clear'
        }
      : undefined
    const gardenEelServiceIds = rioNegroActive ? [] : nextServices.filter(service => service.fishId === SPOTTED_GARDEN_EEL_ID).map(service => service.id)
    const gardenEelBurrows = gardenEelServiceIds.length > 0
      ? resolveGardenEelBurrowSites(
          Math.max(gardenEelServiceIds.length, 3),
          isNarrowPortraitStage(width, height),
          contactFootprints,
          habitat.bounds,
        )
      : []
    let nextGardenEelBurrowIndex = 0
    for (const service of nextServices) {
      const previous = current.get(service.id)
      const presentationSpeciesId = rnServiceMap?.get(service.id)
      if (presentationSpeciesId) {
        if (previous?.service.fishId === service.fishId && previous.presentationSpeciesId === presentationSpeciesId) continue
        const rnSpecies = getRioNegroSpeciesById(presentationSpeciesId)!
        const behaviorId = rnSpecies.behaviorProxySpeciesId
        const species = getFishById(service.fishId)!
        const clearance = fishClearanceRadius(behaviorId)
        const preference = fishSpawnPreference(spawnOrderKey(service.id), behaviorId, habitat.bounds, clearance, horizontalSlots.get(service.id), habitat.maxAbsXAtDepth)
        const worldYRange = evaluateRioNegroWorldYRange(presentationSpeciesId, habitat.bounds, clearance)
        const preferredPosition = clampRioNegroServicePreferredPosition(preference?.position, worldYRange)
        const position = preference && preferredPosition && findSafeFishSpawn(
          preferredPosition,
          habitat.bounds,
          habitat.obstacles,
          clearance,
          occupied,
          undefined,
          fishBodyRadiusM(behaviorId),
          worldYRange,
          habitat.maxAbsXAtDepth,
          true,
        )
        if (!position || !preference) {
          refreshRetainedLinks()
          spawnUnavailable = true; syncLoop(); return false
        }
        const showProfile = Boolean(reducedMotionQuery?.matches)
        const preferredYaw = showProfile ? (position.x > 0 ? -Math.PI / 2 : Math.PI / 2) : initialSwimYaw(position.x, preference.yaw)
        const yaw = findSafeFishHeading(position, preferredYaw, habitat.bounds, habitat.obstacles, clearance, habitat.maxAbsXAtDepth)
        if (yaw === undefined) {
          refreshRetainedLinks()
          spawnUnavailable = true; syncLoop(); return false
        }
        spawns.set(service.id, { species, presentationSpeciesId, clearance, position, yaw })
        occupied.push({ position, clearance, bodyRadiusM: fishBodyRadiusM(behaviorId) })
        continue
      }
      if (service.fishId === SPOTTED_GARDEN_EEL_ID) {
        const burrowSite = gardenEelBurrows[nextGardenEelBurrowIndex++]
        if (previous?.service.fishId === service.fishId && previous.gardenEel && isSafeCurrentInhabitantPosition(previous)) continue
        if (!burrowSite) {
          refreshRetainedLinks()
          spawnUnavailable = true; syncLoop(); return false
        }
        const species = getFishById(service.fishId)!
        const clearance = fishClearanceRadius(service.fishId)
        const position = { x: burrowSite.x, y: burrowSite.sandY + 0.45, z: burrowSite.z }
        spawns.set(service.id, { species, clearance, position, yaw: burrowSite.facingYaw, burrowSite })
        occupied.push({ position, clearance, bodyRadiusM: fishBodyRadiusM(service.fishId) })
        continue
      }
      if (previous?.service.fishId === service.fishId) continue
      const species = getFishById(service.fishId)!
      const clearance = fishClearanceRadius(service.fishId)
      if (service.fishId === SNOWFLAKE_MORAY_EEL_ID) {
        if (!morayResidence) continue
        const position = { ...morayResidence.position }
        spawns.set(service.id, { species, clearance, position, yaw: morayResidence.yaw, residence: morayResidence })
        occupied.push({ position, clearance, bodyRadiusM: SNOWFLAKE_MORAY_CAVE_COLLISION_RADIUS_M })
        continue
      }
      const preference = fishSpawnPreference(spawnOrderKey(service.id), service.fishId, habitat.bounds, clearance, horizontalSlots.get(service.id), habitat.maxAbsXAtDepth)
      // The tall portrait reef fills the rear water column. Start the two
      // broad cruisers in front water, still subject to every clearance test.
      const foregroundCruiser = width < 600 && (service.fishId === 'blue-tang' || service.fishId === 'yellow-tang')
      let preferredPosition = preference && foregroundCruiser
        ? { ...preference.position, z: habitat.bounds.max.z - clearance - (service.fishId === 'blue-tang' ? 0.65 : 0.25) }
        : preference?.position
      const arch = habitat.archOpening
      const schoolOverArch = arch && isSchoolSpecies(service.fishId)
      if (arch && preferredPosition && schoolOverArch) {
        // Offset each species to one shoulder, high enough to see the lead
        // through the clear upper window. The regular safety search still runs.
        const chromis = service.fishId === 'blue-green-chromis'
        preferredPosition = {
          x: arch.x + (chromis ? -1.25 : 1.25) + preferredPosition.x * 0.11,
          y: Math.max(chromis ? 1.18 : 0.91, preferredPosition.y),
          z: arch.z + (chromis ? -2.25 : 1.9),
        }
      } else if (arch && preferredPosition && getSpeciesBehaviorProfile(service.fishId)?.habitatMode === 'open-reef-cruise') {
        // Let the plate and branching colonies read below broad-bodied fish.
        preferredPosition = { ...preferredPosition, y: Math.max(0.24, preferredPosition.y) }
      }
      const spawnTerritoryZoneMap = territoryZoningEnabled ? resolveCategoryTerritoryMap(nextServices) : undefined
      const spawnTerritorySector = spawnTerritoryZoneMap
        ? resolveServiceTerritorySector(service, spawnTerritoryZoneMap, territoryZoningEnabled)
        : undefined
      if (preferredPosition && spawnTerritorySector !== undefined) {
        const halfW = (habitat.bounds.max.x - habitat.bounds.min.x) * 0.5
        const centerX = (habitat.bounds.min.x + habitat.bounds.max.x) * 0.5
        const zoneTargetX = centerX + spawnTerritorySector * halfW * 0.62
        preferredPosition = {
          ...preferredPosition,
          x: zoneTargetX + (preferredPosition.x - centerX) * 0.24,
        }
      }
      const spawnWaterBounds = isInvertebrateSpecies(service.fishId)
        ? {
            min: habitat.bounds.min,
            max: {
              ...habitat.bounds.max,
              z: Math.min(habitat.bounds.max.z, INVERTEBRATE_MAX_SAND_Z + clearance),
            },
          }
        : habitat.bounds
      const ecologicalBand = evaluateTieredVerticalDepthRange(service.fishId, spawnWaterBounds, clearance)?.worldYRange
      const hostAnemonePreferred = !spawnTerritorySector
        ? resolveHostAnemoneSpawnPreference(service.fishId, habitat.anchors, ecologicalBand)
        : undefined
      const speciesMeshQuery = habitat.meshNavigation?.queryCapsuleForSpecies?.[service.fishId]
        ?? habitat.meshNavigation?.queryCapsule
      const speciesMeshSpawnCheck = speciesMeshQuery && habitat.meshNavigation
        ? (candidate: SwimmingFish['position']) =>
          isSafeFishPosition(candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, habitat.bounds, [], habitat.maxAbsXAtDepth)
          && speciesMeshQuery(candidate, candidate, MESH_NAVIGATION_COLLISION_RADIUS_M, { ...habitat.meshNavigation!.movementBudget }).status === 'clear'
        : meshSpawnCheck
      const hostAnemonePosition = hostAnemonePreferred
        ? findSafeFishSpawn(
            hostAnemonePreferred,
            spawnWaterBounds,
            habitat.meshNavigation ? [] : habitat.obstacles,
            habitat.meshNavigation ? MESH_NAVIGATION_COLLISION_RADIUS_M : clearance,
            occupied,
            speciesMeshSpawnCheck,
            fishBodyRadiusM(service.fishId),
            ecologicalBand,
            habitat.maxAbsXAtDepth,
            true,
          )
        : undefined
      const position = hostAnemonePosition ?? (preference && preferredPosition && findSafeFishSpawn(preferredPosition, spawnWaterBounds, habitat.obstacles, clearance, occupied, meshSpawnCheck, fishBodyRadiusM(service.fishId), ecologicalBand, habitat.maxAbsXAtDepth, !schoolOverArch))
      if (!position || !preference) {
        // Keep existing instances intact during the truthful full-native fallback.
        // A later fitting configuration can reuse their exact poses and clocks.
        refreshRetainedLinks()
        spawnUnavailable = true; syncLoop(); return false
      }
      // A random end-on spawn can hide a stationary link indefinitely.
      // Prefer a profile toward the center only at first placement. A live
      // reduced-motion toggle still holds the exact current heading.
      const showProfile = reducedMotionQuery?.matches && !isInvertebrateSpecies(service.fishId)
      const preferredYaw = showProfile ? (position.x > 0 ? -Math.PI / 2 : Math.PI / 2)
        : isInvertebrateSpecies(service.fishId) ? preference.yaw : initialSwimYaw(position.x, preference.yaw)
      const yaw = findSafeFishHeading(position, preferredYaw, habitat.bounds, habitat.obstacles, clearance, habitat.maxAbsXAtDepth)
      if (yaw === undefined) {
        refreshRetainedLinks()
        spawnUnavailable = true; syncLoop(); return false
      }
      spawns.set(service.id, { species, clearance, position, yaw })
      occupied.push({ position, clearance, bodyRadiusM: fishBodyRadiusM(service.fishId) })
    }
    try {
      fish = reconcileFishInhabitants(fish, nextServices, {
        create: service => createInhabitant(service, spawns.get(service.id)!, anchors.get(service.id)),
        refresh: (item, service) => refreshFishLink(item, service, anchors.get(service.id)),
        dispose: disposeInhabitant,
      })
    } catch (error) {
      console.error('Aquarium inhabitant update unavailable; native service links remain available', error)
      refreshRetainedLinks()
      spawnUnavailable = true; rebuildHitMeshes(); syncLoop(); return false
    }
    reconcileSchoolmates(nextServices, occupied, meshSpawnCheck, spawns)
    syncTerritoryZones()
    syncPistolBurrows()
    syncHawkfishPerches()
    cleaningStation.reconcileServices(new Set(nextServices.map(service => service.id)))
    refreshCleaningStationAnchors()
    const missingFocused = focusedServiceId !== undefined && !fish.some(item => item.service.id === focusedServiceId)
    const missingFollowing = followingServiceId !== undefined && !fish.some(item => item.service.id === followingServiceId)
    if (missingFocused) focusedServiceId = undefined
    if (missingFollowing) followingServiceId = undefined
    if (missingFocused || missingFollowing) emitCameraFollowChange('fish-removed')
    spawnUnavailable = false; rebuildHitMeshes(); render(0, true)
    return true
  }
  function rebuildFish(): boolean | undefined { removeFish(); return reconcileFish() }
  let cachedUiObstacles: Array<{ id: string; body: LabelRect }> = []
  let uiObstaclesDirty = true
  let hudRepositionFrame = 0
  function refreshUiObstacles() {
    const hostEl = overlay.parentElement
    if (hostEl && typeof hostEl.getBoundingClientRect === 'function') {
      const hostRect = hostEl.getBoundingClientRect()
      const scopeEl = typeof hostEl.closest === 'function' ? (hostEl.closest('.aquarium-stage, .page-shell, main') ?? hostEl) : hostEl
      cachedUiObstacles = collectHudObstacleRects(scopeEl, hostRect, HUD_OBSTACLE_MARGIN_PX, isElementInRotatedStage(hostEl))
    } else {
      cachedUiObstacles = []
    }
    uiObstaclesDirty = false
  }
  const hudObserver = typeof MutationObserver === 'function' && overlay.parentElement
    ? new MutationObserver(() => {
        uiObstaclesDirty = true
        if (!disposed && !hudRepositionFrame && typeof requestAnimationFrame === 'function') {
          hudRepositionFrame = requestAnimationFrame(() => {
            hudRepositionFrame = 0
            if (!disposed && width > 0 && height > 0) positionLabels(true)
          })
        }
      })
    : undefined
  if (hudObserver && overlay.parentElement) {
    const scopeEl = typeof overlay.parentElement.closest === 'function'
      ? (overlay.parentElement.closest('.aquarium-stage, .page-shell, main') ?? overlay.parentElement)
      : overlay.parentElement
    hudObserver.observe(overlay.parentElement, { childList: true })
    if (scopeEl !== overlay.parentElement) hudObserver.observe(scopeEl, { childList: true })
  }
  const bodiesScratch = new Map<Inhabitant, LabelRect>()
  const activeAnchorsScratch = new Set<HTMLAnchorElement>()
  const placedLabelsScratch: Array<{ anchor: HTMLAnchorElement; id: string; label: string; bounds: LabelRect; body: LabelRect; caption: LabelRect; depth: number }> = []
  const swimmersScratch: Inhabitant[] = []
  const motionsScratch: SwimmingFish[] = []
  const focusStoppedScratch: boolean[] = []
  const stoppedScratch: boolean[] = []
  const gardenEelStatesScratch: GardenEelRuntimeState[] = []
  const gardenEelSwimmersScratch: Array<{ id: string; speciesId: string; position: SwimmingFish['position']; speed: number; hunting: boolean }> = []
  const shadowCastersScratch: Array<{ id: string; x: number; y: number; z: number; radius: number }> = []

  function positionLabels(force = false) {
    // Read all DOM metrics (caption sizes + HUD chrome bounds) BEFORE any style writes
    // to avoid forced synchronous layout reflow every animation frame (AQ-118).
    camera.updateMatrixWorld(true)
    if (force || uiObstaclesDirty) refreshUiObstacles()
    bodiesScratch.clear()
    for (let groupIdx = 0; groupIdx < 2; groupIdx++) {
      const list = groupIdx === 0 ? fish : schoolmates
      for (let i = 0; i < list.length; i++) {
        const item = list[i]!
        if (((!item.presentationSpeciesId && isInvertebrateSpecies(item.service.fishId)) || item.gardenEel) && !item.fallback) {
          const linkPt = fishLinkPoint(item)
          const invBounds = projectFishLinkBounds(
            linkPt,
            camera,
            width,
            height,
            item.gardenEel ? 0.24 : effectiveRenderLength(item),
            projected,
          )
          if (invBounds) {
            bodiesScratch.set(item, invBounds)
            continue
          }
        }
        const body = projectFishBodyBounds(item.root, camera, width, height, projected, item.flex?.vertexDeformerFor)
        if (body) bodiesScratch.set(item, body)
      }
    }
    // Cache caption DOM node and measure offsetWidth/offsetHeight only on `force`
    // (~4 Hz cadence, resize, or service edit) instead of reading layout on every
    // 60 Hz frame (`AQ-182`).
    for (let i = 0; i < fish.length; i++) {
      const item = fish[i]!
      if (item.captionEl === undefined || force) {
        item.captionEl = item.anchor?.querySelector<HTMLElement>('.fish-name') ?? null
      }
      if (force || item.captionWidth === undefined || item.captionHeight === undefined) {
        item.captionWidth = item.captionEl?.offsetWidth ?? 0
        item.captionHeight = item.captionEl?.offsetHeight ?? 0
      }
    }
    // Hide DOM anchors whose species was not spawned in the current viewport (for example,
    // a cave-bound moray eel omitted on narrow portrait viewports) so they never sit
    // unpositioned at (0, 0) overlapping top-left HUD controls.
    if (force && loaded && !spawnUnavailable && typeof overlay.querySelectorAll === 'function') {
      activeAnchorsScratch.clear()
      for (let i = 0; i < fish.length; i++) {
        const anchor = fish[i]!.anchor
        if (anchor) activeAnchorsScratch.add(anchor)
      }
      overlay.querySelectorAll<HTMLAnchorElement>('a[data-service-id]').forEach(anchor => {
        if (activeAnchorsScratch.has(anchor)) return
        if (!applyFishLinkVisibility(anchor, false, focusFallback())) anchor.style.visibility = 'hidden'
      })
    }
    placedLabelsScratch.length = 0
    for (let i = 0; i < fish.length; i++) {
      const item = fish[i]!
      const anchor = item.anchor; if (!anchor) continue
      if (predation.isEaten(item.service.id)) {
        item.visible = false
        if (!applyFishLinkVisibility(anchor, false, focusFallback())) anchor.style.visibility = 'hidden'
        continue
      }
      const linkPoint = fishLinkPoint(item)
      const bounds = projectFishLinkBounds(linkPoint, camera, width, height, effectiveRenderLength(item), projected)
      if (!bounds) {
        item.visible = false
        // Preserve AQ-50's focus handoff before hiding an invalid projection.
        // If no fallback accepts focus, retain the last valid label position.
        if (!applyFishLinkVisibility(anchor, false, focusFallback())) anchor.style.visibility = 'hidden'
        continue
      }
      // Resolve focused exposure before moving its DOM target. If no control
      // can receive focus, keep its last visible label position for now.
      if (force || anchor.contains(document.activeElement)) updateVisibility(item)
      if (!item.visible && anchor.contains(document.activeElement)) continue
      if (anchor.style.visibility !== 'visible') anchor.style.visibility = 'visible'
      const transformVal = `translate3d(${bounds.x}px,${bounds.y}px,0)`
      if (anchor.style.transform !== transformVal) anchor.style.transform = transformVal
      const widthVal = `${bounds.width}px`
      if (anchor.style.width !== widthVal) anchor.style.width = widthVal
      const heightVal = `${bounds.height}px`
      if (anchor.style.height !== heightVal) anchor.style.height = heightVal
      const zIndexVal = String(Math.round((linkPoint.z + 10) * 100))
      if (anchor.style.zIndex !== zIndexVal) anchor.style.zIndex = zIndexVal
      const body = bodiesScratch.get(item) ?? bounds
      const estimate = estimateCaptionRect(body, 0, item.service.name)
      const captionWidth = item.captionWidth || estimate.width, captionHeight = item.captionHeight || estimate.height
      const caption = { x: body.x + (body.width - captionWidth) / 2, y: body.y + body.height + 1, width: captionWidth, height: captionHeight }
      placedLabelsScratch.push({ anchor, id: item.service.id, label: item.service.name, bounds, body, caption, depth: linkPoint.z })
      // AQ-13: keep the hover tooltip on-screen — flip it below the caption
      // near the top edge and align it inward near the left/right edges.
      const tooltipCenterX = bounds.x + bounds.width / 2
      anchor.classList.toggle('fish-link-tooltip-below', bounds.y < 40)
      anchor.classList.toggle('fish-link-tooltip-left', tooltipCenterX < 110)
      anchor.classList.toggle('fish-link-tooltip-right', tooltipCenterX > width - 110)
    }
    // Even a lone caption needs frame-edge recovery. The solver returns
    // offsets from its measured initial rectangle; native link bounds stay
    // independent of every caption placement and suppression decision.
    if (placedLabelsScratch.length >= 1) {
      const pumpBounds = pump?.labelObstacle(camera, width, height)
      const reservoirBounds = reservoir?.labelObstacle(camera, width, height)
      const heaterBounds = heater?.labelObstacle(camera, width, height)
      const obstacles: Array<{ id: string; body: LabelRect }> = []
      bodiesScratch.forEach((body, item) => obstacles.push({ id: item.service.id, body }))
      for (let i = 0; i < cachedUiObstacles.length; i++) obstacles.push(cachedUiObstacles[i]!)
      if (pumpBounds) obstacles.push({ id: HUD_OBSTACLE_ID_PREFIX + 'pump', body: pumpBounds })
      if (reservoirBounds) obstacles.push({ id: HUD_OBSTACLE_ID_PREFIX + 'reservoir', body: reservoirBounds })
      if (heaterBounds) obstacles.push({ id: HUD_OBSTACLE_ID_PREFIX + 'heater', body: heaterBounds })
      const resolved = resolveLabelDeconflicts(
        placedLabelsScratch,
        { width, height },
        obstacles,
      )
      for (let r = 0; r < resolved.length; r++) {
        const result = resolved[r]!
        const directEntry = placedLabelsScratch[r]
        const entry = directEntry && directEntry.id === result.id
          ? directEntry
          : placedLabelsScratch.find(candidate => candidate.id === result.id)
        if (!entry) continue
        const top = `${entry.caption.y + result.dy - entry.bounds.y}px`
        if (entry.anchor.style.getPropertyValue('--fish-label-y') !== top) {
          entry.anchor.style.setProperty('--fish-label-y', top)
        }
        const left = `${entry.caption.x + result.dx - entry.bounds.x}px`
        if (entry.anchor.style.getPropertyValue('--fish-label-x') !== left) {
          entry.anchor.style.setProperty('--fish-label-x', left)
        }
        entry.anchor.style.setProperty('--fish-label-transform', 'none')
        entry.anchor.classList.toggle('fish-label-deconflicted', result.faded)
        entry.anchor.classList.toggle('fish-label-align-left', result.align === 'left')
        entry.anchor.classList.toggle('fish-label-align-right', result.align === 'right')
      }
    }
  }
  function hasRoomForFinDisplay(motion: SwimmingFish): boolean {
    const start = motion.position
    const end = {
      x: start.x + 0.22 * Math.sin(motion.yaw),
      y: start.y + 0.12,
      z: start.z + 0.22 * Math.cos(motion.yaw),
    }
    const radius = 0.15
    const nav = habitat.meshNavigation
    if (!isSafeFishPosition(end, radius, habitat.bounds, nav ? [] : habitat.obstacles, habitat.maxAbsXAtDepth)) return false
    if (!nav) return movementSafety(motion, habitat, end) === 'clear'
    return nav.queryCapsule?.(start, end, radius, nav.movementBudget).status === 'clear'
  }

  function render(steps: number, forceLabels = false) {
    if (disposed || failed) return
    const frameStartMs = devPerf ? performance.now() : 0
    const habitatStopped = paused || document.hidden
    const reducedMotion = Boolean(reducedMotionQuery?.matches)
    if (reducedMotion !== lastReducedMotion) {
      lastReducedMotion = reducedMotion
      particleBuffersDirty = true
    }
    pump?.setReducedMotion(reducedMotion)
    if (lookDevConfig) applyLookDevPresentation()
    if (gpu && reefFlow) {
      if (reducedMotion) {
        reefFlow.step(0, { reducedMotion: true })
        waterDisturbances?.reduceMotion()
        gpu.setReefFlow?.(0, 1, 0)
      } else if (!habitatStopped && steps > 0) {
        const stepDt = steps * SIMULATION_STEP_SECONDS
        const flowSnap = reefFlow.step(stepDt, { paused: false, reducedMotion: false, hidden: false })
        pump?.advance(stepDt, flowSnap)
        if (waterDisturbances) {
          const outlet = flowSnap.throughput01 > 0 && pump?.group.visible
            ? pump.getOutletWorldPosition(pumpOutletWorld)
            : undefined
          const rainStep = rainShower.step({
            dtSeconds: stepDt,
            enabled: weatherMode === 'rain',
            paused: false,
            reducedMotion: false,
            surfaceHalfWidthM: overviewHalfWidthAtDepth(camera.aspect, 0),
          })
          for (const drop of rainStep.drops) {
            waterDisturbances.addPelletEntry(drop, drop.strength)
          }
          waterDisturbances.advance(stepDt, flowSnap, outlet)
        }
        gpu.setReefFlow?.(reefFlow.getCoralPhaseOffset(), flowSnap.coralAmplitudeScale, flowSnap.coralLeftwardLean)
      } else {
        reefFlow.step(0, { paused, reducedMotion: false, hidden: document.hidden })
      }
    }
    if (!habitatStopped && !reducedMotion && steps > 0) {
      if (!gpu) pump?.advance(steps * SIMULATION_STEP_SECONDS)
      reservoir?.advance(steps * SIMULATION_STEP_SECONDS, false)
      heater?.advance(steps * SIMULATION_STEP_SECONDS)
      coralElapsedSec = (coralElapsedSec + steps * SIMULATION_STEP_SECONDS) % 3600
    }
    const sceneTime = lookDevConfig ? lookDevTimeSeconds : coralElapsedSec
    if (lookDevConfig) waterDisturbances?.setStillTime(sceneTime)
    const environmentStopped = lookDevConfig ? false : habitatStopped
    const environmentReducedMotion = lookDevConfig ? false : reducedMotion
    // The stopped WebGPU scene keeps its last simulation phase across
    // telemetry and other redraws. WebGL continues to render its fixed phase.
    const resetWebGLPhase = !gpu && (environmentStopped || environmentReducedMotion)
    const effectiveEnvTime = resetWebGLPhase ? 0 : sceneTime
    sandBed.update(sceneTime, environmentStopped, environmentReducedMotion)
    shaftUniforms.uShaftTime.value = effectiveEnvTime
    waterSurfaceController.updateTime(effectiveEnvTime)
    // Shaft tier (AQ-98 / AQ-76): High runs the raymarched pass and
    // hides the plane; Balanced shows the upgraded plane; Low shows it
    // at half alpha. The tier is the adaptive controller's, with the
    // same step-down/step-up thresholds as everything else.
    // Use the hidden loading draws to prepare the Standard WebGPU plane
    // and output pass. Their first use during swimming can stall the GPU.
    const shaftMode = gpu && !elevatedReefQuality && !loaded ? 'plane' : shaftModeForTier(qualityTier)
    shaftPlane.visible = shaftMode !== 'raymarch'
    shaftUniforms.uShaftAlpha.value =
      shaftMode === 'reduced' ? optics.lightShaftMaxAlpha * 0.5 : optics.lightShaftMaxAlpha
    causticLightController.update(sceneTime, resetWebGLPhase)
    if (gpu) {
      if (lightingMode === 'auto' && !habitatStopped && !reducedMotion) {
        const nowMs = Date.now()
        if (nowMs < lastAutoPhotoperiodSampleMs || nowMs - lastAutoPhotoperiodSampleMs >= AUTO_PHOTOPERIOD_SAMPLE_INTERVAL_MS) {
          lastAutoPhotoperiodSampleMs = nowMs
          photoperiodTarget = resolvePhotoperiodWeights('auto', new Date(nowMs))
        }
      }
      // Freeze the current blend on Pause. Explicit mode changes still apply immediately.
      if (!habitatStopped && !reducedMotion && steps > 0) {
        photoperiodCurrent = dampPhotoperiodWeights(
          photoperiodCurrent,
          photoperiodTarget,
          steps * SIMULATION_STEP_SECONDS,
          0.55,
        )
      }
      if (reducedMotion) {
        rainShower.step({ dtSeconds: 0, enabled: false, paused: habitatStopped, reducedMotion: true })
      } else if (habitatStopped) {
        rainShower.step({ dtSeconds: 0, enabled: weatherMode === 'rain', paused: true, reducedMotion: false })
      }
      const cloudModulation = weatherClouds.step({
        dtSeconds: steps * SIMULATION_STEP_SECONDS,
        enabled: weatherMode === 'clouds',
        isAutoMode: lightingMode === 'auto',
        daylightWeight: photoperiodCurrent.daylight,
        paused: habitatStopped,
        reducedMotion,
      })
      const rainOvercast = rainShower.getIntensity() > 1e-4
        ? rainShower.step({ dtSeconds: 0, enabled: weatherMode === 'rain', paused: true, reducedMotion }).overcast
        : undefined
      const weatherModulation = rainOvercast && rainOvercast.cloudCover > cloudModulation.cloudCover
        ? rainOvercast
        : cloudModulation
      const applied = applyWebGPUPhotoperiodToScene(photoperiodCurrent, weatherModulation)
      if (applied) {
        keyLight.intensity *= applied.keyIntensityScale
        keyLight.position.x += applied.keyPositionOffset[0]
        keyLight.position.y += applied.keyPositionOffset[1]
        keyLight.position.z += applied.keyPositionOffset[2]
        fillLight.intensity *= applied.fillIntensityScale
      }
      if (loaded) {
        const probeDelta = photoperiodWeightsDistance(photoperiodCurrent, lastProbeCapturedWeights)
        const settled = photoperiodWeightsDistance(photoperiodCurrent, photoperiodTarget) <= 1e-4
        const nowPerf = performance.now()
        if (
          (probeDelta >= 0.18 && nowPerf - lastProbeCaptureMs >= 1200)
          || (settled && probeDelta >= 0.06)
        ) {
          captureWaterRadianceForHabitatLayout()
          lastProbeCapturedWeights = { ...photoperiodCurrent }
          lastProbeCaptureMs = nowPerf
        }
      }
    }
    caustics.update(effectiveEnvTime)

    // Update depth-graded water-column motes (AQ-43 AC #2 as amended):
    // foreground motes stay in the fish volume, background motes behind it.
    // Position attributes are only flagged when the tank is actually
    // moving — when paused or reduced-motion the helpers return the frozen
    // base positions, so there is nothing new to upload.
    const motesMoving = !habitatStopped && !reducedMotion
    const uploadParticles = motesMoving || particleBuffersDirty
    if (uploadParticles) {
      const moteFlowOptions = gpu && reefFlow && !environmentStopped && !environmentReducedMotion
        ? {
            flowAdvectionX: reefFlow.getMoteDriftAccumX(),
            flowIntensity: reefFlow.getSnapshot().flowIntensity,
          }
        : undefined
      for (let i = 0; i < foregroundParticleCount; i++) {
        const pt = evaluateSuspendedParticlePosition(i, habitat.bounds, sceneTime, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
          zBand: { min: -1.5, max: 2.8 },
          ...moteFlowOptions,
        })
        foregroundParticlePositions[i * 3] = pt.x
        foregroundParticlePositions[i * 3 + 1] = pt.y
        foregroundParticlePositions[i * 3 + 2] = pt.z
      }
      foregroundParticlePositionAttr.needsUpdate = true
      for (let i = 0; i < backgroundParticleCount; i++) {
        const pt = evaluateSuspendedParticlePosition(foregroundParticleCount + i, habitat.bounds, sceneTime, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
          zBand: { min: -4.6, max: -1.5 },
          ...moteFlowOptions,
        })
        backgroundParticlePositions[i * 3] = pt.x
        backgroundParticlePositions[i * 3 + 1] = pt.y
        backgroundParticlePositions[i * 3 + 2] = pt.z
      }
      backgroundParticlePositionAttr.needsUpdate = true

      // Update sparse bubble streams (AQ-43 AC #2 as amended): slots 0..15
      // belong to the first emitter, the rest to the second; the draw range
      // set in rebuildHabitat() hides slots with no emitter (narrow view).
      for (let i = 0; i < DEFAULT_AQUARIUM_OPTICS_CONFIG.maxBubbles; i++) {
        const streamIndex = i < bubblesPerStream ? 0 : 1
        const emitter = bubbleEmitters[streamIndex] ?? bubbleEmitters[0] ?? { x: 0, y: DEFAULT_AQUARIUM_OPTICS_CONFIG.bubbleEmitterBaseY, z: 0 }
        const bubble = evaluateBubblePosition(i, emitter, habitat.bounds, sceneTime, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
        })
        bubblePositions[i * 3] = bubble.x
        bubblePositions[i * 3 + 1] = bubble.y
        bubblePositions[i * 3 + 2] = bubble.z
      }
      bubblePositionAttr.needsUpdate = true
      particleBuffersDirty = false
    }

    for (const controller of reefControllers) {
      controller.update(sceneTime, environmentStopped, environmentReducedMotion)
    }
    const physicsT0 = devPerf ? performance.now() : 0
    for (let step = 0; step < steps; step++) {
      // School steering needs one pre-move peer snapshot per frame (AQ-41),
      // so the whole school — service fish and visual-only schoolmates — is
      // stepped together instead of one fish at a time.
      swimmersScratch.length = 0
      for (let i = 0; i < fish.length; i++) {
        const item = fish[i]!
        if (!predation.isEaten(item.service.id)) swimmersScratch.push(item)
      }
      for (let i = 0; i < schoolmates.length; i++) {
        const item = schoolmates[i]!
        if (!predation.isEaten(item.service.id)) swimmersScratch.push(item)
      }
      const swimmers = swimmersScratch
      const feedingActive = !paused && !document.hidden && !reducedMotion && !lookDevConfig && feeding.hasActiveEffects()
      const hasActiveFood = feeding.getActiveFoodCount() > 0
      const cleaningEligible = !paused && !document.hidden && !reducedMotion && !lookDevConfig && !hasActiveFood && !isRioNegroMode()
      if (paused || reducedMotion) {
        const releasedOnPause = cleaningStation.preemptAll('pause')
        clearReleasedCleaningActors(releasedOnPause, false)
      } else if (hasActiveFood) {
        const releasedOnFeed = cleaningStation.preemptAll('feeding')
        clearReleasedCleaningActors(releasedOnFeed, true)
      }
      focusStoppedScratch.length = swimmers.length
      stoppedScratch.length = swimmers.length
      motionsScratch.length = swimmers.length
      gardenEelStatesScratch.length = 0
      const activeElement = document.activeElement
      for (let index = 0; index < swimmers.length; index++) {
        const item = swimmers[index]!
        const focused = activeElement === item.anchor
        if (!focused) item.releasedFocus = false
        const focusStopped = focused && !item.releasedFocus
        focusStoppedScratch[index] = focusStopped
        const controlledByPredation = predation.isHunting(item.service.id) || predation.isPreyBeingCaptured(item.service.id)
        const controlledByFeeding = feedingActive && !controlledByPredation && !focusStopped && item.motion.startleSeconds <= 0 && feeding.isFishFeeding(item.service.id)
        const controlledByCleaning = cleaningEligible && !controlledByPredation && !controlledByFeeding && !focusStopped && item.motion.startleSeconds <= 0 && cleaningStation.isParticipating(item.service.id)
        const controlledByPistol = !isRioNegroMode() && !paused && !document.hidden && !focusStopped && !controlledByPredation && !controlledByFeeding && !controlledByCleaning && (item.service.fishId === PISTOL_SHRIMP_SPECIES_ID || pistolSymbiosis.isControlled(item.service.id))
        const controlledByHawkfish = !isRioNegroMode() && !paused && !document.hidden && !focusStopped && !controlledByPredation && !controlledByFeeding && !controlledByCleaning && (item.service.fishId === LONGNOSE_HAWKFISH_SPECIES_ID || hawkfishPerch.isControlled(item.service.id))
        stoppedScratch[index] = paused || document.hidden || (!lookDevConfig && reducedMotion) || focusStopped || controlledByPredation || controlledByFeeding || controlledByCleaning || controlledByPistol || controlledByHawkfish || Boolean(item.gardenEel)
        motionsScratch[index] = item.motion
        if (item.gardenEel) gardenEelStatesScratch.push(item.gardenEel)
      }
      const focusStoppedFlags = focusStoppedScratch
      const stoppedFlags = stoppedScratch
      const reactionsActive = pointerReactionsEnabled && !paused && !document.hidden && !reducedMotion && !lookDevConfig && loaded && !spawnUnavailable && zoomPointers.size === 0 && !zoomDragged
      const pointerCuriosity = pointerPresence.step(SIMULATION_STEP_SECONDS, reactionsActive)
      stepSwimmingSchool(motionsScratch, habitat, SIMULATION_STEP_SECONDS, stoppedFlags, { paused, reducedMotion, pointerCuriosity })
      if (isRioNegroMode()) {
        const isNarrowRn = isNarrowPortraitStage(width, height)
        if (!paused && !document.hidden && !reducedMotion) {
          rioNegroElapsedSeconds += SIMULATION_STEP_SECONDS
        }
        stepRioNegroSwimmerStrata(
          swimmers,
          stoppedFlags,
          {
            bounds: habitat.bounds,
            dtSeconds: SIMULATION_STEP_SECONDS,
            narrow: isNarrowRn,
            contactFootprints,
            getRenderLength: effectiveRenderLength,
          },
          rioNegroActorsScratch,
        )
        rioNegroPostures = rioNegroBehaviors.step(SIMULATION_STEP_SECONDS, rioNegroActorsScratch, {
          paused: paused || document.hidden,
          reducedMotion: !lookDevConfig && reducedMotion,
          elapsedSeconds: rioNegroElapsedSeconds,
        })
      } else if (rioNegroPostures.size > 0) {
        rioNegroBehaviors.reset()
        rioNegroPostures = new Map()
      }
      if (gardenEelStatesScratch.length > 0) {
        const flowSnap = reefFlow?.getSnapshot()
        gardenEelSwimmersScratch.length = 0
        for (let i = 0; i < swimmers.length; i++) {
          const item = swimmers[i]!
          if (item.gardenEel) continue
          gardenEelSwimmersScratch.push({
            id: item.service.id,
            speciesId: item.service.fishId,
            position: item.motion.position,
            speed: item.motion.speed,
            hunting: predation.isHunting(item.service.id),
          })
        }
        stepGardenEelColony(gardenEelStatesScratch, {
          dtSeconds: SIMULATION_STEP_SECONDS,
          paused: paused || document.hidden,
          reducedMotion: !lookDevConfig && reducedMotion,
          swimmers: gardenEelSwimmersScratch,
          pointerWorld: reactionsActive ? (pointerCuriosity?.position ?? lastPointerWorldPoint) : null,
          flowIntensity: flowSnap?.flowIntensity ?? 0.55,
          flowDirectionX: -1,
          ...(feedingActive && gpu ? {
            findPlankton: (id, head, reach) => {
              const index = swimmers.findIndex(item => item.service.id === id)
              if (index < 0 || focusStoppedFlags[index] || swimmers[index]!.motion.startleSeconds > 0) return undefined
              return feeding.findPlankton(head, reach, feedingCallbacks.canFoodMove)
            },
            eatPlankton: (id, head, reach) => feeding.eatPlankton(id, head, reach, feedingCallbacks.canFoodMove),
          } : {}),
        })
      }
      const tankWidthM = Math.max(1, habitat.bounds.max.x - habitat.bounds.min.x)
      const feedingStep = feedingActive
        ? feeding.step(
          SIMULATION_STEP_SECONDS,
          swimmers.map((item, index) => {
            const controlledByPredation = predation.isHunting(item.service.id) || predation.isPreyBeingCaptured(item.service.id)
            return {
              id: item.service.id,
              speciesId: item.presentationSpeciesId ?? item.service.fishId,
              position: item.motion.position,
              yaw: item.motion.yaw,
              pitch: item.motion.pitch,
              bank: item.motion.bank,
              speed: item.motion.speed,
              yawVelocityRadPerSec: item.motion.yawVelocityRadPerSec ?? 0,
              pitchVelocityRadPerSec: item.motion.pitchVelocityRadPerSec ?? 0,
              cruiseSpeed: item.motion.behavior.variation.cruiseSpeedTankWidthsPerSecond * tankWidthM,
              turnDegreesPerSecond: item.motion.behavior.variation.turnDegreesPerSecond,
              stopped: focusStoppedFlags[index]! || controlledByPredation || item.motion.startleSeconds > 0,
            }
          }),
          habitat.bounds,
          feedingCallbacks,
        )
        : undefined
      if (feedingStep) {
        if (feedingStep.activeFoodCount > 0 || feedingStep.overrides.size > 0) {
          const releasedOnFeed = cleaningStation.preemptAll('feeding')
          clearReleasedCleaningActors(releasedOnFeed, true)
        }
        for (const [fishId, override] of feedingStep.overrides) {
          const target = swimmers.find(item => item.service.id === fishId)
          if (!target) continue
          const motion = target.motion
          const yawDelta = override.yaw - motion.yaw
          const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta))
          motion.turnKinematics = stepFishTurnKinematics(motion.turnKinematics, turn, SIMULATION_STEP_SECONDS, override.speed)
          motion.yawVelocityRadPerSec = override.yawVelocityRadPerSec
          motion.pitchVelocityRadPerSec = override.pitchVelocityRadPerSec
          if (motion.route.length) {
            motion.route = []
            motion.waypoint = 0
            motion.navigationAnchor = undefined
            motion.targetWait = 0.15
          }
          motion.position = { ...override.position }
          motion.yaw = override.yaw
          motion.pitch = override.pitch
          motion.bank = override.bank
          motion.speed = Math.max(0, override.speed)
        }
      }
      const predationActive = !isRioNegroMode() && !paused && !document.hidden && !reducedMotion && !lookDevConfig && predation.isEnabled()
      const predationStep = predationActive
        ? predation.step(
          SIMULATION_STEP_SECONDS,
          fish
            .filter(item => !predation.isEaten(item.service.id) && !item.gardenEel)
            .map(item => ({
              service: item.service,
              position: item.motion.position,
              yaw: item.motion.yaw,
              pitch: item.motion.pitch,
              bank: item.motion.bank,
              speed: item.motion.speed,
            })),
          habitat.bounds,
          predationCallbacks,
        )
        : undefined
      const predationHuntActive = Boolean(predationStep && (predationStep.phase === 'stalk' || predationStep.phase === 'strike'))
      if (predationHuntActive) {
        const releasedOnHunt = cleaningStation.preemptAll('predation')
        clearReleasedCleaningActors(releasedOnHunt, true)
      }
      if (predationStep) {
        for (const [serviceId, override] of predationStep.overrides) {
          const target = fish.find(item => item.service.id === serviceId)
          if (!target) continue
          // The hunt takes over translation, but the body still needs the
          // measured turn. Discard the old route before returning to patrol.
          const motion = target.motion
          const yawDelta = override.yaw - motion.yaw
          const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta))
          motion.turnKinematics = stepFishTurnKinematics(motion.turnKinematics, turn, SIMULATION_STEP_SECONDS, override.speed)
          motion.yawVelocityRadPerSec = turn / SIMULATION_STEP_SECONDS
          motion.pitchVelocityRadPerSec = (override.pitch - motion.pitch) / SIMULATION_STEP_SECONDS
          if (motion.route.length) {
            motion.route = []
            motion.waypoint = 0
            motion.navigationAnchor = undefined
            motion.targetWait = 0
          }
          Object.assign(motion, override)
          // A brief reverse scull is a signed fin cue, not a negative
          // cruising speed to carry into the general route integrator.
          motion.speed = Math.max(0, override.speed)
        }
      }
      const canStepCleaning = cleaningEligible && !predationHuntActive && !(feedingStep && (feedingStep.activeFoodCount > 0 || feedingStep.overrides.size > 0))
      const cleaningStep = canStepCleaning
        ? cleaningStation.step(
          SIMULATION_STEP_SECONDS,
          buildCleaningActors(swimmers, focusStoppedFlags, tankWidthM),
          habitat.bounds,
          cleaningCallbacks,
        )
        : undefined
      if (cleaningStep) {
        syncCleaningStationAnchors(habitat.anchors, cleaningStep.stations)
        clearReleasedCleaningActors(cleaningStep.releasedActorIds, true)
        for (const [actorId, override] of cleaningStep.overrides) {
          const target = swimmers.find(item => item.service.id === actorId)
          if (!target) continue
          const motion = target.motion
          const yawDelta = override.yaw - motion.yaw
          const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta))
          motion.turnKinematics = stepFishTurnKinematics(motion.turnKinematics, turn, SIMULATION_STEP_SECONDS, override.speed)
          motion.yawVelocityRadPerSec = override.yawVelocityRadPerSec
          motion.pitchVelocityRadPerSec = override.pitchVelocityRadPerSec
          if (motion.route.length) {
            motion.route = []
            motion.waypoint = 0
            motion.navigationAnchor = undefined
            motion.targetWait = 0.08
          }
          motion.position = { ...override.position }
          motion.yaw = override.yaw
          motion.pitch = override.pitch
          motion.bank = override.bank
          motion.speed = Math.max(0, override.speed)
          if (override.role === 'cleaner') {
            target.cleaningPitchOffset = override.shrimpInspectionPitchRad ?? 0
          }
        }
      }
      for (const item of swimmers) {
        if (!cleaningStep?.overrides.has(item.service.id) && item.cleaningPitchOffset) {
          item.cleaningPitchOffset *= Math.exp(-SIMULATION_STEP_SECONDS * 6.0)
          if (Math.abs(item.cleaningPitchOffset) < 1e-4) item.cleaningPitchOffset = 0
        }
      }
      const isNarrowForSand = isNarrowPortraitStage(width, height)
      const pistolOverrides = pistolMounds.size > 0
        ? pistolSymbiosis.step(
            SIMULATION_STEP_SECONDS,
            swimmers.map((item, index) => {
              const controlledByPredation = predation.isHunting(item.service.id) || predation.isPreyBeingCaptured(item.service.id)
              const controlledByFeed = Boolean(feedingStep?.overrides.has(item.service.id))
              const controlledByClean = Boolean(cleaningStep?.overrides.has(item.service.id))
              return {
                id: item.service.id,
                speciesId: item.service.fishId,
                position: item.motion.position,
                yaw: item.motion.yaw,
                speed: item.motion.speed,
                stopped: Boolean(focusStoppedFlags[index]) || controlledByPredation || controlledByFeed || controlledByClean,
                startled: item.motion.startleSeconds > 0,
                hunting: predation.isHunting(item.service.id),
              }
            }),
            {
              paused: paused || document.hidden,
              reducedMotion: !lookDevConfig && reducedMotion,
              flowDirectionX: -1,
              sandHeightAt: (x, z) => evaluateAragoniteSandWorldY(x, z, isNarrowForSand, contactFootprints),
            },
          )
        : undefined
      if (pistolOverrides) {
        for (const [actorId, override] of pistolOverrides) {
          const target = swimmers.find(item => item.service.id === actorId)
          if (!target) continue
          const motion = target.motion
          const yawDelta = override.yaw - motion.yaw
          const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta))
          motion.turnKinematics = stepFishTurnKinematics(motion.turnKinematics, turn, SIMULATION_STEP_SECONDS, override.speed)
          motion.yawVelocityRadPerSec = turn / SIMULATION_STEP_SECONDS
          motion.pitchVelocityRadPerSec = (override.pitch - motion.pitch) / SIMULATION_STEP_SECONDS
          if (motion.route.length) {
            motion.route = []
            motion.waypoint = 0
            motion.navigationAnchor = undefined
            motion.targetWait = 0.08
          }
          motion.position = { ...override.position }
          motion.yaw = override.yaw
          motion.pitch = override.pitch
          motion.bank = override.bank
          motion.speed = Math.max(0, override.speed)
          motion.behavior = { ...motion.behavior, state: override.behaviorState }
        }
      }
      const hawkfishOverrides = hawkfishPerch.getSnapshot().hawks.length > 0
        ? hawkfishPerch.step(
            SIMULATION_STEP_SECONDS,
            swimmers.map((item, index) => {
              const controlledByPredation = predation.isHunting(item.service.id) || predation.isPreyBeingCaptured(item.service.id)
              const controlledByFeed = Boolean(feedingStep?.overrides.has(item.service.id))
              const controlledByClean = Boolean(cleaningStep?.overrides.has(item.service.id))
              return {
                id: item.service.id,
                speciesId: item.service.fishId,
                position: item.motion.position,
                yaw: item.motion.yaw,
                speed: item.motion.speed,
                stopped: Boolean(focusStoppedFlags[index]) || controlledByPredation || controlledByFeed || controlledByClean,
                startled: item.motion.startleSeconds > 0,
              }
            }),
            {
              paused: paused || document.hidden,
              reducedMotion: !lookDevConfig && reducedMotion,
            },
          )
        : undefined
      if (hawkfishOverrides) {
        for (const [actorId, override] of hawkfishOverrides) {
          const target = swimmers.find(item => item.service.id === actorId)
          if (!target) continue
          const motion = target.motion
          const yawDelta = override.yaw - motion.yaw
          const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta))
          motion.turnKinematics = stepFishTurnKinematics(motion.turnKinematics, turn, SIMULATION_STEP_SECONDS, override.speed)
          motion.yawVelocityRadPerSec = turn / SIMULATION_STEP_SECONDS
          motion.pitchVelocityRadPerSec = (override.pitch - motion.pitch) / SIMULATION_STEP_SECONDS
          if (motion.route.length) {
            motion.route = []
            motion.waypoint = 0
            motion.navigationAnchor = undefined
            motion.targetWait = 0.08
          }
          motion.position = { ...override.position }
          motion.yaw = override.yaw
          motion.pitch = override.pitch
          motion.bank = override.bank
          motion.speed = Math.max(0, override.speed)
          motion.behavior = { ...motion.behavior, state: override.behaviorState }
        }
      }
      swimmers.forEach((item, index) => {
        const controlled = predationStep?.overrides.get(item.service.id)
        const feedOverride = controlled ? undefined : feedingStep?.overrides.get(item.service.id)
        const cleanOverride = (controlled || feedOverride) ? undefined : cleaningStep?.overrides.get(item.service.id)
        const pistolOverride = (controlled || feedOverride || cleanOverride) ? undefined : pistolOverrides?.get(item.service.id)
        const hawkfishOverride = (controlled || feedOverride || cleanOverride || pistolOverride) ? undefined : hawkfishOverrides?.get(item.service.id)
        const isStriking = predation.isPredatorStriking(item.service.id) || item.clipPlayer?.isPlayingOneShot() === true
        if (item.display && !isRioNegroMode()) {
          const motion = item.motion
          const cruise = motion.behavior.variation.cruiseSpeedTankWidthsPerSecond * tankWidthM
          item.display.step({
            motion,
            nearby: swimmers,
            elapsed: SIMULATION_STEP_SECONDS,
            stopped: habitatStopped || reducedMotion || focusStoppedFlags[index] === true || Boolean(lookDevConfig),
            interrupted: Boolean(controlled || feedOverride || cleanOverride || isStriking),
            speedNorm: cruise > 0 ? motion.speed / cruise : 0,
            sunset: photoperiodCurrent.sunset,
            hasOpenWater: () => hasRoomForFinDisplay(motion),
            hasShadedLedge: () => sampleGrouperLedgeShade(motion.position, habitat, keyLight.position, keyLight.target.position),
          })
        }
        const gardenEelStopped = Boolean(item.gardenEel) && (paused || document.hidden || (!lookDevConfig && reducedMotion))
        const pistolStopped = Boolean(pistolOverride) && (paused || document.hidden || (!lookDevConfig && reducedMotion))
        const hawkStopped = Boolean(hawkfishOverride) && (paused || document.hidden || (!lookDevConfig && reducedMotion))
        const stopped = item.gardenEel ? gardenEelStopped : pistolOverride ? pistolStopped : hawkfishOverride ? hawkStopped : (stoppedFlags[index] && !controlled && !feedOverride && !cleanOverride)
        let animationState = animationDeltas.get(item.motion)
        if (!animationState) {
          animationState = createLodAnimationDeltaState(item.lod)
          animationDeltas.set(item.motion, animationState)
        }
        // On the last stalk step the clip has just started at time zero.
        // From the next step both actors run on the same 60 Hz physics clock.
        const starting = isStriking && predationStep?.phase === 'stalk'
        const animationDt = consumeLodAnimationDelta(animationState, SIMULATION_STEP_SECONDS, (controlled || feedOverride || cleanOverride || pistolOverride || hawkfishOverride || item.gardenEel) ? 0 : item.lod, stopped || starting)
        if (animationDt > 0) {
          try {
            // The regular behaviour timer can still be in its idle window
            // when a hunt starts. Drive the pursuit at its actual speed.
            const length = effectiveRenderLength(item)
            const effort = controlled
              ? 1 + .4 * Math.min(1, item.motion.speed / length)
              : feedOverride
                ? Math.max(item.motion.animationPlaybackRate, feedOverride.effortMultiplier)
                : cleanOverride
                  ? cleanOverride.effortMultiplier
                  : pistolOverride
                    ? pistolOverride.effortMultiplier
                    : hawkfishOverride
                      ? hawkfishOverride.effortMultiplier
                      : item.motion.animationPlaybackRate
            const playbackRate = item.gardenEel
              ? (0.68 + 0.36 * item.gardenEel.flowLean)
              : isStriking ? 1 : computeFishClipPlaybackRate(length, item.motion.speed, effort)
            item.clipPlayer?.advance(animationDt * playbackRate)
            if (item.gardenEel && item.lodModel) {
              applyGardenEelProceduralOverlay(item.lodModel, item.gardenEel)
            }
          } catch (error) {
            // The player has restored its complete last clean pose. Retire this
            // unsupported animation once; other fish and native links keep working.
            item.clipPlayer?.dispose(); item.clipPlayer = undefined; item.turningRig = undefined
            item.flex?.dispose(); item.flex = undefined
            console.warn('Fish animation stopped after invalid clip output', item.service.id, error)
          }
          const cruiseSpeedWorld = item.motion.behavior.variation.cruiseSpeedTankWidthsPerSecond
            * (habitat.bounds.max.x - habitat.bounds.min.x)
          const tailGain = item.turningRig?.pectoralStroke?.afterClip?.(
            controlled?.speed ?? item.motion.speed,
            item.motion.startleSeconds > 0 || Boolean(cleanOverride?.joltActive) || item.motion.turnKinematics.maneuverStage === 'exit-stroke',
            animationDt,
            cruiseSpeedWorld,
            hawkfishOverride?.phase === 'perched',
          )
          item.motion.strokeThrust = isStriking ? undefined : item.turningRig?.pectoralStroke?.thrust
          if (item.turningRig) applyFishTurningRigOverlay(item.turningRig, item.motion.turnKinematics, false, animationDt)
          if (isStriking) item.clipPlayer?.blendOneShotOverlay()
          // Flex runs on the same clock as the clip and steering overlay.
          if (item.flex) {
            updateFishFlex(item.flex, effectiveBehaviorSpeciesId(item), {
              speedNorm: cruiseSpeedWorld > 0 ? item.motion.speed / cruiseSpeedWorld : 0,
              state: cleanOverride?.flexState ?? (feedOverride ? 'forage' : item.motion.behavior.state),
              maneuverStage: item.motion.turnKinematics.maneuverStage,
              startleSeconds: cleanOverride?.joltActive ? Math.max(item.motion.startleSeconds, 0.5) : item.motion.startleSeconds,
            }, animationDt, reducedMotion || isStriking, tailGain, feedOverride?.nipPulse)
          }
        }
      })
    }
    feedingVisuals.update(feeding.getSnapshot())
    if (isRioNegroMode()) pistolSandPuffs.sync(rioNegroBehaviors.getSandPuffParticles())
    else if (pistolMounds.size > 0) pistolSandPuffs.sync(pistolSymbiosis.getSandPuffParticles())
    for (let i = 0; i < fish.length; i++) {
      const item = fish[i]!
      applyInhabitantRootTransform(item)
      item.root.updateMatrix()
      item.root.updateMatrixWorld()
    }
    for (let i = 0; i < schoolmates.length; i++) {
      const item = schoolmates[i]!
      applyInhabitantRootTransform(item)
      item.root.updateMatrix()
      item.root.updateMatrixWorld()
    }
    // Camera zoom & live follow-cam tracking (AQ-62 AC #1/#5, AQ-178 AC #1):
    // evaluate after inhabitants step and update world matrices so tracking stays
    // locked to the current frame's fish pose with zero 1-frame lag. Damp smoothly
    // while running; snap immediately on reduced motion or while paused/hidden.
    if (followingServiceId) {
      const followedItem = fish.find(item => item.service.id === followingServiceId && !predation.isEaten(item.service.id))
      if (followedItem) {
        const livePoint = fishLinkPoint(followedItem)
        const followDistance = cameraZoomDesired.distance
        cameraZoomDesired = zoomStateForFishPosition(livePoint, followDistance)
        if (reducedMotion || habitatStopped) {
          cameraZoomCurrent = { ...cameraZoomDesired }
        } else if (steps > 0) {
          cameraZoomCurrent = followFishCameraState(
            cameraZoomCurrent,
            livePoint,
            steps * SIMULATION_STEP_SECONDS,
            { distanceM: followDistance, reducedMotion, paused: habitatStopped },
          )
        }
      } else {
        followingServiceId = undefined
        if (focusedServiceId && !fish.some(item => item.service.id === focusedServiceId)) focusedServiceId = undefined
        emitCameraFollowChange('fish-removed')
        if (reducedMotion || habitatStopped) cameraZoomCurrent = { ...cameraZoomDesired }
        else if (steps > 0) cameraZoomCurrent = dampCameraZoomState(cameraZoomCurrent, cameraZoomDesired, steps * SIMULATION_STEP_SECONDS)
      }
    } else {
      if (reducedMotion || habitatStopped) cameraZoomCurrent = { ...cameraZoomDesired }
      else if (steps > 0) cameraZoomCurrent = dampCameraZoomState(cameraZoomCurrent, cameraZoomDesired, steps * SIMULATION_STEP_SECONDS)
    }
    applyCameraZoom()
    labelClock += steps * SIMULATION_STEP_SECONDS
    const refreshLabels = forceLabels || labelClock > .24
    const labelsT0 = devPerf ? performance.now() : 0
    const physicsMs = devPerf ? Math.max(0, labelsT0 - physicsT0) : 0
    if (refreshLabels) {
      evaluateFishLod()
      pumpLazyLoads()
    }
    positionLabels(refreshLabels)
    const labelsMs = devPerf ? Math.max(0, performance.now() - labelsT0) : 0
    // Apply capture-only suppression after normal occlusion/focus exposure,
    // which writes the same visibility property during label placement.
    if (lookDevConfig && !lookDevConfig.labelsVisible) {
      for (const item of fish) {
        const label = item.anchor?.querySelector('.fish-name') as HTMLElement | null
        if (label) label.style.visibility = 'hidden'
      }
    }
    if (labelClock > .24) labelClock = 0
    // Raymarched shafts (AQ-98, High tier only): the depth-only pre-pass
    // runs before the main render, the additive half-res quad after it.
    // Construction is lazy and failure is a fallback, never a scene
    // failure: if the pass cannot be built or a render throws, it is
    // disposed and the upgraded shaft plane takes over.
    const renderStartedAt = (lookDevConfig || devPerf) ? performance.now() : 0
    if (devPerf) devPerf.simSumMs += Math.max(0, renderStartedAt - frameStartMs)
    const previousInfoAutoReset = renderer.info?.autoReset ?? true
    if ((lookDevConfig || devPerf) && renderer.info) { renderer.info.reset?.(); renderer.info.autoReset = false }
    // Reflections are a full-tank depth cue. Keep zoom/inspection clear and
    // avoid reflected scene renders on every frame of a tracking camera.
    const reflectOverview = lookDevConfig
      ? lookDevPreset === 'full-scene'
      : isOverviewZoomState(cameraZoomCurrent) && isOverviewZoomState(cameraZoomDesired)
    // Hold the reflection cache at the current phase when motion stops.
    glassEnclosure.update(sceneTime, !gpu && reflectOverview ? qualityTier : 'low', loadedAssets.size * 1000 + meshNavigationGeneration)
    let depthPassMs = 0
    let mainPassMs = 0
    let shaftPassMs = 0
    const shadowRefreshCadence = elevatedReefQuality
      ? (gpu ? 16 : 4)
      : QUALITY_TIERS[qualityTier].shadowRefreshFrames
    const shouldRefreshShadows = Boolean(
      renderer.shadowMap.enabled
      && keyLight.castShadow
      && (shadowRefreshRequired || lookDevConfig || forceLabels || steps === 0 || (shadowFrameCounter % shadowRefreshCadence === 0)),
    )
    shadowFrameCounter++
    const shadowWillUpdate = shouldRefreshShadows
    try {
    if (gl && shaftMode === 'raymarch' && !shaftPassFailed) {
      if (!shaftPass) {
        try {
          shaftPass = new RaymarchedShaftPass(gl, {
            nonOccluders: [waterSurface, shaftPlane, hazePlane, foregroundParticles, backgroundParticles, bubbles, glassEnclosure.group, feedingVisuals.group, pistolSandPuffs.mesh],
          })
          resizeShaftPass()
        } catch (error) {
          console.warn('Raymarched shafts unavailable; falling back to the shaft plane', error)
          shaftPassFailed = true
          shaftPass = null
        }
      }
      if (shaftPass) {
        shaftPass.update(sceneTime, camera, environmentStopped, environmentReducedMotion)
        const depthT0 = devPerf ? performance.now() : 0
        try {
          shaftPass.renderDepth(scene, camera)
        } catch (error) {
          console.warn('Raymarched shaft depth pass failed; falling back to the shaft plane', error)
          shaftPassFailed = true
          shaftPass.dispose()
          shaftPass = null
          shaftPlane.visible = true
        }
        if (devPerf) depthPassMs = Math.max(0, performance.now() - depthT0)
      }
    }
    if (shouldRefreshShadows) {
      if (gl) gl.shadowMap.needsUpdate = true
      else keyLight.shadow.needsUpdate = true
      shadowRefreshRequired = false
    }
    const mainT0 = devPerf ? performance.now() : 0
    if (gpu) {
      // Populate shadow casters from physical 3D mesh presence (never label raycast
      // visibility or a hard Y cutoff) so shadows glide smoothly without popping when
      // a fish crosses behind a coral branch or dips near the sand bed.
      shadowCastersScratch.length = 0
      for (let groupIdx = 0; groupIdx < 2; groupIdx++) {
        const list = groupIdx === 0 ? fish : schoolmates
        for (let i = 0; i < list.length; i++) {
          const item = list[i]!
          if (item.fallback || !item.root.visible) continue
          if (!item.presentationSpeciesId && (isInvertebrateSpecies(item.service.fishId) || item.service.fishId === SNOWFLAKE_MORAY_EEL_ID)) continue
          shadowCastersScratch.push({
            id: item.schoolmate ? `schoolmate:${item.service.id}:${item.root.uuid}` : item.service.id,
            x: item.root.position.x,
            y: item.root.position.y,
            z: item.root.position.z,
            radius: fishBodyRadiusM(effectiveBehaviorSpeciesId(item)),
          })
        }
      }
      gpu.setFishShadows(shadowCastersScratch)
      if (!isRioNegroMode()) {
        const clamState = clamReaction.step(steps * SIMULATION_STEP_SECONDS, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
          clamTarget: clamWorldTarget,
          swimmers: shadowCastersScratch,
        })
        gpu.setClamReaction?.(clamState.retract, clamState.breathTime)
        featherDusters?.step(steps * SIMULATION_STEP_SECONDS, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
          elapsedSeconds: sceneTime,
          flowIntensity: reefFlow?.getSnapshot().flowIntensity ?? 0.5,
          swimmers: shadowCastersScratch,
        })
        let anemoneCandidateCount = 0
        if (anemoneCrownZones.length > 0) {
          for (let groupIdx = 0; groupIdx < 2; groupIdx++) {
            const list = groupIdx === 0 ? fish : schoolmates
            for (let i = 0; i < list.length; i++) {
              const item = list[i]!
              if (item.fallback || !item.root.visible) continue
              if (item.service.fishId !== 'ocellaris-clownfish') continue
              anemoneAxisScratch.set(0, 0, 1).applyQuaternion(item.root.quaternion)
              const id = item.schoolmate ? `schoolmate:${item.service.id}:${item.root.uuid}` : item.service.id
              let candidate = anemoneDeflectorScratch[anemoneCandidateCount]
              if (!candidate) {
                candidate = {
                  id,
                  x: item.root.position.x,
                  y: item.root.position.y,
                  z: item.root.position.z,
                  radius: CLOWNFISH_DEFLECTOR_RADIUS_M,
                  axisX: anemoneAxisScratch.x,
                  axisY: anemoneAxisScratch.y,
                  axisZ: anemoneAxisScratch.z,
                  halfSpan: CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
                }
                anemoneDeflectorScratch.push(candidate)
              } else {
                candidate.id = id
                candidate.x = item.root.position.x
                candidate.y = item.root.position.y
                candidate.z = item.root.position.z
                candidate.radius = CLOWNFISH_DEFLECTOR_RADIUS_M
                candidate.axisX = anemoneAxisScratch.x
                candidate.axisY = anemoneAxisScratch.y
                candidate.axisZ = anemoneAxisScratch.z
                candidate.halfSpan = CLOWNFISH_DEFLECTOR_HALF_SPAN_M
              }
              anemoneCandidateCount++
            }
          }
        }
        const anemoneSlots = anemoneDeflection.step(steps * SIMULATION_STEP_SECONDS, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
          zones: anemoneCrownZones,
          candidates: anemoneDeflectorScratch,
          candidateCount: anemoneCandidateCount,
        })
        gpu.setAnemoneDeflection?.(anemoneSlots, anemoneCrownZones[0])
        const coralPolypState = coralPolypResponse.step(steps * SIMULATION_STEP_SECONDS, {
          paused: environmentStopped,
          reducedMotion: environmentReducedMotion,
          actinicWeight: photoperiodCurrent.actinic,
          morsels: feeding.hasActiveEffects() ? feeding.getSnapshot().morsels : undefined,
        })
        gpu.setCoralPolypResponse?.(coralPolypState)
      }
      gpu.render(scene, camera, effectiveEnvTime, shaftMode === 'raymarch', Boolean(devPerf))
    }
    else gl!.render(scene, camera)
    if (devPerf) mainPassMs = Math.max(0, performance.now() - mainT0)
    if (shaftMode === 'raymarch' && shaftPass) {
      const shaftT0 = devPerf ? performance.now() : 0
      try {
        shaftPass.renderShafts(retinaAA?.render)
      } catch (error) {
        console.warn('Raymarched shaft pass failed; falling back to the shaft plane', error)
        shaftPassFailed = true
        shaftPass.dispose()
        shaftPass = null
        shaftPlane.visible = true
      }
      if (devPerf) shaftPassMs = Math.max(0, performance.now() - shaftT0)
    }
    if (gl && (!shaftPass || shaftMode !== 'raymarch')) retinaAA?.render(gl)
    } finally {
      // A failed draw can skip the mesh’s onAfterRender callback.
      reefFreshAssembly?.restoreOverviewIndices?.()
      if (devPerf) {
        const simMs = Math.max(0, renderStartedAt - frameStartMs)
        const gpuPass = gpu?.getPassTimings?.()
        const scenePassMs = gpuPass?.scenePassMs ?? mainPassMs
        const postPassMs = gpuPass?.postPassMs ?? 0
        devPerf.frames++
        devPerf.physicsSumMs += physicsMs
        devPerf.labelsSumMs += labelsMs
        devPerf.depthSumMs += depthPassMs
        devPerf.mainSumMs += mainPassMs
        devPerf.scenePassSumMs += scenePassMs
        devPerf.postPassSumMs += postPassMs
        devPerf.shaftSumMs += shaftPassMs
        if (shadowWillUpdate) devPerf.shadowUpdates++
        devPerf.windowFrames++
        devPerf.windowSimSumMs += simMs
        devPerf.windowPhysicsSumMs += physicsMs
        devPerf.windowLabelsSumMs += labelsMs
        devPerf.windowDepthSumMs += depthPassMs
        devPerf.windowMainSumMs += mainPassMs
        devPerf.windowScenePassSumMs += scenePassMs
        devPerf.windowPostPassSumMs += postPassMs
        devPerf.windowShaftSumMs += shaftPassMs
        if (shadowWillUpdate) devPerf.windowShadowUpdates++
        devPerf.lastShaftMode = shaftMode
        const renderInfo = renderer.info?.render as { drawCalls?: number; calls?: number; triangles?: number } | undefined
        devPerf.lastDrawCalls = renderInfo?.drawCalls ?? renderInfo?.calls ?? 0
        devPerf.lastTriangles = renderInfo?.triangles ?? 0
        const nowMs = performance.now()
        if (canvas?.dataset && nowMs - devPerf.lastPublishMs >= 1000 && devPerf.windowFrames >= 4) {
          const wf = devPerf.windowFrames
          const buf = typeof renderer.getDrawingBufferSize === 'function' ? renderer.getDrawingBufferSize(new THREE.Vector2()) : new THREE.Vector2(width, height)
          const sb = shaftPass?.getBufferSizes() ?? (shaftMode === 'raymarch' ? gpu?.getBufferSizes() : undefined)
            ?? { depth: [0, 0], shaft: [0, 0] }
          canvas.dataset.aquariumPerf = JSON.stringify({
            backend: gpu ? 'webgpu' : 'webgl',
            reefQuality,
            qualityTier,
            shaftMode,
            pixelRatio: typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1,
            samples: gpu ? (gpu.renderer.samples ?? 0) : 0,
            drawingBuffer: [buf.x, buf.y],
            depthBuffer: sb.depth,
            shaftBuffer: sb.shaft,
            bloomBuffer: gpu?.getBufferSizes()?.bloom ?? [0, 0],
            windowFrames: wf,
            frameIntervalMs: +(devPerf.windowIntervalCount ? devPerf.windowIntervalSumMs / devPerf.windowIntervalCount : 0).toFixed(2),
            simMs: +(devPerf.windowSimSumMs / wf).toFixed(2),
            physicsMs: +(devPerf.windowPhysicsSumMs / wf).toFixed(2),
            labelsMs: +(devPerf.windowLabelsSumMs / wf).toFixed(2),
            depthPrepassMs: +(devPerf.windowDepthSumMs / wf).toFixed(2),
            mainRenderMs: +(devPerf.windowMainSumMs / wf).toFixed(2),
            scenePassMs: +(devPerf.windowScenePassSumMs / wf).toFixed(2),
            postPassMs: +(devPerf.windowPostPassSumMs / wf).toFixed(2),
            shaftPassMs: +(devPerf.windowShaftSumMs / wf).toFixed(2),
            totalCpuRenderMs: +((devPerf.windowDepthSumMs + devPerf.windowMainSumMs + devPerf.windowShaftSumMs) / wf).toFixed(2),
            shadowUpdateRate: +(devPerf.windowShadowUpdates / wf).toFixed(2),
            drawCalls: devPerf.lastDrawCalls,
            triangles: devPerf.lastTriangles,
          })
          devPerf.lastPublishMs = nowMs
          devPerf.windowFrames = 0; devPerf.windowIntervalCount = 0; devPerf.windowIntervalSumMs = 0
          devPerf.windowSimSumMs = 0; devPerf.windowPhysicsSumMs = 0; devPerf.windowLabelsSumMs = 0
          devPerf.windowDepthSumMs = 0; devPerf.windowMainSumMs = 0
          devPerf.windowScenePassSumMs = 0; devPerf.windowPostPassSumMs = 0
          devPerf.windowShaftSumMs = 0; devPerf.windowShadowUpdates = 0
        }
      }
      if ((lookDevConfig || devPerf) && renderer.info) renderer.info.autoReset = previousInfoAutoReset
    }
    if (lookDevConfig) {
      const elapsedMs = Math.max(0, performance.now() - renderStartedAt)
      recordLookDevSample(lookDevCpuRenderSamples, elapsedMs)
      if (lookDevCaptureRequested) recordLookDevSample(lookDevFrozenRenderSamples, elapsedMs)
    }
  }
  // Distance LOD (AQ-76 AC #1), evaluated at the ~0.24 s label cadence
  // using the already-computed projection depth — no extra raycast. Depth
  // is camera z (9) minus fish z, so it spans the real 6.2-13.6 range.
  // The tier only sets the animation rate now (LOD1 = half clip rate);
  // there is no sprite swap any more, so a distant fish keeps its GLB.
  function evaluateFishLod() {
    const lodBias = QUALITY_TIERS[qualityTier].lodBias
    for (const item of fish) {
      if (item.fallback || !item.lodModel) continue
      const depth = camera.position.z - item.root.position.z
      const projected = projectedFishLengthPx(effectiveRenderLength(item), height, camera.fov, depth)
      const next = selectFishLod(depth, projected, item.lod, lodBias)
      if (next !== item.lod) item.lod = next
    }
  }
  // Adaptive quality (AQ-76 AC #3): sample every rAF interval, but never
  // let hidden/paused/reduced-motion frames count as load — the controller
  // drops those and clears its window.
  let lastTickTimestamp: number | undefined
  function applyQualityTier(tier: QualityTier) {
    qualityTier = tier
    const spec = QUALITY_TIERS[tier]
    // Both renderers resize the drawing buffer in setPixelRatio. A full
    // resize() would also revalidate the habitat and draw a second frame.
    const ratio = Math.min(devicePixelRatio, spec.pixelRatioCap)
    if (renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio)
      resizeShaftPass()
    }
    // WebGPU includes castShadow in every lit pipeline's cache key.
    // Keep sampling the existing map and adapt its refresh cadence instead.
    if (gl && keyLight.castShadow !== spec.webglShadows) {
      keyLight.castShadow = spec.webglShadows
      shadowRefreshRequired = true
    }
  }
  // Debug FPS counter (AQ-83 AC #2/#4): a read-only observer of the same
  // frame intervals the adaptive-quality controller already consumes. It
  // pushes a smoothed sample at ~3 Hz and never touches animation rates,
  // LOD, or the tick loop's structure.
  const frameRateSampler = new FrameRateSampler()
  let lastFrameRatePushMs = 0
  function tick(now: number) {
    if (lookDevConfig) {
      if (lookDevLastRafTime !== undefined && now >= lookDevLastRafTime) recordLookDevSample(lookDevRafSamples, now - lookDevLastRafTime)
      lookDevLastRafTime = now
      lastTickTimestamp = now
      if (!document.hidden && loaded && !lookDevContextLost) render(0, true)
      return
    }
    const steps = consumeFrameSteps(clock, now)
    if (lastTickTimestamp !== undefined && now > lastTickTimestamp) {
      const intervalMs = now - lastTickTimestamp
      const excluded = document.hidden || paused || Boolean(reducedMotionQuery?.matches)
      qualityController?.recordFrameInterval(intervalMs, now, excluded)
      frameRateSampler.record(intervalMs, excluded)
      if (devPerf && !excluded) {
        devPerf.intervalCount++
        devPerf.intervalSumMs += intervalMs
        devPerf.intervalRing.push(intervalMs)
        if (devPerf.intervalRing.length > 240) devPerf.intervalRing.shift()
        devPerf.windowIntervalCount++
        devPerf.windowIntervalSumMs += intervalMs
      }
      if (onFrameRate && now - lastFrameRatePushMs >= FRAME_RATE_PUSH_INTERVAL_MS) {
        lastFrameRatePushMs = now
        onFrameRate(frameRateSampler.sample())
      }
      const nextTier = qualityController?.evaluate(now) ?? qualityTier
      // A pixel-ratio change clears the canvas. Apply it on a drawing tick.
      if (steps && nextTier !== qualityTier) applyQualityTier(nextTier)
    }
    lastTickTimestamp = now
    if (steps) render(steps)
  }
  function syncLoop() {
    if (disposed || failed) return
    suspendFrameClock(clock)
    if (lookDevConfig) {
      renderer.setAnimationLoop(document.hidden || lookDevContextLost ? null : tick)
      return
    }
    if (!canRunFishSceneLoop(paused, document.hidden, spawnUnavailable)) {
      pointerPresence.clear()
      renderer.setAnimationLoop(null)
      // Sampling stops with the loop; report the suspension so the HUD
      // badge shows Paused / Suspended instead of a frozen FPS value.
      onFrameRate?.(null)
      if (!document.hidden && !spawnUnavailable) render(0, true)
    }
    else renderer.setAnimationLoop(tick)
  }
  let narrow = false
  function resizeShaftPass() {
    if (!shaftPass) return
    const bufferSize = renderer.getDrawingBufferSize(new THREE.Vector2())
    shaftPass.setSize(bufferSize.x, bufferSize.y)
  }
  function resize() {
    if (disposed || failed) return
    const nextWidth = Math.max(1, canvas.parentElement!.clientWidth), nextHeight = Math.max(1, canvas.parentElement!.clientHeight)
    const sizeChanged = width !== nextWidth || height !== nextHeight
    if (lookDevConfig && sizeChanged) { lookDevReady = false; lookDevNeedsStaging = true; lookDevResetTiming() }
    if (sizeChanged) {
      particleBuffersDirty = true
      uiObstaclesDirty = true
      shadowRefreshRequired = true
    }
    width = nextWidth; height = nextHeight
    camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false)
    resizeShaftPass()
    const wantedLayout = reefLayoutForWidth(width, height)
    const layoutChanged = loaded && activeReefLayout !== wantedLayout && readyReefLayouts.has(wantedLayout)
    if (loaded && activeReefLayout !== wantedLayout && !layoutChanged && failedReefLayout !== wantedLayout) {
      // Keep the current habitat valid until the alternate geometry is ready.
      // Multiple observer callbacks share the request, including when the user
      // resizes back and forth before an asset has finished loading.
      if (pendingReefLayout !== wantedLayout) {
        pendingReefLayout = wantedLayout
        void ensureReefLayout(wantedLayout).then(() => {
          pendingReefLayout = undefined
          if (reefLayoutForWidth(width, height) === wantedLayout) resize()
        }).catch(error => {
          pendingReefLayout = undefined
          failedReefLayout = wantedLayout
          console.warn('Aquarium could not load the alternate reef layout', error)
          if (reefLayoutForWidth(width, height) === wantedLayout) resize()
        })
      }
      if (!spawnUnavailable) render(0, true)
      return
    }
    if (layoutChanged) activeReefLayout = wantedLayout
    if (activeReefLayout === wantedLayout) failedReefLayout = undefined
    // The nearest fish depth controls the safe horizontal envelope, so depth
    // changes cannot send an otherwise in-bounds fish beyond the view edge.
    // AQ-62: the envelope is measured from the overview camera distance,
    // not the live camera — zooming in must not shrink the fish roaming
    // volume or trigger a habitat rebuild.
    const halfWidth = overviewHalfWidthAtDepth(camera.aspect, -1.35)
    const newNarrow = isNarrowPortraitStage(width, height)
    // Ultrawide mobile landscape stages (e.g. rotated 402x874 -> 874x402, aspect 2.17)
    // see wider than the 16:10 default 7.8 m side glass at the back wall (z = -5.48).
    // Expand the enclosure seamlessly while preserving exact 7.8 m bounds at 1440x900 (AQ-159).
    const backFrustumHalfWidth = (DEFAULT_CAMERA_DISTANCE_M - (-5.48)) * Math.tan(OVERVIEW_CAMERA_FOV_DEGREES * Math.PI / 360) * camera.aspect
    const enclosureMinHalfWidth = newNarrow
      ? undefined
      : backFrustumHalfWidth + 0.12 <= 7.8
        ? 7.8
        : Math.ceil((backFrustumHalfWidth + 0.35) * 4) / 4
    // In narrow portrait viewports (402x874), clamp the front fish depth plane so large tangs
    // stay over the reef instead of swimming right against the narrow 39-deg camera lens (AQ-117).
    const maxFishZ = newNarrow ? 1.15 : 2.8
    habitat.bounds = { min: { x: -halfWidth, y: -2.25, z: -4.6 }, max: { x: halfWidth, y: Math.min(2.35, optics.surfaceY - 0.45), z: maxFishZ } }
    habitat.maxAbsXAtDepth = z => Math.min(halfWidth, overviewHalfWidthAtDepth(camera.aspect, z))
    if (glassLayoutNarrow !== newNarrow || glassLayoutHalfWidth !== enclosureMinHalfWidth) {
      const enclosureLayout = glassEnclosureLayout(newNarrow, optics.surfaceY, enclosureMinHalfWidth)
      glassEnclosure.setLayout(newNarrow, enclosureMinHalfWidth)
      gpu?.prepare(glassEnclosure.group)
      gpu?.prepare(sandBed.group)
      waterSurfaceController.setLayout(enclosureLayout)
      rear.scale.set((enclosureLayout.halfWidth * 2 + 2.5) / 12, (enclosureLayout.surfaceY - enclosureLayout.bottomY + 4.4) / 5.4, 1)
      rear.position.set(0, (enclosureLayout.surfaceY + 3.6 + enclosureLayout.bottomY) / 2, -5.5)
      const widePlaneScaleX = enclosureLayout.halfWidth <= 7.8 ? 1 : (enclosureLayout.halfWidth * 2 + 2) / 16
      hazePlane.scale.x = widePlaneScaleX
      shaftPlane.scale.x = widePlaneScaleX
      freezeStaticMatrixSubtree(rear)
      freezeStaticMatrixSubtree(hazePlane)
      freezeStaticMatrixSubtree(shaftPlane)
      glassLayoutNarrow = newNarrow
      glassLayoutHalfWidth = enclosureMinHalfWidth
    }
    const wallLayout = glassEnclosureLayout(newNarrow, optics.surfaceY, enclosureMinHalfWidth)
    pump?.setLayout(wallLayout, camera.aspect, height)
    reservoir?.setLayout(wallLayout, camera.aspect, height)
    heater?.setLayout(wallLayout, camera.aspect, height)
    syncWallHeaterObstacle()
    const recoveringFromUnavailableSpawn = spawnUnavailable
    let rebuildSucceeded: boolean | undefined
    // AQ-73: the sand bed follows the single-/dual-island layout with the
    // habitat; setLayout is a no-op when the layout already matches.
    syncSandLayout(activeReefLayout === 'legacy-narrow' || (activeReefLayout !== 'legacy-wide' && newNarrow), enclosureMinHalfWidth)
    const habitatLayoutChanged = narrow !== newNarrow || layoutChanged
    if (loaded && (habitatLayoutChanged || (spawnUnavailable && sizeChanged) || [...fish, ...schoolmates].some(item => !isSafeCurrentInhabitantPosition(item)))) {
      narrow = newNarrow
      rebuildHabitat()
      if (failed) return
      rebuildSucceeded = rebuildFish()
      if (habitatLayoutChanged) captureWaterRadianceForHabitatLayout()
      if (rebuildSucceeded !== undefined) status(fishSceneStatus(!rebuildSucceeded))
    }
    if (recoveringFromUnavailableSpawn && rebuildSucceeded === true) syncLoop()
    if (lookDevConfig) applyLookDevCamera()
    if (!spawnUnavailable) render(0, true)
    if (lookDevConfig) settleLookDevReadiness()
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas.parentElement!); resize()
  // Physically turning a phone between portrait (402x874 rotated) and landscape
  // (874x402 unrotated) keeps the stage's local dimensions identical while flipping
  // CSS rotation, so listen to the rotation media query to refresh HUD obstacles (AQ-159).
  const mobileRotateQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(MOBILE_ROTATE_MEDIA_QUERY)
    : undefined
  mobileRotateQuery?.addEventListener('change', () => {
    uiObstaclesDirty = true
    if (!disposed && !failed && width > 0 && height > 0) positionLabels(true)
  }, { signal: abort.signal })
  document.addEventListener('visibilitychange', () => {
    syncLoop()
    if (!document.hidden) settleLookDevReadiness()
  }, { signal: abort.signal })
  if (waterDisturbances) {
    reducedMotionQuery?.addEventListener('change', () => {
      if (paused && !document.hidden && !spawnUnavailable) render(0, true)
    }, { signal: abort.signal })
  }
  // Camera zoom input (AQ-62 AC #1/#2): wheel zooms toward the cursor,
  // drag pans while zoomed, pinch zooms on touch. The canvas itself has
  // pointer-events: none, so listeners live on the section (the canvas
  // parent), which also receives events bubbling from the link layer. A drag
  // never starts on a fish link (event target closest('a')), so panning
  // cannot steal a click; a drag that ends over a link is suppressed by a
  // capture-phase click guard. At the overview, drag does nothing — the
  // scene behaves exactly as before zooming existed.
  const zoomHost = canvas.parentElement!
  const zoomPointers = new Map<number, { x: number; y: number }>()
  let zoomDragged = false
  let zoomDragDistancePx = 0
  let zoomPinchDistance: number | undefined
  let zoomPinchMidpoint: { x: number; y: number } | undefined
  function zoomNdc(clientX: number, clientY: number) {
    const box = canvas.getBoundingClientRect()
    const { ndcX, ndcY } = clientPointToStage(box, clientX, clientY, isElementInRotatedStage(canvas), { width, height })
    return { x: ndcX, y: ndcY }
  }
  let equipmentListener: ((kind: EquipmentKind) => void) | undefined
  let inspectedEquipment: EquipmentKind | undefined
  function hardwareRay(event: MouseEvent) {
    if (!(event.target instanceof Element)
      || event.target.closest('a, button, .equipment-inspection, .fish-inspect-card, .aquarium-zoom-controls, .aquarium-controls, .demo-stocking-popover, .aquarium-toast-region')) return undefined
    const ndc = zoomNdc(event.clientX, event.clientY)
    ray.setFromCamera(ndcSample.set(ndc.x, ndc.y), camera)
    return ray.ray
  }
  function equipmentAt(event: MouseEvent): EquipmentKind | undefined {
    const target = hardwareRay(event)
    if (!target) return
    if (pump?.hit(target)) return 'pump'
    if (reservoir?.hit(target)) return 'reservoir'
    if (heater?.hit(target)) return 'heater'
  }
  function inspectHardware(hovered?: EquipmentKind) {
    const kind = inspectedEquipment ?? hovered
    const changedPump = pump?.inspect(kind === 'pump') ?? false
    const changedReservoir = reservoir?.inspect(kind === 'reservoir') ?? false
    const changedHeater = heater?.inspect(kind === 'heater') ?? false
    if ((changedPump || changedReservoir || changedHeater) && paused && !document.hidden) render(0, true)
  }
  zoomHost.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') inspectHardware()
  }, { signal: abort.signal })
  zoomHost.addEventListener('click', event => {
    if (!loaded || disposed || failed || event.defaultPrevented || zoomDragged || event.button !== 0) return
    if (!pump?.group.visible && !reservoir?.group.visible && !heater?.group.visible) return
    const hit = equipmentAt(event)
    if (hit && nearest(event.clientX, event.clientY)) return
    inspectHardware(hit)
    if (hit) {
      event.preventDefault() // A tap on tank hardware is not a feeding or zoom-reset gesture.
      equipmentListener?.(hit)
    }
  }, { signal: abort.signal })
  function projectClientToFrontGlassWorld(clientX: number, clientY: number) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null
    const ndc = zoomNdc(clientX, clientY)
    ray.setFromCamera(ndcSample.set(ndc.x, ndc.y), camera)
    const minZ = habitat.bounds.min.z + 0.35
    const maxZ = habitat.bounds.max.z - 0.12
    if (minZ > maxZ) return null
    const targetZ = Math.min(
      maxZ,
      Math.max(minZ, isOverviewZoomState(cameraZoomCurrent) ? Math.min(maxZ, 1.85) : cameraZoomCurrent.targetZ + 1.45),
    )
    pointerGlassPlane.setComponents(0, 0, 1, -targetZ)
    if (!ray.ray.intersectPlane(pointerGlassPlane, pointerGlassHit)) return null
    const depthMaxAbsX = habitat.maxAbsXAtDepth ? habitat.maxAbsXAtDepth(targetZ) : Math.max(Math.abs(habitat.bounds.min.x), Math.abs(habitat.bounds.max.x))
    const minX = Math.max(habitat.bounds.min.x + 0.15, -depthMaxAbsX + 0.15)
    const maxX = Math.min(habitat.bounds.max.x - 0.15, depthMaxAbsX - 0.15)
    const minY = habitat.bounds.min.y + 0.15
    const maxY = habitat.bounds.max.y - 0.15
    if (minX > maxX || minY > maxY) return null
    return {
      x: Math.min(maxX, Math.max(minX, pointerGlassHit.x)),
      y: Math.min(maxY, Math.max(minY, pointerGlassHit.y)),
      z: targetZ,
    }
  }
  zoomHost.addEventListener('wheel', event => {
    if (event.target instanceof Element && event.target.closest('dialog, .equipment-inspection, .demo-stocking-popover')) return
    event.preventDefault()
    const ndc = zoomNdc(event.clientX, event.clientY)
    const nextDistance = cameraZoomDesired.distance * Math.exp(event.deltaY * 0.0012)
    if (event.deltaY > 0 && nextDistance >= MAX_CAMERA_DISTANCE_M - 0.001) {
      const wasFollowing = followingServiceId !== undefined
      const wasZoomed = !isOverviewZoomState(cameraZoomDesired)
      followingServiceId = undefined
      setCameraZoomDesired({ ...DEFAULT_CAMERA_ZOOM_STATE })
      if (wasFollowing || wasZoomed) emitCameraFollowChange('zoom-out')
      return
    }
    if (followingServiceId) {
      const isZoomed = setCameraZoomDesired({ ...cameraZoomDesired, distance: nextDistance })
      if (!isZoomed) {
        followingServiceId = undefined
        emitCameraFollowChange('zoom-out')
      }
      return
    }
    const wasZoomed = !isOverviewZoomState(cameraZoomDesired)
    const isZoomed = setCameraZoomDesired(zoomToCursor(cameraZoomDesired, camera.aspect, camera.fov, ndc.x, ndc.y, nextDistance))
    if (isZoomed !== wasZoomed) emitCameraFollowChange(isZoomed ? 'zoom-in' : 'zoom-out')
  }, { passive: false, signal: abort.signal })
  zoomHost.addEventListener('pointerdown', event => {
    pointerPresence.setTarget(null)
    if (event.target instanceof Element && event.target.closest('a, button, dialog, .equipment-inspection, .fish-inspect-card, .aquarium-zoom-controls, .aquarium-controls, .demo-stocking-popover, .aquarium-toast-region')) return
    if (zoomPointers.size === 0) { zoomDragged = false; zoomDragDistancePx = 0 }
    zoomPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (zoomPointers.size === 2) {
      const [first, second] = [...zoomPointers.values()]
      zoomPinchDistance = Math.hypot(first!.x - second!.x, first!.y - second!.y)
      zoomPinchMidpoint = { x: (first!.x + second!.x) / 2, y: (first!.y + second!.y) / 2 }
    }
  }, { signal: abort.signal })
  zoomHost.addEventListener('pointermove', event => {
    const previous = zoomPointers.get(event.pointerId)
    if (!previous) {
      if ((pump?.group.visible || reservoir?.group.visible || heater?.group.visible) && event.pointerType === 'mouse') {
        inspectHardware(equipmentAt(event))
      }
      return
    }
    const rotated = isElementInRotatedStage(zoomHost)
    const moved = clientDeltaToStageDelta(event.clientX - previous.x, event.clientY - previous.y, rotated)
    zoomPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (zoomPointers.size === 2 && zoomPinchDistance !== undefined && zoomPinchMidpoint !== undefined) {
      const [first, second] = [...zoomPointers.values()]
      const nextDistance = Math.hypot(first!.x - second!.x, first!.y - second!.y)
      if (nextDistance <= 0 || zoomPinchDistance <= 0) return
      const midpoint = { x: (first!.x + second!.x) / 2, y: (first!.y + second!.y) / 2 }
      const previousMidpoint = zoomPinchMidpoint
      const targetDistance = cameraZoomDesired.distance * (zoomPinchDistance / nextDistance)
      zoomPinchDistance = nextDistance
      zoomPinchMidpoint = midpoint
      zoomDragged = true
      if (targetDistance >= MAX_CAMERA_DISTANCE_M - 0.001) {
        const wasFollowing = followingServiceId !== undefined
        const wasZoomed = !isOverviewZoomState(cameraZoomDesired)
        followingServiceId = undefined
        setCameraZoomDesired({ ...DEFAULT_CAMERA_ZOOM_STATE })
        if (wasFollowing || wasZoomed) emitCameraFollowChange('zoom-out')
        return
      }
      const ndc = zoomNdc(midpoint.x, midpoint.y)
      const next = zoomToCursor(cameraZoomDesired, camera.aspect, camera.fov, ndc.x, ndc.y, targetDistance)
      // Pinch also pans toward the midpoint's drift so the content tracks
      // both fingers instead of only zooming about the screen centre.
      const pinchDrift = clientDeltaToStageDelta(midpoint.x - previousMidpoint.x, midpoint.y - previousMidpoint.y, rotated)
      const panned = panCameraZoomState(next, camera.fov, height, pinchDrift.dx, pinchDrift.dy)
      const wasFollowing = followingServiceId !== undefined
      const wasZoomed = !isOverviewZoomState(cameraZoomDesired)
      followingServiceId = undefined
      const isZoomed = setCameraZoomDesired(panned)
      if (wasFollowing) emitCameraFollowChange('pan')
      else if (isZoomed !== wasZoomed) emitCameraFollowChange(isZoomed ? 'zoom-in' : 'zoom-out')
      return
    }
    if (zoomPointers.size !== 1 || isOverviewZoomState(cameraZoomDesired)) return
    zoomDragDistancePx += Math.abs(moved.dx) + Math.abs(moved.dy)
    if (zoomDragDistancePx > 6) {
      zoomDragged = true
      if (followingServiceId !== undefined) {
        followingServiceId = undefined
        emitCameraFollowChange('pan')
      }
    } else if (followingServiceId !== undefined) {
      return
    }
    setCameraZoomDesired(panCameraZoomState(cameraZoomDesired, camera.fov, height, moved.dx, moved.dy))
  }, { signal: abort.signal })
  function zoomEndPointer(event: PointerEvent) {
    zoomPointers.delete(event.pointerId)
    if (zoomPointers.size < 2) { zoomPinchDistance = undefined; zoomPinchMidpoint = undefined }
    if (zoomPointers.size === 0) {
      zoomDragDistancePx = 0
      // The click guard below clears zoomDragged when it suppresses a click;
      // this timeout covers a drag with no following click (release outside
      // the section) so a later genuine click is never swallowed.
      setTimeout(() => { zoomDragged = false }, 350)
    }
  }
  zoomHost.addEventListener('pointerup', zoomEndPointer, { signal: abort.signal })
  zoomHost.addEventListener('pointercancel', zoomEndPointer, { signal: abort.signal })
  zoomHost.addEventListener('click', event => {
    if (!zoomDragged) return
    zoomDragged = false
    event.preventDefault()
    event.stopPropagation()
  }, { capture: true, signal: abort.signal })
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    if (lookDevConfig) {
      lookDevContextLost = true
      lookDevReady = false
      lookDevResetTiming()
      syncLoop()
      return
    }
    failed = true; renderer.setAnimationLoop(null); status('failed')
  }, { signal: abort.signal })
  canvas.addEventListener('webglcontextrestored', () => {
    if (!lookDevConfig || disposed) return
    glassEnclosure.invalidate()
    shaftPass?.invalidateDepth()
    lookDevContextLost = false
    lookDevReady = false
    lookDevResetTiming()
    applyLookDevCamera()
    syncLoop()
    settleLookDevReadiness()
  }, { signal: abort.signal })
  let lookDevBridge: LookDevBridge | undefined
  if (import.meta.env.DEV && lookDevConfig) {
    lookDevBridge = Object.freeze({
      ready: waitForLookDevReady,
      state: lookDevSnapshot,
      renderFrozen() {
        if (!lookDevSnapshot().ready) throw new Error('Look-dev capture is not ready; wait for bridge.ready() first.')
        lookDevCaptureRequested = true
        try { render(0, true) }
        finally { lookDevCaptureRequested = false }
        return lookDevSnapshot()
      },
      setPreset(preset: LookDevPreset) {
        if (!(LOOKDEV_PRESETS as readonly string[]).includes(preset)) return lookDevSnapshot()
        lookDevPreset = preset
        lookDevReady = false
        lookDevResetTiming()
        applyLookDevCamera()
        settleLookDevReadiness()
        return lookDevSnapshot()
      },
      setSubject(subjectId?: string) {
        if (subjectId !== undefined && !fish.some(item => item.service.id === subjectId)) return false
        if (lookDevSubjectId === subjectId) return true
        lookDevSubjectId = subjectId
        lookDevReady = false
        lookDevResetTiming()
        applyLookDevCamera()
        settleLookDevReadiness()
        return true
      },
      setTime(timeSeconds: number) {
        if (!Number.isFinite(timeSeconds) || timeSeconds < 0 || timeSeconds > 3600) return false
        lookDevTimeSeconds = timeSeconds
        for (const item of [...fish, ...schoolmates]) {
          item.clipPlayer?.seek(timeSeconds)
          item.turningRig?.pectoralStroke?.seek(timeSeconds)
          item.flex?.seek(timeSeconds)
        }
        lookDevReady = false
        lookDevResetTiming()
        settleLookDevReadiness()
        return true
      },
      triggerClamFlinch() {
        if (!gpu) return false
        const triggered = clamReaction.triggerTap({ force: true })
        if (triggered) {
          const snap = clamReaction.getSnapshot()
          gpu.setClamReaction?.(snap.retract, snap.breathTime)
        }
        return triggered
      },
    })
    window.__AQUARIUM_LOOKDEV__ = lookDevBridge
  }
  async function loadModel(url: string): Promise<GLTF> {
    const model = await loader.loadAsync(url)
    try {
      validateAquariumModel(model)
      return model
    } catch (error) {
      disposeTree(model.scene, environmentMap?.texture)
      throw error
    }
  }
  // Per-asset fish load with failure isolation (AQ-76 AC #2): a single GLB
  // failure logs a warning and leaves that species on its thumbnail sprite
  // instead of failing the whole scene, as the old single Promise.all did.
  // A load that finishes after disposal disposes its GLB instead of adding it.
  async function loadFishModel(id: string) {
    const lookDevKey = `fish:${id}`
    beginLookDevAsset(lookDevKey)
    try {
      const url = isRioNegroSpeciesId(id) ? RIO_NEGRO_FISH_MODEL_URLS[id] : fishModelUrl(id, !!gpu)
      const model = await loadModel(url)
      if (disposed || failed) { disposeTree(model.scene, environmentMap?.texture); finishLookDevAsset(lookDevKey); return undefined }
      gpu?.prepareFish(id, model.scene, model.animations[0])
      loadedAssets.add(model)
      finishLookDevAsset(lookDevKey)
      return model
    } catch (error) {
      finishLookDevAsset(lookDevKey, true)
      console.warn(id === SNOWFLAKE_MORAY_EEL_ID
        ? 'Snowflake moray model failed to load; native service access remains available'
        : 'Fish model failed to load; keeping thumbnail fallback', id, error)
      return undefined
    }
  }
  // Background lazy-load queue (AQ-76 AC #2): at most 2 GLBs in flight,
  // driven by requestIdleCallback with a setTimeout fallback. Species with
  // no configured service are never queued. A species
  // whose inhabitant is currently off-screen (no valid link projection)
  // stays queued until it re-enters; the queue is re-pumped on the ~0.24 s
  // label cadence.
  function enqueueLazyFishLoads(fishIds: readonly string[]) {
    // initialize() enqueues the latest roster once the initial models settle.
    if (!loaded) return
    const pending = orderLazyLoadQueue(
      fishIds.filter(id => !modelBases.has(id) && !lazyActiveLoads.has(id) && !lazyQueue.includes(id)),
      services.map(service => service.fishId),
    )
    lazyQueue.push(...pending)
    scheduleLazyPump()
  }
  function scheduleLazyPump() {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => pumpLazyLoads(), { timeout: 1000 })
    else setTimeout(() => pumpLazyLoads(), 50)
  }
  function pumpLazyLoads() {
    if (!loaded || disposed || failed || lazyQueue.length === 0) return
    while (lazyActiveLoads.size < LAZY_MAX_CONCURRENT_LOADS && lazyQueue.length > 0) {
      const inhabitants = [...fish, ...schoolmates]
      // Keep off-screen species queued, while allowing later visible
      // species to load. Any member of a species can make it visible.
      const queueIndex = lazyQueue.findIndex(id => {
        const matches = inhabitants.filter(item => effectiveVisualSpeciesId(item) === id)
        return modelBases.has(id) || matches.length === 0 || Boolean(lookDevConfig)
          || matches.some(item => {
            const bounds = projectFishLinkBounds(fishLinkPoint(item), camera, width, height, isRioNegroSpeciesId(id) ? rioNegroFishRenderLength(id) : fishRenderLength(id), projected)
            return bounds && bounds.x < width && bounds.y < height
              && bounds.x + bounds.width > 0 && bounds.y + bounds.height > 0
          })
      })
      if (queueIndex < 0) break
      const [id] = lazyQueue.splice(queueIndex, 1)
      const targets = inhabitants.filter(item => effectiveVisualSpeciesId(item) === id && item.fallback)
      if (modelBases.has(id)) { targets.forEach(swapFallbackToGlb); continue }
      const authoredResidentWithoutSprite = !isRioNegroMode() && id === SNOWFLAKE_MORAY_EEL_ID && services.some(service => service.fishId === id)
      if (targets.length === 0 && !authoredResidentWithoutSprite) continue
      lazyActiveLoads.add(id)
      void loadFishModel(id).then(model => {
        lazyActiveLoads.delete(id)
        if (disposed || failed) { if (model) disposeTree(model.scene, environmentMap?.texture); return }
        if (model) {
          modelBases.set(id, model)
          for (const target of [...fish, ...schoolmates]) {
            if (effectiveVisualSpeciesId(target) === id && target.fallback) swapFallbackToGlb(target)
          }
          if (!isRioNegroMode() && id === SNOWFLAKE_MORAY_EEL_ID) {
            const reconciled = reconcileFish()
            if (reconciled !== undefined) status(fishSceneStatus(!reconciled))
          }
          if (!document.hidden) render(0, true)
        }
        settleLookDevReadiness()
        scheduleLazyPump()
      })
    }
  }
  function loadSceneAsset(url: string): Promise<GLTF> {
    const started = sceneAssetLoads.get(url)
    if (started) return started
    const lookDevKey = `scene:${url}`
    beginLookDevAsset(lookDevKey)
    const request = loadModel(url).then(model => {
      if (disposed || failed) disposeTree(model.scene, environmentMap?.texture)
      else loadedAssets.add(model)
      finishLookDevAsset(lookDevKey)
      return model
    }).catch(error => {
      sceneAssetLoads.delete(url)
      finishLookDevAsset(lookDevKey, true)
      throw error
    })
    sceneAssetLoads.set(url, request)
    return request
  }
  async function loadRockDetail() {
    if (rockDetailMap) return
    const url = new URL('../assets/corals/textures/coral-ground-detail.jpg', import.meta.url).href
    beginLookDevAsset(url)
    try {
      const texture = await new THREE.TextureLoader().loadAsync(url)
      if (disposed || failed) texture.dispose()
      else {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        rockDetailMap = texture
      }
      finishLookDevAsset(url)
    } catch {
      // The procedural rock is also the fallback for a failed detail map.
      finishLookDevAsset(url, true)
    }
  }
  function ensureReefLayout(layout: ReefLayout): Promise<void> {
    const started = reefLayoutLoads.get(layout)
    if (started) return started
    const request = (async () => {
      if (layout === 'reef-fresh') {
        const base = typeof import.meta.env?.BASE_URL === 'string' ? import.meta.env.BASE_URL : '/'
        const urls = reefFreshAssetUrls(reefQuality, base, !!gpu)
        const loadWithFallback = async (primary: string, fallback: string): Promise<GLTF> => {
          try {
            return await loadSceneAsset(primary)
          } catch (error) {
            if (disposed || failed) throw error
            // With no lower tier available, retry a transient image decode once.
            if (primary === fallback && !(error instanceof MissingModelTexture)) throw error
            console.warn(`Reef asset unavailable (${primary}), loading the Standard asset`, error)
            return loadSceneAsset(fallback)
          }
        }
        const coralLoads = Object.entries(urls.corals).map(async ([id, primaryUrl]) => {
          const fallbackUrl = REEF_FRESH_CORAL_URLS[id] ?? primaryUrl
          const model = await loadWithFallback(primaryUrl, fallbackUrl)
          coralTemplates.set(id, model.scene)
        })
        await Promise.all([
          loadRockDetail(),
          reefQuality === 'max' && (gpu
            ? import('../assets/reef-fresh/overview-webgpu.json')
            : import('../assets/reef-fresh/overview.json'))
            .then(({ default: masks }) => { reefOverview = masks })
            .catch(() => { /* The full mesh works without the optional masks. */ }),
          loadReefVisibility(!!gpu).then(grid => {
            if (disposed) grid?.dispose()
            else reefVisibility = grid
          }),
          loadWithFallback(urls.liverock, REEF_FRESH_LIVEROCK_URL).then(model => { reefFreshLiverockBase = model }),
          loadWithFallback(urls.rubble, REEF_FRESH_RUBBLE_URL).then(model => { reefFreshRubbleBase = model }),
          ...(gpu ? [
            loadSceneAsset(FEATHER_DUSTER_COLONY_URL)
              .then(model => { featherDusterTemplate = model.scene })
              .catch(() => { /* Optional WebGPU feather duster colony enhancement */ }),
          ] : []),
          ...coralLoads,
        ])
        readyReefLayouts.add('reef-fresh')
        return
      }
      const wideLegacy = layout === 'legacy-wide'
      const coralIds = layout === 'nsa' ? NSA_REVIEW_CORAL_LAYOUTS.flatMap(({ islandId, mounts }) => {
        const encrustingFaceSites = NSA_ENCRUSTING_FACE_SITES[islandId]
        return coralTemplateIdsForAssembly(mounts, {
          companionIsland: encrustingFaceSites ? 'right' : undefined,
          includeScatter: Boolean(encrustingFaceSites), encrustingFaceSites,
        })
      }) : [
        ...coralTemplateIdsForAssembly(DEFAULT_LEFT_ISLAND_MOUNTS, {
          companionIsland: 'left', encrustingFaceSites: wideLegacy ? WIDE_ISLAND_ENCRUSTING_SITES.left : undefined,
        }),
        ...(wideLegacy ? [
          ...coralTemplateIdsForAssembly(DEFAULT_RIGHT_ISLAND_MOUNTS, {
            companionIsland: 'right', encrustingFaceSites: WIDE_ISLAND_ENCRUSTING_SITES.right,
          }),
          ...coralTemplateIdsForAssembly(CENTER_ARCH_MOUNTS, { includeScatter: false }),
        ] : []),
      ]
      const coralLoads = [...new Set(coralIds)].map(async id => {
        const url = MODULAR_CORAL_ASSET_URLS[id]
        if (!url) throw new Error(`Missing coral asset URL for ${id}`)
        const model = await loadSceneAsset(url)
        coralTemplates.set(id, model.scene)
      })
      await Promise.all([
        ...coralLoads,
        ...(layout === 'nsa' ? [loadSceneAsset(NSA_KIT_URL).then(model => { nsaKitBase = model })] : [
          sandBed.loadSurfaceMaps(),
          loadSceneAsset(LIVE_ROCK_ISLAND_URLS.left).then(model => { rockIslandLeftBase = model }),
          loadSceneAsset(RUBBLE_TALUS_URL).then(model => { rubbleTalusBase = model }),
          loadRockDetail(),
          ...(wideLegacy ? [
            loadSceneAsset(LIVE_ROCK_ISLAND_URLS.right).then(model => { rockIslandRightBase = model }),
            loadSceneAsset(CENTER_ARCH_URL).then(model => { centerArchBase = model }),
          ] : []),
        ]),
      ])
      readyReefLayouts.add(layout)
      if (wideLegacy) readyReefLayouts.add('legacy-narrow')
    })().catch(error => {
      reefLayoutLoads.delete(layout)
      throw error
    })
    reefLayoutLoads.set(layout, request)
    return request
  }
  let rioNegroAssetsLoad: Promise<void> | undefined
  function ensureRioNegroAssets(): Promise<void> {
    if (rioNegroHardscapeTemplates && RIO_NEGRO_SPECIES.every(sp => modelBases.has(sp.id))) {
      return Promise.resolve()
    }
    if (rioNegroAssetsLoad) return rioNegroAssetsLoad
    const request = (async () => {
      const [buttressLeft, galhadaRight, surfaceCurtain, backgroundForest, leafLitterKit, floatingFrogbit, igapoBranches, submergedPlants, ...fishModels] = await Promise.all([
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.buttressLeft),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.galhadaRight),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.surfaceCurtain),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.backgroundForest),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.leafLitterKit),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.floatingFrogbit),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.igapoBranches),
        loadSceneAsset(RIO_NEGRO_HARDSCAPE_URLS.submergedPlants),
        ...RIO_NEGRO_SPECIES.map(sp => (modelBases.has(sp.id) ? Promise.resolve(modelBases.get(sp.id)) : loadFishModel(sp.id))),
      ])
      if (disposed || failed) return
      rioNegroHardscapeTemplates = {
        buttressLeft: buttressLeft.scene,
        galhadaRight: galhadaRight.scene,
        surfaceCurtain: surfaceCurtain.scene,
        backgroundForest: backgroundForest.scene,
        leafLitterKit: leafLitterKit.scene,
        floatingFrogbit: floatingFrogbit.scene,
        igapoBranches: igapoBranches.scene,
        submergedPlants: submergedPlants.scene,
      }
      RIO_NEGRO_SPECIES.forEach((sp, i) => {
        const model = fishModels[i]
        if (model) modelBases.set(sp.id, model)
      })
    })().catch(error => {
      rioNegroAssetsLoad = undefined
      throw error
    })
    rioNegroAssetsLoad = request
    return request
  }
  function syncSandLayout(narrow: boolean, minHalfWidth?: number) {
    contactFootprints = isRioNegroMode()
      ? rioNegroContactFootprints(narrow)
      : activeReefLayout === 'reef-fresh'
        ? reefFreshContactFootprints(narrow, !!gpu)
        : activeReefLayout === 'nsa'
          ? NSA_SUBSTRATE_CONTACTS
          : undefined
    sandBed.setLayout(narrow, { contactFootprints, halfWidth: minHalfWidth })
    freezeStaticMatrixSubtree(sandBed.group)
  }
  async function initialize() {
    // Only block on the prefix that fits the selected renderer and tier.
    // The existing lazy queue handles every remaining species after ready.
    const phase0Ids = phase0SpeciesIds(services.map(service => service.fishId), !!gpu, reefQuality)
    const phase0Request = Promise.all(phase0Ids.map(id => loadFishModel(id)))
    while (!disposed && !failed) {
      const desired = reefLayoutForWidth(width, height)
      try {
        const [, models] = await Promise.all([
          readyReefLayouts.has(desired) ? undefined : ensureReefLayout(desired),
          phase0Request,
          isRioNegroMode() ? ensureRioNegroAssets() : undefined,
        ])
        if (reefLayoutForWidth(width, height) !== desired) continue
        activeReefLayout = desired
        phase0Ids.forEach((id, i) => { const model = models[i]; if (model) modelBases.set(id, model) })
        break
      } catch (error) {
        if (reefLayoutForWidth(width, height) === desired) throw error
      }
    }
    if (disposed || failed) return
    if (isRioNegroMode()) {
      await ensureRioNegroAssets()
      if (disposed || failed) return
    }
    loaded = true
    narrow = isNarrowPortraitStage(width, height)
    syncSandLayout(narrow, glassLayoutHalfWidth)
    rebuildHabitat()
    if (failed) return
    const initialSpawnSucceeded = rebuildFish() === true
    if (gpu) {
      applyWebGPUPhotoperiodToScene(photoperiodCurrent)
      if (photoperiodApplied) {
        keyLight.intensity = fixture.keyLightIntensity * photoperiodApplied.keyIntensityScale
        keyLight.position.set(
          KEY_LIGHT_POSITION.x + photoperiodApplied.keyPositionOffset[0],
          KEY_LIGHT_POSITION.y + photoperiodApplied.keyPositionOffset[1],
          KEY_LIGHT_POSITION.z + photoperiodApplied.keyPositionOffset[2],
        )
        fillLight.intensity = fixture.fillLightIntensity * photoperiodApplied.fillIntensityScale
      }
      lastProbeCapturedWeights = { ...photoperiodCurrent }
      lastProbeCaptureMs = performance.now()
    }
    captureWaterRadianceForHabitatLayout()
    status(fishSceneStatus(!initialSpawnSucceeded))
    syncLoop()
    if (!isRioNegroMode()) enqueueLazyFishLoads(services.map(service => service.fishId))
    settleLookDevReadiness()
  }
  void initialize().catch(error => {
    console.error('Aquarium assets could not load', error)
    failed = true
    rockDetailMap?.dispose()
    rockDetailMap = undefined
    failLookDevCapture(`Aquarium asset initialization failed: ${String(error)}`)
    loadedAssets.forEach(model => disposeTree(model.scene, environmentMap?.texture)); loadedAssets.clear()
    if (!disposed) { renderer.setAnimationLoop(null); status('failed') }
  })
  function clearReleasedCleaningActors(releasedIds: readonly string[], resetShrimpPitch: boolean) {
    if (releasedIds.length === 0) return
    const releasedSet = new Set(releasedIds)
    for (const item of [...fish, ...schoolmates]) {
      if (!releasedSet.has(item.service.id)) continue
      item.motion.route = []
      item.motion.waypoint = 0
      item.motion.navigationAnchor = undefined
      item.motion.targetWait = 0.06
      if (resetShrimpPitch) item.cleaningPitchOffset = 0
    }
  }
  function triggerCleaningVisit(clientServiceId?: string): boolean {
    if (disposed || failed || paused || document.hidden || Boolean(reducedMotionQuery?.matches) || !loaded || spawnUnavailable || lookDevConfig) {
      return false
    }
    const swimmers = [...fish, ...schoolmates].filter(item => !predation.isEaten(item.service.id))
    const hasShrimp = swimmers.some(item => item.service.fishId === CLEANING_STATION_CLEANER_SPECIES_ID)
    const hasClient = swimmers.some(item =>
      isCleaningStationClientSpecies(item.service.fishId)
      && (!clientServiceId || item.service.id === clientServiceId),
    )
    if (!hasShrimp || !hasClient) return false
    cleaningStation.requestImmediateVisit(clientServiceId)
    return true
  }
  function focusCleaningStation(): boolean {
    const snap = cleaningStation.getSnapshot()
    const pos = snap.activeSessions[0]?.stationPosition
      ?? snap.stations[0]?.anchor.position
      ?? fish.find(item => item.service.fishId === CLEANING_STATION_CLEANER_SPECIES_ID)?.root.position
    if (!pos) return false
    focusedServiceId = undefined
    return setCameraZoomDesired(zoomStateForFishPosition(new THREE.Vector3(pos.x, pos.y, pos.z), 3.0))
  }
  const cleaningDebugHandle: NonNullable<Window['__AQUARIUM_CLEANING__']> | undefined =
    typeof window !== 'undefined' && (cleanerDemoEnabled || import.meta.env.DEV)
      ? Object.freeze({
          demoEnabled: cleanerDemoEnabled,
          getSnapshot: () => cleaningStation.getSnapshot(),
          triggerVisit: (clientServiceId?: string) => triggerCleaningVisit(clientServiceId),
          focusStation: () => focusCleaningStation(),
        })
      : undefined
  if (cleaningDebugHandle && typeof window !== 'undefined') window.__AQUARIUM_CLEANING__ = cleaningDebugHandle
  const gardenEelsDebugHandle: NonNullable<Window['__AQUARIUM_GARDEN_EELS__']> | undefined =
    typeof window !== 'undefined'
      ? Object.freeze({
          getSnapshot: () =>
            [...fish, ...schoolmates]
              .filter(item => Boolean(item.gardenEel))
              .map(item => ({
                id: item.service.id,
                schoolmate: item.schoolmate,
                burrow: item.gardenEel!.burrow,
                emergence: item.gardenEel!.emergence,
                alarmSeconds: item.gardenEel!.alarmSeconds,
                strikeIntensity: item.gardenEel!.strikeIntensity,
              })),
          startleAt: (x: number, y: number, z: number, radiusM?: number) =>
            triggerGardenEelStartle(
              [...fish, ...schoolmates].flatMap(item => item.gardenEel ? [item.gardenEel] : []),
              { x, y, z },
              radiusM,
            ),
        })
      : undefined
  if (gardenEelsDebugHandle && typeof window !== 'undefined') window.__AQUARIUM_GARDEN_EELS__ = gardenEelsDebugHandle
  const pistolShrimpDebugHandle: NonNullable<Window['__AQUARIUM_PISTOL_SHRIMP__']> | undefined =
    typeof window !== 'undefined'
      ? Object.freeze({
          getSnapshot: () => pistolSymbiosis.getSnapshot(),
          focusBurrow: () => {
            const first = pistolSymbiosis.getSnapshot().burrows[0]?.burrow
            if (!first) return false
            focusedServiceId = undefined
            return setCameraZoomDesired(zoomStateForFishPosition(new THREE.Vector3(first.x + 0.08, first.sandY + 0.42, first.z + 0.04), 2.35))
          },
        })
      : undefined
  if (pistolShrimpDebugHandle && typeof window !== 'undefined') window.__AQUARIUM_PISTOL_SHRIMP__ = pistolShrimpDebugHandle
  const hawkfishDebugHandle: NonNullable<Window['__AQUARIUM_HAWKFISH__']> | undefined =
    typeof window !== 'undefined'
      ? Object.freeze({
          getSnapshot: () => hawkfishPerch.getSnapshot(),
          triggerHop: (hawkId?: string) => hawkfishPerch.triggerHop(hawkId),
          focusHawkfish: () => {
            const first = hawkfishPerch.getSnapshot().hawks[0]
            if (!first) return false
            focusedServiceId = undefined
            return setCameraZoomDesired(zoomStateForFishPosition(new THREE.Vector3(first.position.x, first.position.y, first.position.z), 2.1))
          },
        })
      : undefined
  if (hawkfishDebugHandle && typeof window !== 'undefined') window.__AQUARIUM_HAWKFISH__ = hawkfishDebugHandle
  const featherDustersDebugHandle: NonNullable<Window['__AQUARIUM_FEATHER_DUSTERS__']> | undefined =
    typeof window !== 'undefined' && featherDusters
      ? Object.freeze({
          getSnapshot: () => featherDusters.getSnapshot(),
          triggerFlinch: (clusterId?: string) => featherDusters.triggerFlinch(clusterId),
          focusCluster: (index = 0) => {
            const target = featherDusters.group.children[index]
            if (!target) return false
            focusedServiceId = undefined
            const p = new THREE.Vector3()
            target.getWorldPosition(p)
            return setCameraZoomDesired(zoomStateForFishPosition(new THREE.Vector3(p.x, p.y + 0.14, p.z + 0.08), 2.05))
          },
        })
      : undefined
  if (featherDustersDebugHandle && typeof window !== 'undefined') window.__AQUARIUM_FEATHER_DUSTERS__ = featherDustersDebugHandle
  function applyHabitatPresetChange(next: HabitatPreset) {
    const normalized = normalizeHabitatPreset(next)
    if (normalized === habitatPreset) return
    habitatPreset = normalized
    if (!gpu || disposed || failed) return
    const gen = ++habitatSwitchGeneration
    const applied = applyWebGPUPhotoperiodToScene(photoperiodCurrent)
    if (applied) {
      keyLight.intensity = fixture.keyLightIntensity * applied.keyIntensityScale
      keyLight.position.set(
        KEY_LIGHT_POSITION.x + applied.keyPositionOffset[0],
        KEY_LIGHT_POSITION.y + applied.keyPositionOffset[1],
        KEY_LIGHT_POSITION.z + applied.keyPositionOffset[2],
      )
      fillLight.intensity = fixture.fillLightIntensity * applied.fillIntensityScale
    }
    if (!loaded) return
    const finalizeSwitch = () => {
      if (disposed || failed || gen !== habitatSwitchGeneration || habitatPreset !== normalized) return
      narrow = isNarrowPortraitStage(width, height)
      syncSandLayout(narrow, glassLayoutHalfWidth)
      rebuildHabitat()
      if (failed) return
      const ok = rebuildFish() === true
      captureWaterRadianceForHabitatLayout()
      lastProbeCapturedWeights = { ...photoperiodCurrent }
      lastProbeCaptureMs = performance.now()
      status(fishSceneStatus(!ok))
      if (!isRioNegroMode()) enqueueLazyFishLoads(services.map(service => service.fishId))
      if (!document.hidden) render(0, true)
    }
    if (normalized === 'rio-negro') {
      void ensureRioNegroAssets()
        .then(finalizeSwitch)
        .catch(error => {
          console.warn('Rio Negro blackwater habitat assets failed to load; staying on Reef Tank', error)
          if (gen === habitatSwitchGeneration && habitatPreset === 'rio-negro') {
            habitatPreset = 'reef'
            applyWebGPUPhotoperiodToScene(photoperiodCurrent)
            if (!document.hidden) render(0, true)
          }
        })
    } else {
      finalizeSwitch()
    }
  }
  const habitatDebugHandle: NonNullable<Window['__AQUARIUM_HABITAT__']> | undefined =
    typeof window !== 'undefined'
      ? Object.freeze({
          getPreset: () => habitatPreset,
          setPreset: (preset: HabitatPreset) => applyHabitatPresetChange(preset),
          getSnapshot: () => ({
            preset: habitatPreset,
            rioNegroActive: isRioNegroMode(),
            leafInstances: rioNegroAssembly?.leafInstanceCount ?? 0,
            fishCount: fish.length,
            companionCount: schoolmates.length,
            species: [...new Set([...fish, ...schoolmates].map(item => effectiveVisualSpeciesId(item)))],
            memory: renderer.info?.memory
              ? {
                  geometries: renderer.info.memory.geometries,
                  textures: renderer.info.memory.textures,
                }
              : undefined,
          }),
        })
      : undefined
  if (habitatDebugHandle && typeof window !== 'undefined') window.__AQUARIUM_HABITAT__ = habitatDebugHandle
  syncLoop()
  return {
    update(next, stopped, configurationReady = true) {
      if (lookDevConfig && configurationReady !== lookDevConfigurationReady) {
        lookDevConfigurationReady = configurationReady
        lookDevReady = false
        lookDevNeedsStaging = true
        lookDevResetTiming()
      }
      const wasPaused = paused
      const changed = JSON.stringify(next) !== JSON.stringify(services); services = next; paused = stopped
      if (paused && !wasPaused) {
        const releasedOnPause = cleaningStation.preemptAll('pause')
        clearReleasedCleaningActors(releasedOnPause, false)
      }
      if (changed) {
        if (lookDevConfig) {
          lookDevReady = false
          lookDevNeedsStaging = true
          lookDevResetTiming()
          if (lookDevSubjectId && !next.some(service => service.id === lookDevSubjectId)) lookDevSubjectId = undefined
          const activeSpecies = new Set(next.map(service => service.fishId))
          for (const key of [...lookDevCurrentAssets]) if (key.startsWith('fish:') && !activeSpecies.has(key.slice('fish:'.length))) {
            lookDevCurrentAssets.delete(key); lookDevPendingAssets.delete(key); lookDevFailedAssets.delete(key)
          }
          // A removed species can return before its shared load completes.
          for (const id of lazyActiveLoads) {
            if (activeSpecies.has(id) && !lookDevCurrentAssets.has(`fish:${id}`)) beginLookDevAsset(`fish:${id}`)
          }
        }
        const rebuilt = reconcileFish()
        if (rebuilt !== undefined) status(fishSceneStatus(!rebuilt))
        predation.reconcileServices(next, predationCallbacks)
        const releasedOnReconcile = cleaningStation.reconcileServices(new Set(next.map(service => service.id)))
        clearReleasedCleaningActors(releasedOnReconcile, true)
        syncCleaningStationAnchors(habitat.anchors, cleaningStation.getActiveStations())
        // A newly configured species starts on its thumbnail sprite and its
        // GLB joins the background queue; removing a service never evicts a
        // loaded GLB in v1 (16 species max, ~20 MB total).
        enqueueLazyFishLoads(next.map(service => service.fishId))
        if (lookDevConfig) { applyLookDevCamera(); settleLookDevReadiness() }
      }
      syncLoop()
      if (lookDevConfig) settleLookDevReadiness()
    },
    activate(id) {
      const item = fish.find(item => item.service.id === id)
      if (!item || failed || paused || document.hidden) return
      item.releasedFocus = true
      const releasedOnClick = cleaningStation.preemptActor(id, 'activation')
      clearReleasedCleaningActors(releasedOnClick, true)
      startleFish(item.motion, habitat)
    },
    // Camera zoom (AQ-62 AC #1/#3, AQ-178 AC #1/#3): each returns whether the
    // camera is zoomed after the action, so the UI can enable the Reset control.
    zoomIn() {
      const wasZoomed = !isOverviewZoomState(cameraZoomDesired)
      const isZoomed = setCameraZoomDesired({ ...cameraZoomDesired, distance: stepZoomDistance(cameraZoomDesired.distance, 'in') })
      if (isZoomed !== wasZoomed) emitCameraFollowChange('zoom-in')
      return isZoomed
    },
    zoomOut() {
      const nextDistance = stepZoomDistance(cameraZoomDesired.distance, 'out')
      if (nextDistance >= MAX_CAMERA_DISTANCE_M - 0.001) {
        const wasFollowing = followingServiceId !== undefined
        const wasZoomed = !isOverviewZoomState(cameraZoomDesired)
        followingServiceId = undefined
        const isZoomed = setCameraZoomDesired({ ...DEFAULT_CAMERA_ZOOM_STATE })
        if (wasFollowing || wasZoomed) emitCameraFollowChange('zoom-out')
        return isZoomed
      }
      return setCameraZoomDesired({ ...cameraZoomDesired, distance: nextDistance })
    },
    zoomToFocalArea(id) {
      const wasFollowing = followingServiceId !== undefined
      focusedServiceId = undefined
      followingServiceId = undefined
      const next = zoomStateForFocalArea(id)
      if (!next) {
        if (wasFollowing) emitCameraFollowChange('focal-area')
        return !isOverviewZoomState(cameraZoomDesired)
      }
      const isZoomed = setCameraZoomDesired(next)
      if (wasFollowing) emitCameraFollowChange('focal-area')
      return isZoomed
    },
    focusServiceFish(id, options) {
      const item = fish.find(candidate => candidate.service.id === id)
      if (!item || predation.isEaten(id)) return !isOverviewZoomState(cameraZoomDesired)
      const shouldFollow = options?.follow !== false
      focusedServiceId = id
      followingServiceId = shouldFollow ? id : undefined
      uiObstaclesDirty = true
      const isZoomed = setCameraZoomDesired(zoomStateForFishPosition(fishLinkPoint(item)))
      emitCameraFollowChange(shouldFollow ? 'follow' : 'stop')
      return isZoomed
    },
    followServiceFish(id) {
      const item = fish.find(candidate => candidate.service.id === id)
      if (!item || predation.isEaten(id)) return false
      focusedServiceId = id
      followingServiceId = id
      uiObstaclesDirty = true
      setCameraZoomDesired(zoomStateForFishPosition(fishLinkPoint(item)))
      emitCameraFollowChange('follow')
      return true
    },
    stopFollowingFish() {
      if (followingServiceId === undefined) return
      followingServiceId = undefined
      emitCameraFollowChange('stop')
    },
    getFocusedServiceId() { return focusedServiceId },
    getFollowingServiceId() { return followingServiceId },
    getFishInspectionInfo(id) {
      const service = services.find(candidate => candidate.id === id)
      const item = fish.find(candidate => candidate.service.id === id)
      if (!service && !item) return undefined
      const speciesId = item?.presentationSpeciesId ?? item?.service.fishId ?? service!.fishId
      const eaten = predation.isEaten(id)
      if (!item || eaten) {
        return {
          serviceId: id,
          speciesId,
          activity: resolveFishBehaviorActivity({ speciesId, behaviorState: 'idle' }),
          behaviorState: 'idle',
          following: false,
          presentInTank: Boolean(item) && !eaten,
          eaten,
        }
      }
      const gardenEelState = item.gardenEel
      const behaviorState = gardenEelState
        ? ((gardenEelState.alarmSeconds > 0 || gardenEelState.emergence < 0.72) ? 'retreat' as const : 'forage' as const)
        : item.motion.behavior.state
      const rnPosture = item.presentationSpeciesId ? rioNegroPostures.get(id) : undefined
      return {
        serviceId: id,
        speciesId,
        activity: resolveFishBehaviorActivity({
          speciesId,
          behaviorState,
          targetAnchor: item.motion.behavior.targetAnchor,
          navigationAnchor: item.motion.navigationAnchor,
          feeding: feeding.isFishFeeding(id),
          hunting: predation.isHunting(id),
          striking: predation.isPredatorStriking(id),
          startled: gardenEelState ? false : item.motion.startleSeconds > 0,
          siftingSand: rnPosture?.phase === 'dip' || rnPosture?.phase === 'winnow',
        }),
        behaviorState,
        following: followingServiceId === id,
        presentInTank: true,
        eaten: false,
      }
    },
    setCameraFollowListener(listener) {
      cameraFollowListener = listener
    },
    resetZoom() {
      const hadState = focusedServiceId !== undefined || followingServiceId !== undefined || !isOverviewZoomState(cameraZoomDesired)
      focusedServiceId = undefined
      followingServiceId = undefined
      uiObstaclesDirty = true
      const isZoomed = setCameraZoomDesired({ ...DEFAULT_CAMERA_ZOOM_STATE })
      if (hadState) emitCameraFollowChange('reset')
      return isZoomed
    },
    isZoomed() { return !isOverviewZoomState(cameraZoomDesired) },
    getCameraZoom() { return { ...cameraZoomCurrent } },
    serviceAt: nearest,
    canActivate(id, x, y) { if (predation.isEaten(id)) return false; const item = fish.find(item => item.service.id === id); return Boolean(item && (x === undefined || y === undefined ? updateVisibility(item) : nearest(x, y) === id)) },
    getEquipmentBounds(kind) {
      if (!gpu || !loaded || disposed || failed) return
      const target = kind === 'heater' ? heater : kind === 'reservoir' ? reservoir : pump
      return target?.labelObstacle(camera, width, height)
    },
    onEquipmentTap(listener) {
      equipmentListener = gpu ? listener : undefined
    },
    setInspectedEquipment(kind) {
      if (!gpu || disposed || failed) return
      inspectedEquipment = kind
      inspectHardware()
    },
    setNetworkPump(display) {
      if (!gpu || disposed || failed) return
      reefFlow?.setDisplay(display)
      if (!display && !pump) return
      if (!pump) {
        pump = createWallPump({
          createPlumeMesh: (source, style, kind) => gpu.plumeParticles?.(source, style, kind),
        })
        pump.setLayout(glassEnclosureLayout(narrow, optics.surfaceY, glassLayoutHalfWidth), camera.aspect, height)
        pump.setPhotoperiod(photoperiodCurrent)
        scene.add(pump.group)
      }
      pump.setReducedMotion(Boolean(reducedMotionQuery?.matches))
      pump.setDisplay(display)
      if (paused && !document.hidden) render(0, true)
    },
    tapClamAt(clientX, clientY) {
      if (
        !gpu
        || disposed
        || failed
        || paused
        || document.hidden
        || Boolean(reducedMotionQuery?.matches)
        || !loaded
        || spawnUnavailable
        || lookDevConfig
        || clamMeshes.length === 0
      ) {
        return false
      }
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false
      const box = canvas.getBoundingClientRect()
      const { ndcX, ndcY } = clientPointToStage(box, clientX, clientY, isElementInRotatedStage(canvas), { width, height })
      ray.setFromCamera(ndcSample.set(ndcX, ndcY), camera)
      if (!canTapClam(ray, clamMeshes, fishMeshes, spriteMasks, [...reefs, sandBed.group])) return false
      clamReaction.triggerTap()
      const snap = clamReaction.getSnapshot()
      gpu.setClamReaction?.(snap.retract, snap.breathTime)
      return true
    },
    triggerClamFlinch() {
      if (
        !gpu
        || disposed
        || failed
        || paused
        || document.hidden
        || Boolean(reducedMotionQuery?.matches)
        || !loaded
        || spawnUnavailable
      ) {
        return false
      }
      const triggered = clamReaction.triggerTap()
      if (triggered) {
        const snap = clamReaction.getSnapshot()
        gpu.setClamReaction?.(snap.retract, snap.breathTime)
      }
      return triggered
    },
    getClamReactionState() {
      return gpu ? clamReaction.getSnapshot() : undefined
    },
    setDiskReservoir(display) {
      if (!gpu || disposed || failed || (!display && !reservoir)) return
      if (!reservoir) {
        reservoir = createWallReservoir()
        reservoir.setLayout(glassEnclosureLayout(narrow, optics.surfaceY, glassLayoutHalfWidth), camera.aspect, height)
        reservoir.setPhotoperiod(photoperiodCurrent)
        scene.add(reservoir.group)
      }
      reservoir.setDisplay(display)
      if (paused && !document.hidden) render(0, true)
    },
    setWallHeater(display) {
      if (!gpu || disposed || failed || (!display && !heater)) return
      const wasVisible = Boolean(heater?.group.visible)
      if (!heater) {
        heater = createWallHeater()
        heater.setLayout(glassEnclosureLayout(narrow, optics.surfaceY, glassLayoutHalfWidth), camera.aspect, height)
        heater.setPhotoperiod(photoperiodCurrent)
        scene.add(heater.group)
      }
      const placementChanged = heater.setDisplay(display)
      syncWallHeaterObstacle()
      if (wasVisible !== heater.group.visible || placementChanged) {
        shadowRefreshRequired = true
      }
      if (loaded && heater.group.visible && (!wasVisible || placementChanged)) {
        relocateFishClearOfWallHeater()
      }
      if (paused && !document.hidden) render(0, true)
      else if (loaded && (wasVisible !== heater.group.visible || placementChanged)) positionLabels(true)
    },
    setPredation(enabled, onEatenChange) {
      predationEatenListener = onEatenChange
      const priorEaten = predation.getEatenRecords().map(record => record.serviceId)
      predation.setEnabled(enabled, predationCallbacks)
      if (!enabled && priorEaten.length > 0) restoreRestockedFish(priorEaten)
      predationEatenListener?.(predation.getEatenRecords())
    },
    restockEatenFish() {
      const restoredIds = predation.restockAll(predationCallbacks)
      restoreRestockedFish(restoredIds)
    },
    feedFish(options) {
      if (disposed || failed || paused || document.hidden || Boolean(reducedMotionQuery?.matches) || !loaded || spawnUnavailable || lookDevConfig) {
        return false
      }
      // On WebGPU the drop starts within the visible waterline in the
      // overview, so each ring is visible where its pellet enters.
      const mode = gpu ? options?.mode ?? 'mix' : 'mix'
      const overviewDropZ = mode === 'algae-wafers' ? 0.62 : mode === 'plankton' ? 0.25 : waterDisturbances ? -2.15 : -0.12
      const overview = isOverviewZoomState(cameraZoomCurrent)
      const planktonLanes = mode === 'plankton' && overview
        ? [...fish, ...schoolmates].flatMap(item => {
            if (!item.gardenEel) return []
            const { burrow } = item.gardenEel
            const head = evaluateGardenEelPose(item.gardenEel).headPosition
            return [{ x: head.x + 0.19, y: Math.max(head.y + 0.06, burrow.sandY + 0.28), z: head.z }]
          })
        : undefined
      const feedHabitatPreset = gpu && isRioNegroMode() ? 'rio-negro' : 'reef'
      let dropOptions: FeedingDropOptions = waterDisturbances
        ? { mode, habitatPreset: feedHabitatPreset, z: overviewDropZ, surfaceY: optics.surfaceY, legacySurfaceRipples: false, planktonLanes }
        : { surfaceY: optics.surfaceY }
      if (options?.clientX !== undefined && options?.clientY !== undefined && Number.isFinite(options.clientX) && Number.isFinite(options.clientY)) {
        const ndc = zoomNdc(options.clientX, options.clientY)
        ray.setFromCamera(ndcSample.set(ndc.x, ndc.y), camera)
        const minZ = habitat.bounds.min.z + 0.45
        const maxZ = Math.min(habitat.bounds.max.z - 0.45, 0.75)
        const targetZ = Math.min(maxZ, Math.max(minZ, overview ? overviewDropZ : cameraZoomCurrent.targetZ + 0.25))
        feedDropPlane.setComponents(0, 0, 1, -targetZ)
        if (ray.ray.intersectPlane(feedDropPlane, feedDropHit)) {
          dropOptions = { ...dropOptions, x: feedDropHit.x, z: targetZ }
        }
      } else if (!overview) {
        const zoomZ = Math.min(habitat.bounds.max.z - 0.35, Math.max(habitat.bounds.min.z + 0.45, cameraZoomCurrent.targetZ + 0.35))
        dropOptions = { ...dropOptions, x: cameraZoomCurrent.targetX, z: zoomZ }
      }
      const spawned = feeding.dropFood(habitat.bounds, dropOptions, feedingCallbacks)
      if (spawned <= 0) return false
      const releasedOnFeed = cleaningStation.preemptAll('feeding')
      clearReleasedCleaningActors(releasedOnFeed, true)
      feedingVisuals.update(feeding.getSnapshot())
    if (isRioNegroMode()) pistolSandPuffs.sync(rioNegroBehaviors.getSandPuffParticles())
    else if (pistolMounds.size > 0) pistolSandPuffs.sync(pistolSymbiosis.getSandPuffParticles())
      return true
    },
    getActiveFoodCount() {
      return feeding.getActiveFoodCount()
    },
    setHabitatPreset(preset) {
      applyHabitatPresetChange(preset)
    },
    getHabitatPreset() {
      return habitatPreset
    },
    setLightingMode(mode) {
      const nextMode = normalizeLightingMode(mode)
      lightingMode = nextMode
      if (!gpu) return
      const nowMs = Date.now()
      lastAutoPhotoperiodSampleMs = nowMs
      photoperiodTarget = resolvePhotoperiodWeights(nextMode, new Date(nowMs))
      const reducedMotion = Boolean(reducedMotionQuery?.matches)
      if (!loaded || paused || document.hidden || reducedMotion) {
        photoperiodCurrent = { ...photoperiodTarget }
        const weatherModulation = weatherClouds.step({
          dtSeconds: 0,
          enabled: weatherMode === 'clouds',
          isAutoMode: nextMode === 'auto',
          daylightWeight: photoperiodCurrent.daylight,
          paused: paused || document.hidden,
          reducedMotion,
        })
        const applied = applyWebGPUPhotoperiodToScene(photoperiodCurrent, weatherModulation)
        if (applied) {
          keyLight.intensity = fixture.keyLightIntensity * applied.keyIntensityScale
          keyLight.position.set(
            KEY_LIGHT_POSITION.x + applied.keyPositionOffset[0],
            KEY_LIGHT_POSITION.y + applied.keyPositionOffset[1],
            KEY_LIGHT_POSITION.z + applied.keyPositionOffset[2],
          )
          fillLight.intensity = fixture.fillLightIntensity * applied.fillIntensityScale
        }
        if (loaded && !document.hidden && !spawnUnavailable) {
          if (photoperiodWeightsDistance(photoperiodCurrent, lastProbeCapturedWeights) >= 0.06) {
            captureWaterRadianceForHabitatLayout()
            lastProbeCapturedWeights = { ...photoperiodCurrent }
            lastProbeCaptureMs = performance.now()
          }
          render(0, true)
        }
      }
    },
    setWeatherMode(mode) {
      weatherMode = normalizeWeatherMode(mode)
      weatherModeEnabled = weatherMode !== 'off'
      if (!gpu) return
      const reducedMotion = Boolean(reducedMotionQuery?.matches)
      if (!loaded || paused || document.hidden || reducedMotion) {
        const weatherModulation = weatherClouds.step({
          dtSeconds: 0,
          enabled: weatherMode === 'clouds',
          isAutoMode: lightingMode === 'auto',
          daylightWeight: photoperiodCurrent.daylight,
          paused: paused || document.hidden,
          reducedMotion,
        })
        const applied = applyWebGPUPhotoperiodToScene(photoperiodCurrent, weatherModulation)
        if (applied) {
          keyLight.intensity = fixture.keyLightIntensity * applied.keyIntensityScale
        }
        if (loaded && !document.hidden && !spawnUnavailable) {
          render(0, true)
        }
      }
    },
    setWeatherModeEnabled(enabled) {
      weatherMode = Boolean(enabled) ? 'clouds' : 'off'
      weatherModeEnabled = Boolean(enabled)
      if (!gpu) return
      const reducedMotion = Boolean(reducedMotionQuery?.matches)
      if (!loaded || paused || document.hidden || reducedMotion) {
        const weatherModulation = weatherClouds.step({
          dtSeconds: 0,
          enabled: weatherMode === 'clouds',
          isAutoMode: lightingMode === 'auto',
          daylightWeight: photoperiodCurrent.daylight,
          paused: paused || document.hidden,
          reducedMotion,
        })
        const applied = applyWebGPUPhotoperiodToScene(photoperiodCurrent, weatherModulation)
        if (applied) {
          keyLight.intensity = fixture.keyLightIntensity * applied.keyIntensityScale
        }
        if (loaded && !document.hidden && !spawnUnavailable) {
          render(0, true)
        }
      }
    },
    getWeatherCloudSnapshot() {
      return weatherClouds.getSnapshot()
    },
    setTerritoryZoningEnabled(enabled) {
      const next = Boolean(enabled)
      if (next === territoryZoningEnabled) return
      territoryZoningEnabled = next
      syncTerritoryZones()
    },
    getCleaningStationSnapshot() {
      return cleaningStation.getSnapshot()
    },
    triggerCleaningVisit(clientServiceId?: string) {
      return triggerCleaningVisit(clientServiceId)
    },
    setPointerReactionsEnabled(enabled) {
      pointerReactionsEnabled = enabled
      if (!enabled) pointerPresence.clear()
    },
    setPointerPresence(point) {
      if (!point || !pointerReactionsEnabled || disposed || failed || paused || document.hidden || Boolean(reducedMotionQuery?.matches) || !loaded || spawnUnavailable || lookDevConfig || zoomPointers.size > 0 || zoomDragged) {
        pointerPresence.setTarget(null)
        lastPointerWorldPoint = null
        return
      }
      const worldPt = projectClientToFrontGlassWorld(point.clientX, point.clientY)
      lastPointerWorldPoint = worldPt
      pointerPresence.setTarget(worldPt)
    },
    tapGlass(options) {
      if (!pointerReactionsEnabled || disposed || failed || paused || document.hidden || Boolean(reducedMotionQuery?.matches) || !loaded || spawnUnavailable || lookDevConfig || zoomDragged) {
        return false
      }
      const worldPoint = projectClientToFrontGlassWorld(options.clientX, options.clientY)
      if (!worldPoint) return false
      pointerPresence.clear()
      lastPointerWorldPoint = null
      const eligibleSwimmers = [...fish, ...schoolmates]
        .filter(item =>
          !item.gardenEel
          && !predation.isEaten(item.service.id)
          && !predation.isHunting(item.service.id)
          && !predation.isPreyBeingCaptured(item.service.id)
          && !(document.activeElement === item.anchor && !item.releasedFocus),
        )
        .map(item => item.motion)
      triggerGlassTapStartle(eligibleSwimmers, habitat, worldPoint)
      triggerGardenEelStartle(
        [...fish, ...schoolmates].flatMap(item => item.gardenEel ? [item.gardenEel] : []),
        worldPoint,
      )
      pistolSymbiosis.notifyGlassTap(worldPoint)
      hawkfishPerch.notifyGlassTap(worldPoint)
      featherDusters?.notifyGlassTap(worldPoint)
      return true
    },
    captureSnapshot() {
      if (disposed || failed || !loaded || spawnUnavailable) return Promise.resolve(null)
      return captureCanvasBlob(canvas, {
        mimeType: 'image/png',
        beforeCapture: () => {
          // Draw a fresh synchronous frame immediately before canvas.toBlob() so
          // neither WebGPU's swapchain texture nor WebGL's non-preserved drawing
          // buffer is empty when read.
          render(0, false)
          return !disposed && !failed
        },
      })
    },
    dispose() {
      if (disposed) return; disposed = true; pointerPresence.clear(); cameraFollowListener = undefined; abort.abort(); observer.disconnect(); hudObserver?.disconnect(); if (hudRepositionFrame && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(hudRepositionFrame); hudRepositionFrame = 0 }; renderer.setAnimationLoop(null); lazyQueue = []
      clamMeshes.length = 0; clamWorldTarget = undefined; clamReaction.reset()
      anemoneCrownZones.length = 0; anemoneDeflection.reset(); coralPolypResponse.reset(); weatherClouds.reset(); rainShower.reset()
      rejectLookDevWaiters(new Error('Aquarium was disposed before look-dev capture readiness.'))
      rockDetailMap?.dispose()
      glassEnclosure.dispose()
      if (pump) {
        pump.dispose()
        pump.group.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose() })
        disposeTree(pump.group)
      }
      if (reservoir) {
        disposeTree(reservoir.group)
      }
      if (heater) {
        disposeTree(heater.group)
      }
      gpu?.setReefFlow?.(0, 1, 0)
      authoredReefPlacements.splice(0).forEach(disposeCenterArchMaterials)
      if (rubbleTalusPlacement) { disposeRubbleTalusMaterials(rubbleTalusPlacement); rubbleTalusPlacement = undefined }
      if (reefFreshAssembly) { reefFreshAssembly.dispose(); reefFreshAssembly = undefined }
      if (rioNegroAssembly) { scene.remove(rioNegroAssembly.group); rioNegroAssembly.dispose(); rioNegroAssembly = undefined }
      reefVisibility?.dispose()
      dracoLoader?.dispose()
      if (import.meta.env.DEV && lookDevBridge && window.__AQUARIUM_LOOKDEV__ === lookDevBridge) delete window.__AQUARIUM_LOOKDEV__
      if (devPerfHandle && typeof window !== 'undefined' && window.__AQUARIUM_PERF__ === devPerfHandle) delete window.__AQUARIUM_PERF__
      if (cleaningDebugHandle && typeof window !== 'undefined' && window.__AQUARIUM_CLEANING__ === cleaningDebugHandle) delete window.__AQUARIUM_CLEANING__
      if (gardenEelsDebugHandle && typeof window !== 'undefined' && window.__AQUARIUM_GARDEN_EELS__ === gardenEelsDebugHandle) delete window.__AQUARIUM_GARDEN_EELS__
      if (pistolShrimpDebugHandle && typeof window !== 'undefined' && window.__AQUARIUM_PISTOL_SHRIMP__ === pistolShrimpDebugHandle) delete window.__AQUARIUM_PISTOL_SHRIMP__
      if (hawkfishDebugHandle && typeof window !== 'undefined' && window.__AQUARIUM_HAWKFISH__ === hawkfishDebugHandle) delete window.__AQUARIUM_HAWKFISH__
      if (featherDustersDebugHandle && typeof window !== 'undefined' && window.__AQUARIUM_FEATHER_DUSTERS__ === featherDustersDebugHandle) delete window.__AQUARIUM_FEATHER_DUSTERS__
      if (habitatDebugHandle && typeof window !== 'undefined' && window.__AQUARIUM_HABITAT__ === habitatDebugHandle) delete window.__AQUARIUM_HABITAT__
      retinaAA?.dispose()
      cleaningStation.reset()
      feeding.clear(); scene.remove(feedingVisuals.group); feedingVisuals.dispose()
      scene.remove(pistolSandPuffs.mesh); pistolSandPuffs.dispose()
      if (featherDusters) { scene.remove(featherDusters.group); featherDusters.dispose() }
      removeFish(); waterRadianceProbe?.dispose(); loadedAssets.forEach(model => disposeTree(model.scene, environmentMap?.texture)); loadedAssets.clear(); sandBed.dispose(); rear.geometry.dispose(); rear.material.dispose(); hazePlane.geometry.dispose(); hazeMaterial.dispose(); shaftPlane.geometry.dispose(); shaftMaterial.dispose(); waterSurfaceController.dispose(); shaftPass?.dispose(); shaftPass = null; foregroundParticleGeometry.dispose(); foregroundParticleMaterial.dispose(); backgroundParticleGeometry.dispose(); backgroundParticleMaterial.dispose(); bubbleGeometry.dispose(); bubbleMaterial.dispose(); caustics.dispose(); environmentMap?.dispose()
      if (gpu) gpu.dispose()
      else { gl?.dispose(); gl?.forceContextLoss() }
    },
  }
}

