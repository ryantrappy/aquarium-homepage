import { heaterInspection, pumpInspection, reservoirInspection, type EquipmentReadouts } from '../lib/equipment-inspection'
import { EquipmentInspection, type OpenEquipmentSettings } from './EquipmentInspection'
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { hasServiceUrl, type ServiceConfig } from '../lib/services'
import { reefSpecies } from '../lib/reef-stocking'
import { DEFAULT_HABITAT_PRESET, type HabitatPreset } from '../lib/habitat-preset'
import { buildHabitatDisplaySpeciesMap } from '../lib/habitat-species'
import {
  DEFAULT_REEF_QUALITY,
  readReefQualityQueryOverride,
  type ReefQuality,
} from '../lib/quality-settings'
import { getRioNegroSpeciesById } from '../lib/rio-negro-species'
import { isPredatorSpecies, type EatenServiceRecord } from '../lib/predation-settings'
import { DEFAULT_POINTER_REACTIONS_ENABLED } from '../lib/pointer-reaction-settings'
import { FishFigure } from './FishFigure'
import { CloseIcon, ViewfinderIcon } from './Icons'
import {
  getFocalAreasForHabitat,
  resolveFocalAreaShortcut,
  type FocalAreaId,
} from '../rendering/scene/camera-zoom'
import type { ReefWebGPU } from '../rendering/scene/webgpu'
import type { ReefFoodMode } from '../lib/reef-foods'
import type { AquariumController, SceneStatus } from '../rendering/scene/aquarium'
import { resolveFishBehaviorActivity, type FishBehaviorActivity } from '../rendering/scene/fish-inspection'
import {
  createZenAutoCruiseScheduler,
  type ZenAutoCruiseStop,
  type ZenAutoCruiseYieldReason,
} from '../rendering/scene/zen-auto-cruise'
import { formatFrameRate, type FrameRateSample } from '../rendering/scene/frame-rate'
import {
  createGlassTapGestureDetector,
  GLASS_TAP_MAX_DRAG_PX,
  isPointInCuriousWaterZone,
  UPPER_FEEDING_ZONE_MAX_Y_FRACTION,
} from '../rendering/scene/pointer-reactions'
import { clientPointToStage, isElementInRotatedStage } from '../lib/viewport-orientation'
import { NetworkPump, type NetworkPumpState } from './NetworkPump'
import { networkPumpDisplay } from '../lib/network-pump'
import { DiskReservoir, type DiskReservoirState } from './DiskReservoir'
import { diskReservoirDisplay } from '../lib/disk-reservoir'
import { AquariumThermometer } from './AquariumThermometer'
import {
  DEFAULT_LIGHTING_MODE,
  DEFAULT_WEATHER_MODE,
  DEFAULT_WEATHER_MODE_ENABLED,
  type LightingMode,
  type WeatherMode,
} from '../lib/lighting-settings'
import { DEFAULT_TERRITORY_ZONING_ENABLED } from '../lib/territory-zoning'
import { wallHeaterDisplay } from '../rendering/scene/wall-heater'
import {
  DEFAULT_CPU_TEMPERATURE_SENSOR_ID,
  DEFAULT_THERMOMETER_PLACEMENT,
  type CpuTemperatureReading,
  type CpuTemperatureSensor,
  type ThermometerPlacement,
} from '../lib/thermometer-settings'

export type FollowServiceRequest = Readonly<{
  serviceId: string
  nonce: number
}>

type AquariumSceneProps = {
  services: ServiceConfig[]
  paused: boolean
  configurationReady?: boolean
  focusFallbackRef?: RefObject<HTMLElement | null>
  fpsCounterEnabled?: boolean
  showUnlinkedLabels?: boolean
  thermometerPlacement?: ThermometerPlacement
  thermometerSensorId?: string
  thermometerReading?: CpuTemperatureReading
  thermometerSensors?: readonly CpuTemperatureSensor[]
  onOpenEquipmentSettings?: OpenEquipmentSettings
  networkPump?: NetworkPumpState
  diskReservoir?: DiskReservoirState
  predationEnabled?: boolean
  eatenServices?: readonly EatenServiceRecord[]
  onEatenServicesChange?: (records: readonly EatenServiceRecord[]) => void
  restockSignal?: number
  onRestockEatenFish?: () => void
  feedSignal?: number
  foodMode?: ReefFoodMode
  onFoodChooserAvailable?: (available: boolean) => void
  onFeedDropped?: () => void
  habitatPreset?: HabitatPreset
  reefQuality?: ReefQuality
  qualityReady?: boolean
  lightingMode?: LightingMode
  weatherMode?: WeatherMode
  weatherModeEnabled?: boolean
  territoryZoningEnabled?: boolean
  pointerReactionsEnabled?: boolean
  followRequest?: FollowServiceRequest
  highlightedServiceId?: string
  focusFishRequest?: { serviceId: string; seq: number }
  zenMode?: boolean
  zenAutoCruise?: boolean
  onZenAutoCruiseYield?: (reason: Extract<ZenAutoCruiseYieldReason, 'user-input' | 'reduced-motion'>) => void
  snapshotCaptureRef?: RefObject<(() => Promise<Blob | null>) | null>
  onRendererChange?: (renderer: 'webgpu' | 'webgl') => void
  onSceneStatusChange?: (status: SceneStatus) => void
  onFishActivated?: (serviceId: string) => void
}

function foodDropOptions(mode: ReefFoodMode, point?: { clientX: number; clientY: number }) {
  return mode === 'mix' ? point : { ...point, mode }
}

type GlassTapRipple = Readonly<{
  id: number
  localX: number
  localY: number
}>

const INTERACTIVE_OR_HUD_SELECTOR = 'a, button, dialog, [role="dialog"], .fish-inspect-card, .aquarium-zoom-controls, .aquarium-controls, .zen-reveal-bar, .demo-stocking-popover, .aquarium-toast-region, .network-pump, .disk-reservoir, .aquarium-thermometer'
const GLASS_RIPPLE_LIFETIME_MS = 760
const MAX_GLASS_RIPPLES = 3

function isClientPointInsideEquipment(clientX: number, clientY: number): boolean {
  if (typeof document === 'undefined' || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return false
  const equipment = document.querySelectorAll<HTMLElement>('.network-pump, .disk-reservoir, .aquarium-thermometer')
  for (const node of equipment) {
    const rect = node.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) continue
    if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
      return true
    }
  }
  return false
}

function setNativeFishLink(anchor: HTMLAnchorElement, service: ServiceConfig) {
  if (hasServiceUrl(service)) {
    anchor.href = service.url
    anchor.target = '_blank'
    anchor.rel = 'noreferrer'
  } else {
    anchor.removeAttribute('href')
    anchor.removeAttribute('target')
    anchor.removeAttribute('rel')
  }
}

export function AquariumScene({
  services,
  paused,
  configurationReady = true,
  focusFallbackRef,
  fpsCounterEnabled = false,
  showUnlinkedLabels = false,
  thermometerPlacement = DEFAULT_THERMOMETER_PLACEMENT,
  thermometerSensorId = DEFAULT_CPU_TEMPERATURE_SENSOR_ID,
  thermometerReading,
  thermometerSensors = [],
  onOpenEquipmentSettings,
  networkPump,
  diskReservoir,
  predationEnabled = false,
  eatenServices = [],
  onEatenServicesChange,
  restockSignal = 0,
  onRestockEatenFish,
  feedSignal = 0,
  foodMode = 'mix',
  onFoodChooserAvailable,
  onFeedDropped,
  habitatPreset = DEFAULT_HABITAT_PRESET,
  reefQuality,
  qualityReady = true,
  lightingMode = DEFAULT_LIGHTING_MODE,
  weatherMode,
  weatherModeEnabled = DEFAULT_WEATHER_MODE_ENABLED,
  territoryZoningEnabled = DEFAULT_TERRITORY_ZONING_ENABLED,
  pointerReactionsEnabled = DEFAULT_POINTER_REACTIONS_ENABLED,
  followRequest,
  highlightedServiceId,
  focusFishRequest,
  zenMode = false,
  zenAutoCruise = false,
  onZenAutoCruiseYield,
  snapshotCaptureRef,
  onRendererChange,
  onSceneStatusChange,
  onFishActivated,
}: AquariumSceneProps) {
  const sceneRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null), overlayRef = useRef<HTMLDivElement>(null)
  const fpsBadgeRef = useRef<HTMLDivElement>(null)
  const inspectFollowBtnRef = useRef<HTMLButtonElement>(null)
  const controller = useRef<AquariumController | undefined>(undefined)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const resolvedWeatherMode: WeatherMode = weatherMode ?? (weatherModeEnabled ? 'clouds' : DEFAULT_WEATHER_MODE)
  const current = useRef({ services, paused, configurationReady, focusFallbackRef, status, habitatPreset, lightingMode, weatherMode: resolvedWeatherMode, weatherModeEnabled, territoryZoningEnabled, zenMode }); current.current = { services, paused, configurationReady, focusFallbackRef, status, habitatPreset, lightingMode, weatherMode: resolvedWeatherMode, weatherModeEnabled, territoryZoningEnabled, zenMode }
  const [useFallback, setUseFallback] = useState(false)
  const [renderer, setRenderer] = useState<'webgpu' | 'webgl'>()
  const resolvedFoodMode = renderer === 'webgpu' ? foodMode : 'mix'
  const foodModeRef = useRef<ReefFoodMode>(resolvedFoodMode)
  foodModeRef.current = resolvedFoodMode
  useEffect(() => {
    onFoodChooserAvailable?.(renderer === 'webgpu' && status === 'ready')
  }, [onFoodChooserAvailable, renderer, status])
  const [zoomed, setZoomed] = useState(false)
  const [activeFocalArea, setActiveFocalArea] = useState<FocalAreaId | null>('overview')
  const [viewsOpen, setViewsOpen] = useState(false)
  const viewsGroupRef = useRef<HTMLDivElement>(null)
  const viewsTriggerRef = useRef<HTMLButtonElement>(null)
  const [focusedServiceId, setFocusedServiceId] = useState<string | undefined>(undefined)
  const [followingServiceId, setFollowingServiceId] = useState<string | undefined>(undefined)
  const [liveActivity, setLiveActivity] = useState<FishBehaviorActivity | undefined>(undefined)
  const [zenCruiseStop, setZenCruiseStop] = useState<ZenAutoCruiseStop | null>(null)
  const [zenCruiseActivity, setZenCruiseActivity] = useState<FishBehaviorActivity | undefined>(undefined)
  const zenCruiseSchedulerRef = useRef(createZenAutoCruiseScheduler())
  const zenCruiseActiveRef = useRef(false)
  zenCruiseActiveRef.current = Boolean(zenMode && zenAutoCruise)
  const zenCruiseYieldReasonRef = useRef<ZenAutoCruiseYieldReason | null>(null)
  const onZenAutoCruiseYieldRef = useRef(onZenAutoCruiseYield)
  onZenAutoCruiseYieldRef.current = onZenAutoCruiseYield
  const [toastRecord, setToastRecord] = useState<EatenServiceRecord | undefined>(undefined)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [glassRipples, setGlassRipples] = useState<readonly GlassTapRipple[]>([])
  const seenEatenIdsRef = useRef<Set<string>>(new Set())
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastRestockSignalRef = useRef(restockSignal)
  const lastFeedSignalRef = useRef(feedSignal)
  const lastFollowRequestNonceRef = useRef(0)
  const pendingInspectFocusRef = useRef(false)
  const lastFocusSeqRef = useRef(0)
  const lastPointerRef = useRef<{ clientX: number; clientY: number } | undefined>(undefined)
  const glassTapDetectorRef = useRef(createGlassTapGestureDetector())
  const rippleIdRef = useRef(0)
  const rippleTimersRef = useRef(new Set<ReturnType<typeof setTimeout>>())
  const activePointersRef = useRef(new Map<number, { x: number; y: number }>())
  const pointerDraggedRef = useRef(false)
  const dragResetTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const reactionsAllowedRef = useRef(false)
  const onEatenChangeRef = useRef(onEatenServicesChange)
  onEatenChangeRef.current = onEatenServicesChange
  const onFeedDroppedRef = useRef(onFeedDropped)
  onFeedDroppedRef.current = onFeedDropped
  const onSceneStatusChangeRef = useRef(onSceneStatusChange)
  onSceneStatusChangeRef.current = onSceneStatusChange
  const onFishActivatedRef = useRef(onFishActivated)
  onFishActivatedRef.current = onFishActivated
  const eatenById = new Map(eatenServices.map(record => [record.serviceId, record]))
  const eatenByIdRef = useRef(eatenById)
  eatenByIdRef.current = eatenById
  const reactionsAllowed = status === 'ready' && pointerReactionsEnabled && !paused && !reducedMotion && !dialogOpen
  reactionsAllowedRef.current = reactionsAllowed
  // Debug FPS counter (AQ-83): the badge renders only after mount, so the
  // server HTML and the first client render agree (no badge) even when the
  // counter is enabled in localStorage. Rendering it on the first client
  // pass made hydration fail with React error #418 (badge present on the
  // client, absent in the SSR HTML) while React recovered and kept working.
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  const acknowledgments = useRef(new Set<ReturnType<typeof setTimeout>>())
  function resetPanoramaView() {
    const isZoomed = controller.current?.resetZoom?.()
    setZoomed(Boolean(isZoomed))
    setActiveFocalArea('overview')
    setViewsOpen(false)
    setFocusedServiceId(undefined)
    setFollowingServiceId(undefined)
    setLiveActivity(undefined)
  }
  function selectFocalArea(areaId: FocalAreaId) {
    if (status !== 'ready') return
    setViewsOpen(false)
    if (areaId === 'overview') {
      resetPanoramaView()
      return
    }
    const isZoomed = controller.current?.zoomToFocalArea?.(areaId)
    setFocusedServiceId(undefined)
    setFollowingServiceId(undefined)
    setLiveActivity(undefined)
    setActiveFocalArea(areaId)
    setZoomed(isZoomed !== undefined ? isZoomed : true)
  }
  useEffect(() => {
    if (!viewsOpen) return
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && viewsGroupRef.current?.contains(event.target)) return
      setViewsOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [viewsOpen])
  useEffect(() => {
    if (zenMode) setViewsOpen(false)
  }, [zenMode])
  // Camera zoom reset (AQ-62 AC #3 / AQ-100 AC #3): Esc returns to the
  // full-tank overview and clears any focused fish inspect card, unless a
  // dialog is open — then Esc belongs to the dialog.
  // Fish feeding shortcut (AQ-154): pressing F drops a pinch of reef food
  // at the pointer's current column when no dialog or text control is active.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if (document.querySelector('dialog[open], .demo-stocking-popover')) return
      if (event.key === 'Escape') {
        if (viewsOpen) {
          event.preventDefault()
          setViewsOpen(false)
          viewsTriggerRef.current?.focus({ preventScroll: true })
          return
        }
        if (current.current.zenMode) return
        resetPanoramaView()
        return
      }
      if (!current.current.zenMode && current.current.status === 'ready') {
        const active = document.activeElement
        const inEditable = active instanceof HTMLElement && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))
        if (!inEditable) {
          const areaId = resolveFocalAreaShortcut(event)
          if (areaId) {
            event.preventDefault()
            if (areaId === 'overview') {
              resetPanoramaView()
            } else {
              const isZoomed = controller.current?.zoomToFocalArea?.(areaId)
              setFocusedServiceId(undefined)
              setFollowingServiceId(undefined)
              setLiveActivity(undefined)
              setViewsOpen(false)
              setActiveFocalArea(areaId)
              setZoomed(isZoomed !== undefined ? isZoomed : true)
            }
            return
          }
        }
      }
      if (
        (event.key === 'f' || event.key === 'F')
        && !event.ctrlKey
        && !event.metaKey
        && !event.altKey
        && current.current.status === 'ready'
        && !current.current.paused
      ) {
        const active = document.activeElement
        if (active instanceof HTMLElement && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) {
          return
        }
        if (controller.current?.feedFish?.(foodDropOptions(foodModeRef.current, lastPointerRef.current))) {
          onFeedDroppedRef.current?.()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [viewsOpen])
  useEffect(() => {
    if (!qualityReady) return
    let cancelled = false
    setStatus('loading')
    setFocusedServiceId(undefined)
    setFollowingServiceId(undefined)
    setLiveActivity(undefined)
    setZoomed(false)
    setRenderer(undefined)
    // A canvas can only have one context type. Remount once if WebGPU
    // initialization fails or the device is lost, preserving the live props.
    function fallback() {
      if (cancelled) return
      setStatus('loading')
      setFocusedServiceId(undefined)
      setFollowingServiceId(undefined)
      setLiveActivity(undefined)
      setZoomed(false)
      setRenderer(undefined)
      setUseFallback(true)
    }
    void import('../rendering/scene/aquarium').then(async ({ createAquarium }) => {
      if (cancelled || !canvasRef.current || !overlayRef.current) return
      const canvas = canvasRef.current
      const params = new URLSearchParams(window.location.search)
      const effectiveQuality: ReefQuality = reefQuality ?? readReefQualityQueryOverride(window.location.search) ?? DEFAULT_REEF_QUALITY
      const study = import.meta.env.DEV && (params.has('lookdev') || params.has('reef'))
      const preferGPU = !study && !useFallback && params.get('renderer') !== 'webgl' && navigator.gpu
      let gpu: ReefWebGPU | undefined
      if (preferGPU) {
        try {
          const { createReefWebGPU } = await import('../rendering/scene/webgpu')
          if (cancelled) return
          gpu = await createReefWebGPU(canvas, fallback, effectiveQuality)
          if (cancelled) { gpu.dispose(); return }
        } catch (error) {
          console.warn('WebGPU unavailable, using WebGL', error)
          fallback()
          return
        }
      }
      onRendererChange?.(gpu ? 'webgpu' : 'webgl')
      canvas.dataset.renderer = gpu ? 'webgpu' : 'webgl'
      canvas.dataset.reefQuality = effectiveQuality
      // Debug FPS counter (AQ-83 AC #2): the renderer pushes smoothed samples
      // at ~3 Hz; the badge text is written imperatively by ref, so sampling
      // never triggers a React re-render.
      const onFrameRate = (sample: FrameRateSample | null) => {
        const badge = fpsBadgeRef.current
        if (!badge) return
        badge.textContent = formatFrameRate(sample, { paused: current.current.paused, hidden: document.hidden })
      }
      try {
        controller.current = createAquarium(canvas, overlayRef.current, current.current.services, current.current.paused, value => {
          if (cancelled) return
          if (gpu && value === 'failed') fallback()
          else {
            setRenderer(gpu ? 'webgpu' : 'webgl')
            setStatus(value)
          }
        }, () => current.current.focusFallbackRef?.current ?? null, undefined, onFrameRate, current.current.configurationReady, gpu, effectiveQuality)
        controller.current.setPredation?.(predationEnabled, records => onEatenChangeRef.current?.(records))
        controller.current.setHabitatPreset?.(current.current.habitatPreset)
        controller.current.setLightingMode?.(current.current.lightingMode)
        controller.current.setWeatherMode?.(current.current.weatherMode)
        if (!controller.current.setWeatherMode) {
          controller.current.setWeatherModeEnabled?.(current.current.weatherMode !== 'off')
        }
        controller.current.setTerritoryZoningEnabled?.(current.current.territoryZoningEnabled)
        controller.current.setPointerReactionsEnabled?.(reactionsAllowedRef.current)
        controller.current.setCameraFollowListener?.(event => {
          if (cancelled) return
          setFollowingServiceId(event.followingServiceId)
          setZoomed(event.zoomed)
          if (!event.zoomed) setActiveFocalArea('overview')
          else if (event.reason === 'pan' || event.reason === 'zoom-in' || event.reason === 'zoom-out' || event.reason === 'follow') {
            setActiveFocalArea(null)
          }
          if (zenCruiseActiveRef.current && (event.reason === 'pan' || event.reason === 'zoom-in' || event.reason === 'zoom-out')) {
            zenCruiseYieldReasonRef.current = 'user-input'
            zenCruiseSchedulerRef.current.yieldToUser()
            setZenCruiseStop(null)
            setZenCruiseActivity(undefined)
            onZenAutoCruiseYieldRef.current?.('user-input')
          }
          if (event.reason === 'reset') {
            setFocusedServiceId(undefined)
            setLiveActivity(undefined)
          } else if (event.reason === 'fish-removed') {
            setFocusedServiceId(prev => (prev && event.focusedServiceId !== prev ? undefined : prev))
          }
        })
      } catch (error) {
        if (!gpu) throw error
        gpu.dispose()
        console.warn('WebGPU scene initialization failed, using WebGL', error)
        fallback()
      }
    }).catch(error => { console.error('Aquarium renderer unavailable', error); if (!cancelled) setStatus('failed') })
    return () => { cancelled = true; controller.current?.dispose(); controller.current = undefined; acknowledgments.current.forEach(clearTimeout); acknowledgments.current.clear() }
  }, [useFallback, qualityReady, reefQuality])
  useEffect(() => {
    if (renderer === 'webgpu' && status === 'ready') controller.current?.setNetworkPump?.(networkPump && networkPumpDisplay(networkPump, paused))
  }, [renderer, status, networkPump, paused])
  const heaterReady = renderer === 'webgpu' && status === 'ready'
  const equipmentReadouts: EquipmentReadouts | undefined = heaterReady && !zenMode && onOpenEquipmentSettings ? {
    heater: heaterInspection({ placement: thermometerPlacement, sensorId: thermometerSensorId, sensors: thermometerSensors, reading: thermometerReading }),
    reservoir: diskReservoir ? reservoirInspection(diskReservoir) : undefined,
    pump: networkPump ? pumpInspection(networkPump, paused) : undefined,
  } : undefined
  const preferWebGPU = !useFallback
    && typeof navigator !== 'undefined'
    && Boolean(navigator.gpu)
    && (typeof window === 'undefined' || new URLSearchParams(window.location.search).get('renderer') !== 'webgl')
  const heaterInScene = heaterReady || (status === 'loading' && renderer === undefined && preferWebGPU)
  useEffect(() => {
    if (heaterReady) {
      controller.current?.setWallHeater?.(
        wallHeaterDisplay({
          placement: thermometerPlacement,
          sensorId: thermometerSensorId,
          reading: thermometerReading,
        }),
      )
    }
  }, [heaterReady, thermometerPlacement, thermometerSensorId, thermometerReading])
  useEffect(() => {
    if (renderer === 'webgpu' && status === 'ready') controller.current?.setDiskReservoir?.(diskReservoir && diskReservoirDisplay(diskReservoir))
  }, [renderer, status, diskReservoir])
  useEffect(() => {
    controller.current?.update(services, paused, configurationReady)
    if (focusedServiceId && !services.some(service => service.id === focusedServiceId)) {
      controller.current?.stopFollowingFish?.()
      setFocusedServiceId(undefined)
      setFollowingServiceId(undefined)
      setLiveActivity(undefined)
    }
  }, [services, paused, focusedServiceId, configurationReady])
  useEffect(() => {
    if (status !== 'ready' || !focusedServiceId) {
      setLiveActivity(undefined)
      return
    }
    const syncInspection = () => {
      const info = controller.current?.getFishInspectionInfo?.(focusedServiceId)
      if (info) {
        setLiveActivity(prev => (prev === info.activity ? prev : info.activity))
        return
      }
      const service = current.current.services.find(candidate => candidate.id === focusedServiceId)
      if (!service) return
      const fallbackActivity = resolveFishBehaviorActivity({ speciesId: service.fishId, behaviorState: 'idle' })
      setLiveActivity(prev => (prev === fallbackActivity ? prev : fallbackActivity))
    }
    syncInspection()
    if (paused) return
    const timer = setInterval(syncInspection, 500)
    return () => clearInterval(timer)
  }, [status, focusedServiceId, followingServiceId, paused, services])
  useEffect(() => {
    if (!followRequest || followRequest.nonce === lastFollowRequestNonceRef.current) return
    if (status !== 'ready') return
    lastFollowRequestNonceRef.current = followRequest.nonce
    const target = services.find(candidate => candidate.id === followRequest.serviceId)
    if (!target || eatenServices.some(record => record.serviceId === target.id)) return
    const started = controller.current?.followServiceFish
      ? controller.current.followServiceFish(target.id)
      : Boolean(controller.current?.focusServiceFish?.(target.id))
    setFocusedServiceId(target.id)
    setFollowingServiceId(started ? target.id : undefined)
    setZoomed(started)
    pendingInspectFocusRef.current = true
  }, [followRequest, services, status, eatenServices])
  useEffect(() => {
    if (!pendingInspectFocusRef.current || !focusedServiceId) return
    pendingInspectFocusRef.current = false
    window.requestAnimationFrame(() => inspectFollowBtnRef.current?.focus({ preventScroll: true }))
  }, [focusedServiceId])
  useEffect(() => {
    if (status !== 'ready') return
    controller.current?.setPredation?.(predationEnabled, records => onEatenChangeRef.current?.(records))
  }, [predationEnabled, status])
  useEffect(() => {
    controller.current?.setHabitatPreset?.(habitatPreset)
  }, [habitatPreset, status])
  useEffect(() => {
    controller.current?.setLightingMode?.(lightingMode)
  }, [lightingMode, status])
  useEffect(() => {
    if (controller.current?.setWeatherMode) {
      controller.current.setWeatherMode(resolvedWeatherMode)
    } else {
      controller.current?.setWeatherModeEnabled?.(resolvedWeatherMode !== 'off')
    }
  }, [resolvedWeatherMode, status])
  useEffect(() => {
    controller.current?.setTerritoryZoningEnabled?.(territoryZoningEnabled)
  }, [territoryZoningEnabled, status])
  useEffect(() => {
    if (restockSignal === lastRestockSignalRef.current) return
    lastRestockSignalRef.current = restockSignal
    controller.current?.restockEatenFish?.()
    setToastRecord(undefined)
  }, [restockSignal])
  useEffect(() => {
    if (feedSignal === lastFeedSignalRef.current) return
    lastFeedSignalRef.current = feedSignal
    if (status !== 'ready' || paused) return
    if (controller.current?.feedFish?.(foodDropOptions(foodModeRef.current))) {
      onFeedDroppedRef.current?.()
    }
  }, [feedSignal, paused, status])
  useEffect(() => {
    if (!focusFishRequest || focusFishRequest.seq === lastFocusSeqRef.current) return
    lastFocusSeqRef.current = focusFishRequest.seq
    const target = services.find(candidate => candidate.id === focusFishRequest.serviceId)
    if (!target || eatenServices.some(record => record.serviceId === target.id)) return
    if (status === 'ready') {
      controller.current?.activate(target.id)
      const focused = controller.current?.focusServiceFish?.(target.id)
      setFocusedServiceId(target.id)
      if (focused !== undefined) setZoomed(focused)
      else setZoomed(true)
    }
    const anchor = Array.from(overlayRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-service-id]') ?? [])
      .find(candidate => candidate.dataset.serviceId === target.id)
    if (anchor) {
      anchor.classList.add('is-acknowledged')
      const timer = setTimeout(() => { anchor.classList.remove('is-acknowledged'); acknowledgments.current.delete(timer) }, 1000)
      acknowledgments.current.add(timer)
      if (anchor.tabIndex >= 0 && anchor.getAttribute('aria-hidden') !== 'true') {
        window.requestAnimationFrame(() => anchor.focus({ preventScroll: true }))
      }
    }
  }, [focusFishRequest, services, status, eatenServices])
  useEffect(() => {
    const currentIds = new Set(eatenServices.map(record => record.serviceId))
    if (followingServiceId && currentIds.has(followingServiceId)) {
      setFollowingServiceId(undefined)
    }
    const newlyEaten = eatenServices.find(record => !seenEatenIdsRef.current.has(record.serviceId))
    seenEatenIdsRef.current = currentIds
    if (newlyEaten) {
      setToastRecord(newlyEaten)
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
      toastTimerRef.current = setTimeout(() => setToastRecord(undefined), 7000)
    } else if (toastRecord && !currentIds.has(toastRecord.serviceId)) {
      setToastRecord(undefined)
    }
  }, [eatenServices, toastRecord])
  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    if (dragResetTimerRef.current) clearTimeout(dragResetTimerRef.current)
    rippleTimersRef.current.forEach(clearTimeout)
    rippleTimersRef.current.clear()
  }, [])
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(Boolean(query.matches))
    sync()
    query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])
  useEffect(() => {
    const syncDialog = () => setDialogOpen(Boolean(document.querySelector('dialog[open], [role="dialog"]:not(.equipment-inspection)')))
    syncDialog()
    const observer = new MutationObserver(syncDialog)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'role'] })
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    controller.current?.setPointerReactionsEnabled?.(reactionsAllowed)
    if (!reactionsAllowed) {
      controller.current?.setPointerPresence?.(null)
      glassTapDetectorRef.current.clearAll()
      rippleTimersRef.current.forEach(clearTimeout)
      rippleTimersRef.current.clear()
      setGlassRipples([])
    }
  }, [reactionsAllowed])
  useEffect(() => {
    function onWindowBlur() {
      activePointersRef.current.clear()
      pointerDraggedRef.current = false
      glassTapDetectorRef.current.reset()
      controller.current?.setPointerPresence?.(null)
    }
    window.addEventListener('blur', onWindowBlur)
    return () => window.removeEventListener('blur', onWindowBlur)
  }, [])
  useEffect(() => {
    onSceneStatusChangeRef.current?.(status)
    if (!snapshotCaptureRef) return
    if (status === 'ready') {
      snapshotCaptureRef.current = () => controller.current?.captureSnapshot?.() ?? Promise.resolve(null)
    } else {
      snapshotCaptureRef.current = null
    }
    return () => {
      snapshotCaptureRef.current = null
    }
  }, [status, snapshotCaptureRef])
  useEffect(() => { if (status !== 'ready') overlayRef.current?.querySelectorAll<HTMLAnchorElement>('a').forEach(anchor => { anchor.tabIndex = 0; anchor.removeAttribute('aria-hidden'); delete anchor.dataset.occluded }) }, [status])

  function captionAtPoint(x: number, y: number) {
    const overlay = overlayRef.current
    if (!overlay || !Number.isFinite(x) || !Number.isFinite(y)) return undefined
    // A transparent fish body can receive the event above another fish's
    // caption. Native hit order also resolves two genuinely overlapping labels.
    for (const element of overlay.ownerDocument.elementsFromPoint(x, y)) {
      const caption = element.closest<HTMLElement>('.fish-name')
      const owner = caption?.closest<HTMLAnchorElement>('a.aquarium-fish-link[data-service-id]')
      if (!caption || !owner || !overlay.contains(owner)
        || caption.closest('[hidden], [inert], [aria-hidden="true"], [data-occluded="true"]')) continue
      const service = services.find(candidate => candidate.id === owner.dataset.serviceId)
      if (!service) continue
      const rect = caption.getBoundingClientRect()
      if (![rect.left, rect.right, rect.top, rect.bottom, rect.width, rect.height].every(Number.isFinite)
        || rect.width <= 0 || rect.height <= 0 || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue
      if ([caption, owner].some(node => {
        const style = getComputedStyle(node)
        return style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0'
      })) continue
      return service
    }
    return undefined
  }
  function nativeTarget(event: MouseEvent<HTMLAnchorElement>, service: ServiceConfig) {
    // Every new action resolves its own target. A previous native context menu
    // may have borrowed this overlapping rectangle for a different fish.
    setNativeFishLink(event.currentTarget, service)
    const keyboard = event.type === 'contextmenu' ? event.clientX === 0 && event.clientY === 0 : event.detail === 0
    const keyboardOrLabel = keyboard || (event.target instanceof Element && Boolean(event.target.closest('.fish-name')))
    let selected = service
    if (status === 'ready') {
      const caption = keyboardOrLabel ? undefined : captionAtPoint(event.clientX, event.clientY)
      if (keyboardOrLabel || caption) {
        selected = caption ?? service
        if (!controller.current?.canActivate(selected.id)) { event.preventDefault(); return undefined }
      } else {
        const picked = controller.current?.serviceAt(event.clientX, event.clientY)
        const visible = services.find(candidate => candidate.id === picked)
        if (!visible) { event.preventDefault(); return undefined }
        selected = visible
      }
    }
    const clickedAnchor = event.currentTarget
    if (eatenById.has(selected.id)) {
      event.preventDefault()
      clickedAnchor.removeAttribute('href')
      return undefined
    }
    if (!hasServiceUrl(selected)) {
      event.preventDefault()
      clickedAnchor.removeAttribute('href')
      return selected
    }
    if (selected.id !== service.id) {
      // An overlapping rectangle may belong to another fish. Let this same
      // native click open the visible fish's actual URL, retaining modifiers
      // and target behavior; no synthetic click/window.open or animation wait.
      // The native menu can read the live href after this event returns. Keep
      // it stable until the next action resolves a fresh target; a timer would
      // race Open Link / Copy Link while the menu is still open.
      setNativeFishLink(clickedAnchor, selected)
    }
    return selected
  }
  function activate(event: MouseEvent<HTMLAnchorElement>, service: ServiceConfig) {
    glassTapDetectorRef.current.reset()
    const selected = nativeTarget(event, service)
    if (!selected) return
    // Preserve the native anchor's immediate new-tab navigation. Animation is
    // only a synchronous per-fish signal and never waits before launching.
    const anchor = Array.from(overlayRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-service-id]') ?? []).find(candidate => candidate.dataset.serviceId === selected.id) ?? event.currentTarget
    if (selected.id !== service.id) anchor.focus({ preventScroll: true })
    controller.current?.activate(selected.id)
    if (status === 'ready') {
      if (!paused) {
        onFishActivatedRef.current?.(selected.id)
      }
      const focused = controller.current?.focusServiceFish?.(selected.id)
      const isZoomed = focused !== undefined ? focused : true
      setFocusedServiceId(selected.id)
      setZoomed(isZoomed)
      setFollowingServiceId(isZoomed ? selected.id : undefined)
    }
    anchor.classList.add('is-acknowledged')
    const timer = setTimeout(() => { anchor.classList.remove('is-acknowledged'); acknowledgments.current.delete(timer) }, 1000)
    acknowledgments.current.add(timer)
  }
  function spawnGlassRipple(localX: number, localY: number) {
    const id = ++rippleIdRef.current
    setGlassRipples(prev => [...prev.slice(-(MAX_GLASS_RIPPLES - 1)), { id, localX, localY }])
    const timer = setTimeout(() => {
      rippleTimersRef.current.delete(timer)
      setGlassRipples(prev => prev.filter(item => item.id !== id))
    }, GLASS_RIPPLE_LIFETIME_MS)
    rippleTimersRef.current.add(timer)
  }
  function applyZenCruiseStop(stop: ZenAutoCruiseStop | null) {
    setZenCruiseStop(stop)
    if (!stop || !controller.current) {
      setZenCruiseActivity(undefined)
      return
    }
    if (stop.kind === 'fish') {
      const started = controller.current.followServiceFish
        ? controller.current.followServiceFish(stop.serviceId)
        : Boolean(controller.current.focusServiceFish?.(stop.serviceId))
      if (started) {
        setFollowingServiceId(stop.serviceId)
        setZoomed(true)
        setZenCruiseActivity(controller.current.getFishInspectionInfo?.(stop.serviceId)?.activity)
      } else {
        setZenCruiseActivity(undefined)
      }
      return
    }
    setFollowingServiceId(undefined)
    setZenCruiseActivity(undefined)
    const isZoomed = controller.current.zoomToFocalArea?.(stop.areaId)
    if (isZoomed !== undefined) setZoomed(isZoomed)
  }

  useEffect(() => {
    const scheduler = zenCruiseSchedulerRef.current
    if (!zenMode || !zenAutoCruise || status !== 'ready') {
      const hadActive = scheduler.getSnapshot().active
      if (hadActive) {
        const yieldReason = zenCruiseYieldReasonRef.current
        zenCruiseYieldReasonRef.current = null
        scheduler.stop(zenMode ? 'manual-stop' : 'zen-exit')
        setZenCruiseStop(null)
        setZenCruiseActivity(undefined)
        if (yieldReason !== 'user-input' && controller.current) {
          const isZoomed = controller.current.resetZoom?.()
          setZoomed(Boolean(isZoomed))
          setFocusedServiceId(undefined)
          setFollowingServiceId(undefined)
          setLiveActivity(undefined)
        }
      } else {
        zenCruiseYieldReasonRef.current = null
        setZenCruiseStop(null)
        setZenCruiseActivity(undefined)
      }
      return
    }

    if (reducedMotion) {
      scheduler.stop('reduced-motion')
      setZenCruiseStop(null)
      setZenCruiseActivity(undefined)
      onZenAutoCruiseYieldRef.current?.('reduced-motion')
      return
    }

    const collectVisibleIds = () => current.current.services
      .filter(service => {
        if (!reefSpecies(service.fishId) || eatenByIdRef.current.has(service.id)) return false
        const info = controller.current?.getFishInspectionInfo?.(service.id)
        return info ? info.presentInTank : true
      })
      .map(service => service.id)

    const buildCtx = () => ({
      serviceIds: collectVisibleIds(),
      habitatPreset: current.current.habitatPreset,
      paused: current.current.paused,
      reducedMotion,
      zenMode: current.current.zenMode,
    })

    if (!scheduler.getSnapshot().active) {
      const started = scheduler.start(buildCtx())
      if (started.active && started.stop) {
        applyZenCruiseStop(started.stop)
      }
    }

    let lastTickMs = Date.now()
    const timer = setInterval(() => {
      const nowMs = Date.now()
      const dtSeconds = Math.max(0, Math.min(2, (nowMs - lastTickMs) / 1000))
      lastTickMs = nowMs
      const step = scheduler.advance(dtSeconds, buildCtx())
      if (!step.active) {
        setZenCruiseStop(null)
        setZenCruiseActivity(undefined)
        if (step.stoppedReason === 'reduced-motion') {
          onZenAutoCruiseYieldRef.current?.('reduced-motion')
        }
        return
      }
      if (step.changed) {
        applyZenCruiseStop(step.stop)
      } else if (step.stop?.kind === 'fish') {
        const info = controller.current?.getFishInspectionInfo?.(step.stop.serviceId)
        setZenCruiseActivity(info?.activity)
      }
    }, 500)

    return () => clearInterval(timer)
  }, [zenMode, zenAutoCruise, status, reducedMotion, habitatPreset])

  function onSceneClick(event: MouseEvent<HTMLElement>) {
    if (status !== 'ready' || event.defaultPrevented || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest(INTERACTIVE_OR_HUD_SELECTOR)) {
      glassTapDetectorRef.current.reset()
      return
    }
    if (zenCruiseActiveRef.current) {
      zenCruiseYieldReasonRef.current = 'user-input'
      zenCruiseSchedulerRef.current.yieldToUser()
      setZenCruiseStop(null)
      setZenCruiseActivity(undefined)
      onZenAutoCruiseYieldRef.current?.('user-input')
      resetPanoramaView()
      return
    }
    if (pointerDraggedRef.current) {
      pointerDraggedRef.current = false
      glassTapDetectorRef.current.reset()
      return
    }
    if (focusedServiceId) {
      glassTapDetectorRef.current.reset()
      resetPanoramaView()
      return
    }
    if (zoomed) {
      glassTapDetectorRef.current.reset()
      // Allow tapping the WebGPU Tridacna clam while zoomed in without kicking back to overview;
      // clicking anywhere else while zoomed still resets to panorama.
      if (!paused && controller.current?.tapClamAt?.(event.clientX, event.clientY)) {
        return
      }
      resetPanoramaView()
      return
    }
    if (paused) {
      glassTapDetectorRef.current.reset()
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const point = clientPointToStage(rect, event.clientX, event.clientY, isElementInRotatedStage(event.currentTarget))
    // AQ-154: tapping the shimmering upper water-surface zone drops a pinch right at the tap.
    if (point.stageHeight > 0 && point.localY >= 0 && point.localY <= point.stageHeight * UPPER_FEEDING_ZONE_MAX_Y_FRACTION) {
      glassTapDetectorRef.current.reset()
      if (controller.current?.feedFish?.(foodDropOptions(foodModeRef.current, { clientX: event.clientX, clientY: event.clientY }))) {
        onFeedDroppedRef.current?.()
      }
      return
    }
    // AQ-173: direct tap on the WebGPU Tridacna clam triggers protective flinch.
    if (controller.current?.tapClamAt?.(event.clientX, event.clientY)) {
      glassTapDetectorRef.current.reset()
      return
    }
    // AQ-175 AC #2/#3: intentional double-tap on open mid/lower glass triggers a subtle
    // refractive glass ripple and localized cover dart in nearby shy species.
    const eligible = reactionsAllowed
      && !isClientPointInsideEquipment(event.clientX, event.clientY)
      && controller.current?.serviceAt(event.clientX, event.clientY) === undefined
    const isDoubleTap = glassTapDetectorRef.current.recordTap({
      localX: point.localX,
      localY: point.localY,
      stageWidth: point.stageWidth,
      stageHeight: point.stageHeight,
      timeMs: Date.now(),
      eligible,
    })
    if (isDoubleTap && controller.current?.tapGlass?.({ clientX: event.clientX, clientY: event.clientY })) {
      spawnGlassRipple(point.localX, point.localY)
    }
  }
  function onScenePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (dragResetTimerRef.current) {
      clearTimeout(dragResetTimerRef.current)
      dragResetTimerRef.current = undefined
    }
    if (activePointersRef.current.size === 0) pointerDraggedRef.current = false
    activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (activePointersRef.current.size > 1) {
      pointerDraggedRef.current = true
      glassTapDetectorRef.current.reset()
    }
    controller.current?.setPointerPresence?.(null)
  }
  function onScenePointerMove(event: ReactPointerEvent<HTMLElement>) {
    lastPointerRef.current = { clientX: event.clientX, clientY: event.clientY }
    const start = activePointersRef.current.get(event.pointerId)
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > GLASS_TAP_MAX_DRAG_PX) {
      pointerDraggedRef.current = true
      glassTapDetectorRef.current.reset()
    }
    if (
      !reactionsAllowed
      || event.pointerType === 'touch'
      || event.buttons !== 0
      || activePointersRef.current.size > 0
      || (event.target instanceof Element && event.target.closest(INTERACTIVE_OR_HUD_SELECTOR))
      || isClientPointInsideEquipment(event.clientX, event.clientY)
    ) {
      controller.current?.setPointerPresence?.(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const point = clientPointToStage(rect, event.clientX, event.clientY, isElementInRotatedStage(event.currentTarget))
    if (isPointInCuriousWaterZone(point)) {
      controller.current?.setPointerPresence?.({ clientX: event.clientX, clientY: event.clientY })
    } else {
      controller.current?.setPointerPresence?.(null)
    }
  }
  function onScenePointerUp(event: ReactPointerEvent<HTMLElement>) {
    activePointersRef.current.delete(event.pointerId)
    if (activePointersRef.current.size === 0 && pointerDraggedRef.current) {
      if (dragResetTimerRef.current) clearTimeout(dragResetTimerRef.current)
      dragResetTimerRef.current = setTimeout(() => {
        pointerDraggedRef.current = false
        dragResetTimerRef.current = undefined
      }, 350)
    }
  }
  function onScenePointerCancel(event: ReactPointerEvent<HTMLElement>) {
    activePointersRef.current.delete(event.pointerId)
    pointerDraggedRef.current = true
    glassTapDetectorRef.current.reset()
    controller.current?.setPointerPresence?.(null)
  }
  function onScenePointerLeave() {
    lastPointerRef.current = undefined
    glassTapDetectorRef.current.reset()
    controller.current?.setPointerPresence?.(null)
  }
  useEffect(() => {
    const node = sceneRef.current
    if (!node) return
    const handleNativePointerLeave = () => {
      lastPointerRef.current = undefined
      glassTapDetectorRef.current.reset()
      controller.current?.setPointerPresence?.(null)
    }
    node.addEventListener('pointerleave', handleNativePointerLeave)
    return () => { node.removeEventListener('pointerleave', handleNativePointerLeave) }
  }, [])
  const effectiveHabitatPreset: HabitatPreset = renderer === 'webgl' ? 'reef' : habitatPreset
  const displaySpeciesByServiceId = buildHabitatDisplaySpeciesMap(services, effectiveHabitatPreset)
  const focusedService = focusedServiceId ? services.find(candidate => candidate.id === focusedServiceId) : undefined
  const focusedEatenRecord = focusedService ? eatenById.get(focusedService.id) : undefined
  const isFollowingFocused = Boolean(focusedService && followingServiceId === focusedService.id && !focusedEatenRecord)
  const focusedInspection = status === 'ready' && focusedService
    ? controller.current?.getFishInspectionInfo?.(focusedService.id)
    : undefined
  const focusedSpecies = focusedService
    ? ((focusedInspection?.speciesId ? getRioNegroSpeciesById(focusedInspection.speciesId) : undefined)
      ?? displaySpeciesByServiceId.get(focusedService.id)
      ?? reefSpecies(focusedService.fishId))
    : undefined
  const canFollowFocused = Boolean(focusedService && !focusedEatenRecord && (focusedInspection ? focusedInspection.presentInTank : true))
  const cycleableServices = services.filter(service => {
    if (!reefSpecies(service.fishId) || eatenById.has(service.id)) return false
    const info = controller.current?.getFishInspectionInfo?.(service.id)
    return info ? info.presentInTank : true
  })
  const stomachContents = focusedService && isPredatorSpecies(focusedService.fishId)
    ? eatenServices.filter(record => record.predatorServiceId === focusedService.id)
    : []
  function toggleFollowFocusedFish() {
    if (!focusedService || focusedEatenRecord || status !== 'ready') return
    if (followingServiceId === focusedService.id) {
      controller.current?.stopFollowingFish?.()
      setFollowingServiceId(undefined)
      return
    }
    const started = controller.current?.followServiceFish
      ? controller.current.followServiceFish(focusedService.id)
      : Boolean(controller.current?.focusServiceFish?.(focusedService.id))
    if (started) {
      setFollowingServiceId(focusedService.id)
      setZoomed(true)
    }
  }
  function cycleFocusedFish(delta: -1 | 1) {
    if (status !== 'ready' || cycleableServices.length <= 1) return
    const currentIndex = focusedServiceId
      ? cycleableServices.findIndex(service => service.id === focusedServiceId)
      : -1
    const nextIndex = currentIndex < 0
      ? (delta > 0 ? 0 : cycleableServices.length - 1)
      : (currentIndex + delta + cycleableServices.length) % cycleableServices.length
    const nextService = cycleableServices[nextIndex]
    if (!nextService) return
    const started = controller.current?.followServiceFish
      ? controller.current.followServiceFish(nextService.id)
      : Boolean(controller.current?.focusServiceFish?.(nextService.id))
    setFocusedServiceId(nextService.id)
    setFollowingServiceId(started ? nextService.id : undefined)
    setZoomed(started)
  }
  const zenCruiseFishService = zenCruiseStop?.kind === 'fish'
    ? services.find(candidate => candidate.id === zenCruiseStop.serviceId)
    : undefined
  const zenCruiseFishInspection = status === 'ready' && zenCruiseFishService
    ? controller.current?.getFishInspectionInfo?.(zenCruiseFishService.id)
    : undefined
  const zenCruiseFishSpecies = zenCruiseFishService
    ? ((zenCruiseFishInspection?.speciesId ? getRioNegroSpeciesById(zenCruiseFishInspection.speciesId) : undefined)
      ?? displaySpeciesByServiceId.get(zenCruiseFishService.id)
      ?? reefSpecies(zenCruiseFishService.fishId))
    : undefined
  const showZenCruiseCaption = status === 'ready' && zenMode && zenAutoCruise && !reducedMotion && Boolean(zenCruiseStop)
  return (
    <section ref={sceneRef} className={`aquarium-scene aquarium-three ${status === 'ready' ? 'is-rendered' : 'is-fallback'}${paused ? ' is-paused' : ''}${mounted && showUnlinkedLabels ? ' show-unlinked-labels' : ''}${zenMode ? ' is-zen-mode' : ''}`} aria-label="Aquarium with clickable service fish" onClick={onSceneClick} onPointerDown={onScenePointerDown} onPointerMove={onScenePointerMove} onPointerUp={onScenePointerUp} onPointerCancel={onScenePointerCancel} onPointerLeave={onScenePointerLeave}>
      <canvas key={`${useFallback ? 'fallback' : 'primary'}-${reefQuality ?? 'auto'}`} ref={canvasRef} className="aquarium-canvas" aria-hidden="true" />
      {glassRipples.length > 0 && (
        <div className="glass-tap-layer" aria-hidden="true">
          {glassRipples.map(ripple => (
            <span
              key={ripple.id}
              className="glass-tap-ripple"
              style={{ transform: `translate3d(${ripple.localX}px, ${ripple.localY}px, 0)` }}
            >
              <span className="glass-tap-ring glass-tap-ring--outer" />
              <span className="glass-tap-ring glass-tap-ring--inner" />
              <span className="glass-tap-core" />
            </span>
          ))}
        </div>
      )}
      <div ref={overlayRef} className="aquarium-link-layer" inert={zenMode || undefined}>
        {services.map(service => {
          const species = displaySpeciesByServiceId.get(service.id)
          if (!species) return null
          const linked = hasServiceUrl(service)
          const spotlight = Boolean(highlightedServiceId && highlightedServiceId === service.id && !eatenById.has(service.id))
          return <a key={service.id} data-service-id={service.id} data-spotlight={spotlight ? 'true' : undefined}
            role={linked ? undefined : 'button'}
            onKeyDown={event => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              // A context menu on an overlapping fish may have borrowed its URL.
              // Restore the focused fish before the browser decides how to activate it.
              setNativeFishLink(event.currentTarget, service)
              if (linked) return
              event.preventDefault()
              if (event.key === 'Enter' && !event.repeat) event.currentTarget.click()
            }}
            onKeyUp={event => {
              if (!linked && event.key === ' ') event.currentTarget.click()
            }}
            className={`aquarium-fish-link${linked ? '' : ' is-unlinked'}`} href={linked ? service.url : undefined} target={linked ? '_blank' : undefined} rel={linked ? 'noreferrer' : undefined} aria-label={linked ? `Open ${service.name} in a new tab` : `Inspect ${service.name} (${species.commonName}, no link)`} title={linked ? `${service.name} · ${species.commonName}` : `${service.name} · ${species.commonName} · no link`} onClick={event => activate(event, service)} onAuxClick={event => { if (event.button === 1) activate(event, service) }} onContextMenu={event => { nativeTarget(event, service) }}>
            <FishFigure fish={species} />
            <span className="fish-name"><i className={`fish-status-dot${linked ? '' : ' is-unlinked'}`} aria-hidden="true" /><span>{service.name}</span>{!linked && <small className="no-link-badge">no link</small>}{service.isExample && <small>example</small>}</span>
            <span className="fish-link-tooltip" aria-hidden="true">{service.name}</span>
          </a>
        })}
      </div>
      {mounted && fpsCounterEnabled && <div ref={fpsBadgeRef} className="fps-counter-badge" aria-hidden="true">—</div>}
      {equipmentReadouts && onOpenEquipmentSettings && Object.values(equipmentReadouts).some(Boolean) && (
        <EquipmentInspection
          controller={controller.current}
          readouts={equipmentReadouts}
          disabled={dialogOpen}
          onOpenSettings={onOpenEquipmentSettings}
          onInspect={() => glassTapDetectorRef.current.reset()}
        />
      )}
      {networkPump && <NetworkPump pump={networkPump} paused={paused} inScene={renderer !== 'webgl'} zenHidden={zenMode} />}
      {diskReservoir && <DiskReservoir reservoir={diskReservoir} inScene={renderer === 'webgpu' && status === 'ready'} zenHidden={zenMode} />}
      {mounted && thermometerPlacement !== 'hidden' && (
        <AquariumThermometer
          placement={thermometerPlacement}
          sensorId={thermometerSensorId}
          reading={thermometerReading}
          zenHidden={zenMode}
          inScene={heaterInScene}
        />
      )}
      {status === 'ready' && focusedService && focusedSpecies && (
        <aside className={`fish-inspect-card${isFollowingFocused ? ' is-following' : ''}`} aria-label={`Field guide for ${focusedService.name}`} inert={zenMode || undefined}>
          <div className="fish-inspect-top">
            <span className="fish-inspect-thumb" aria-hidden="true">
              <img src={focusedSpecies.thumbnail} alt="" />
            </span>
            <div className="fish-inspect-details">
              <div className="fish-inspect-heading">
                <span className="fish-inspect-title">
                  <i className={`fish-status-dot${hasServiceUrl(focusedService) && !focusedEatenRecord ? '' : ' is-unlinked'}`} aria-hidden="true" />
                  <span className="fish-inspect-name">{focusedService.name}</span>
                  {focusedEatenRecord ? <small className="eaten-badge">410 · eaten</small> : !hasServiceUrl(focusedService) && <small className="no-link-badge">no link</small>}
                </span>
                {liveActivity && !focusedEatenRecord && (
                  <span className="fish-inspect-activity" data-activity={liveActivity.toLowerCase()}>
                    <i className="fish-inspect-activity-dot" aria-hidden="true" />
                    <span>{liveActivity}</span>
                  </span>
                )}
              </div>
              <div className="fish-inspect-taxonomy">
                <span className="fish-inspect-species">{focusedSpecies.commonName}</span>
                <span className="fish-inspect-sep" aria-hidden="true">·</span>
                <em className="fish-inspect-scientific" lang="la">{focusedSpecies.scientificName}</em>
              </div>
              <p className="fish-inspect-habitat">{focusedSpecies.habitat}</p>
              {stomachContents.length > 0 && (
                <span className="fish-inspect-stomach">Stomach contents: {stomachContents.map(record => record.serviceName).join(', ')}</span>
              )}
            </div>
            <button
              className="fish-inspect-close fish-inspect-reset"
              type="button"
              onClick={resetPanoramaView}
              aria-label="Close inspection and reset view"
              title="Close (Esc)"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="fish-inspect-bar">
            <div className="fish-inspect-nav" role="group" aria-label="Fish inspection controls">
              <button
                className="fish-inspect-cycle"
                type="button"
                onClick={() => cycleFocusedFish(-1)}
                disabled={cycleableServices.length <= 1}
                title="Previous fish"
              >
                <span aria-hidden="true">‹</span>
                <span>Prev<span className="sr-only">ious fish</span></span>
              </button>
              <button
                className="fish-inspect-cycle"
                type="button"
                onClick={() => cycleFocusedFish(1)}
                disabled={cycleableServices.length <= 1}
                title="Next fish"
              >
                <span>Next<span className="sr-only"> fish</span></span>
                <span aria-hidden="true">›</span>
              </button>
              {!focusedEatenRecord && (
                <button
                  ref={inspectFollowBtnRef}
                  className={`fish-inspect-follow${isFollowingFocused ? ' is-active' : ''}`}
                  type="button"
                  aria-pressed={isFollowingFocused}
                  disabled={!canFollowFocused}
                  onClick={toggleFollowFocusedFish}
                  title={isFollowingFocused ? 'Stop following this fish' : 'Follow this fish live'}
                >
                  <i className="fish-inspect-follow-dot" aria-hidden="true" />
                  <span>{isFollowingFocused ? 'Following' : 'Follow'}</span>
                </button>
              )}
            </div>
            <div className="fish-inspect-actions">
              {focusedEatenRecord ? (
                <span className="fish-inspect-unlinked">410 Gone · Eaten by {focusedEatenRecord.predatorName}</span>
              ) : hasServiceUrl(focusedService) ? (
                <a
                  className="fish-inspect-launch"
                  href={focusedService.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open service ${focusedService.name} in a new tab`}
                >
                  Open service <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <span className="fish-inspect-unlinked">Display only</span>
              )}
              {stomachContents.length > 0 && onRestockEatenFish && (
                <button className="fish-inspect-restock" type="button" onClick={onRestockEatenFish}>Restock</button>
              )}
            </div>
          </div>
        </aside>
      )}
      {mounted && toastRecord && !dialogOpen && (
        <div className="aquarium-toast-region" role="region" aria-label="Aquarium events" inert={zenMode || undefined}>
          <div className="aquarium-toast" role="status" aria-live="polite">
            <span className="aquarium-toast-copy">
              <strong>{toastRecord.predatorName}</strong> swallowed <em>{toastRecord.serviceName}</em> ({toastRecord.domain}) — <code>410 Gone</code>
            </span>
            <div className="aquarium-toast-actions">
              {onRestockEatenFish && (
                <button type="button" className="aquarium-toast-restock" onClick={onRestockEatenFish}>Restock</button>
              )}
              <button type="button" className="aquarium-toast-dismiss" aria-label="Dismiss notification" onClick={() => setToastRecord(undefined)}>×</button>
            </div>
          </div>
        </div>
      )}
      {status === 'ready' && <div className="aquarium-zoom-controls" role="group" aria-label="Camera zoom" inert={zenMode || undefined}>
        <button className="scene-control icon-control" type="button" onClick={() => { setViewsOpen(false); setActiveFocalArea(null); const isZoomed = controller.current?.zoomIn(); if (isZoomed !== undefined) setZoomed(isZoomed) }} aria-label="Zoom in" title="Zoom in"><span aria-hidden="true">+</span></button>
        <button className="scene-control icon-control" type="button" onClick={() => {
          setViewsOpen(false)
          const isZoomed = controller.current?.zoomOut()
          if (isZoomed !== undefined) {
            setZoomed(isZoomed)
            setActiveFocalArea(isZoomed ? null : 'overview')
            if (!isZoomed) setFollowingServiceId(undefined)
          }
        }} aria-label="Zoom out" title="Zoom out"><span aria-hidden="true">−</span></button>
        <div ref={viewsGroupRef} className="zoom-views-group">
          <button
            ref={viewsTriggerRef}
            className={`scene-control zoom-views-control${activeFocalArea && activeFocalArea !== 'overview' ? ' is-active' : ''}`}
            type="button"
            aria-expanded={viewsOpen}
            aria-controls="aquarium-views-panel"
            onClick={() => setViewsOpen(open => !open)}
            title="Jump to scenic aquarium viewpoints (1–4)"
          >
            <ViewfinderIcon />
            <span>Views</span>
          </button>
          {viewsOpen && (
            <div id="aquarium-views-panel" className="zoom-views-panel" role="group" aria-label="Scenic viewpoints">
              {getFocalAreasForHabitat(effectiveHabitatPreset).map(area => {
                const isSelected = activeFocalArea === area.id
                return (
                  <button
                    key={area.id}
                    type="button"
                    className={`scene-control zoom-view-option${isSelected ? ' is-selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => selectFocalArea(area.id)}
                  >
                    <kbd className="zoom-view-key" aria-hidden="true">{area.shortcut}</kbd>
                    <span className="zoom-view-copy">
                      <strong>{area.label}</strong>
                      <small>{area.subtitle}</small>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <button className="scene-control" type="button" onClick={resetPanoramaView} disabled={!zoomed && !focusedServiceId} aria-label="Reset view to full tank overview" title="Reset view (Esc)">Reset view</button>
      </div>}
      {showZenCruiseCaption && zenCruiseStop && (
        <div className="zen-cruise-caption" aria-live="polite" aria-atomic="true">
          <span className="zen-cruise-caption-dot" aria-hidden="true" />
          {zenCruiseStop.kind === 'fish' && zenCruiseFishSpecies ? (
            <div className="zen-cruise-caption-text">
              <span className="zen-cruise-caption-title">
                <strong>{zenCruiseFishSpecies.commonName}</strong>
                <em lang="la">{zenCruiseFishSpecies.scientificName}</em>
              </span>
              {zenCruiseActivity && (
                <span className="zen-cruise-caption-sub">{zenCruiseActivity}</span>
              )}
            </div>
          ) : zenCruiseStop.kind === 'focal-area' ? (
            <div className="zen-cruise-caption-text">
              <span className="zen-cruise-caption-title">
                <strong>{zenCruiseStop.label}</strong>
              </span>
              <span className="zen-cruise-caption-sub">{zenCruiseStop.subtitle}</span>
            </div>
          ) : null}
        </div>
      )}
      {status === 'failed' && <p className="aquarium-load-notice" role="status">Aquarium visuals unavailable. Your service links and Settings still work.</p>}
    </section>
  )
}
