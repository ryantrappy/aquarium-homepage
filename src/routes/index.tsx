import { EQUIPMENT_SETTINGS, type EquipmentKind } from '../lib/equipment-inspection'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { DiskReservoirSettings, useDiskReservoir } from '../components/DiskReservoir'
import { NetworkPumpSettings, useNetworkPump } from '../components/NetworkPump'
import { AquariumScene, type FollowServiceRequest } from '../components/AquariumScene'
import { FeedingControl } from '../components/FeedingControl'
import type { ReefFoodMode } from '../lib/reef-foods'
import { ReefStockingControl } from '../components/ReefStockingControl'
import { includeExtraShortcuts, readReefStocking, stockReef, writeReefStocking, type ReefStocking } from '../lib/reef-stocking'
import { DemoStockingControls } from '../components/DemoStockingControls'
import { CameraIcon, CloseIcon, CompassIcon, EyeIcon, FishIcon, PauseIcon, ServicesIcon, SettingsIcon, SoundIcon } from '../components/Icons'
import { ServicesDialog } from '../components/ServicesDialog'
import { ServiceManager } from '../components/ServiceManager'
import type { SceneStatus } from '../rendering/scene/aquarium'
import {
  exportAquariumSnapshot,
  formatSnapshotResultMessage,
  type SnapshotExportResult,
} from '../lib/aquarium-snapshot'
import {
  formatZenAutoCruiseAnnouncement,
  formatZenModeAnnouncement,
  hasOpenDialog,
  parseZenAutoCruiseQuery,
  resolveZenShortcutAction,
} from '../lib/zen-mode'
import { canAccessPrivateAquarium, isDemoModeStatus } from '../lib/auth'
import {
  DEFAULT_DEMO_STOCKING_PREFS,
  normalizeDemoFishCount,
  readDemoStockingPrefs,
  selectDemoServices,
  writeDemoStockingPrefs,
  type DemoStockingPrefs,
} from '../lib/demo-services'
import { exportServices } from '../lib/services'
import { resolveFocusRestoreTarget, useQuickLauncherShortcut } from '../lib/quick-launcher'
import { readFpsCounterEnabled, writeFpsCounterEnabled } from '../lib/debug-settings'
import { readShowUnlinkedLabels, writeShowUnlinkedLabels } from '../lib/label-settings'
import {
  DEFAULT_HABITAT_PRESET,
  normalizeHabitatPreset,
  resolveInitialHabitatPreset,
  writeHabitatPreset,
  type HabitatPreset,
} from '../lib/habitat-preset'
import { resolveHabitatUiCopy } from '../lib/habitat-species'
import {
  DEFAULT_REEF_QUALITY_PREFERENCE,
  normalizeReefQualityPreference,
  readReefQualityPreference,
  readReefQualityQueryOverride,
  resolveEffectiveReefQuality,
  writeReefQualityPreference,
  type ReefQuality,
  type ReefQualityPreference,
} from '../lib/quality-settings'
import {
  readServerRuntimeConfig,
  type ServerDefaultQualitySource,
} from '../server/runtime-config'
import {
  DEFAULT_LIGHTING_MODE,
  DEFAULT_WEATHER_MODE,
  normalizeLightingMode,
  normalizeWeatherMode,
  resolveInitialLightingMode,
  resolveInitialWeatherMode,
  writeLightingMode,
  writeWeatherMode,
  type LightingMode,
  type WeatherMode,
} from '../lib/lighting-settings'
import {
  DEFAULT_POINTER_REACTIONS_ENABLED,
  readPointerReactionsEnabled,
  writePointerReactionsEnabled,
} from '../lib/pointer-reaction-settings'
import {
  DEFAULT_TERRITORY_ZONING_ENABLED,
  resolveInitialTerritoryZoningEnabled,
  writeTerritoryZoningEnabled,
} from '../lib/territory-zoning'
import { FLAGTAIL_GROUPER_ID } from '../lib/fish'
import {
  readPredationEnabled,
  writePredationEnabled,
  type EatenServiceRecord,
} from '../lib/predation-settings'
import {
  DEFAULT_CPU_TEMPERATURE_SENSOR_ID,
  DEFAULT_THERMOMETER_PLACEMENT,
  normalizeThermometerPlacement,
  normalizeThermometerSensorId,
  readThermometerPlacement,
  readThermometerSensorId,
  startCpuTemperaturePolling,
  writeThermometerPlacement,
  writeThermometerSensorId,
  type CpuTemperatureReading,
  type CpuTemperatureSensor,
  type ThermometerPlacement,
} from '../lib/thermometer-settings'
import {
  DEFAULT_REEF_AUDIO_VOLUME,
  createReefAudioEngine,
  isWebAudioSupported,
  normalizeReefAudioVolume,
  readReefAudioPrefs,
  writeReefAudioPrefs,
  type ReefAudioEngine,
} from '../lib/reef-audio'
import { useAuth } from '../lib/useAuth'
import { useServices } from '../lib/useServices'

const getServerRuntimeConfig = createServerFn({ method: 'GET' }).handler(() => {
  return readServerRuntimeConfig()
})

export const Route = createFileRoute('/')({
  loader: () => getServerRuntimeConfig(),
  component: ReefHomeRoute,
})

function ReefHomeRoute() {
  const runtimeConfig = Route.useLoaderData()
  return (
    <ReefHome
      serverDefaultQuality={runtimeConfig.defaultReefQuality}
      serverDefaultQualitySource={runtimeConfig.defaultReefQualitySource}
    />
  )
}

export type ReefHomeProps = {
  serverDefaultQuality?: ReefQuality
  serverDefaultQualitySource?: ServerDefaultQualitySource
}

export function ReefHome({
  serverDefaultQuality,
  serverDefaultQualitySource,
}: ReefHomeProps = {}) {
  const { authStatus, authLoaded } = useAuth()
  const canAccessPrivate = authLoaded && canAccessPrivateAquarium(authStatus)
  const { services, isLoaded, loadError, retryLoad, addService, updateService, deleteService, importServices, resetServices } = useServices(canAccessPrivate)
  const demoMode = authLoaded && isDemoModeStatus(authStatus)
  const [managerOpen, setManagerOpen] = useState(false)
  const [servicesOpen, setServicesOpen] = useState(false)
  const [highlightedServiceId, setHighlightedServiceId] = useState<string | undefined>(undefined)
  const [focusFishRequest, setFocusFishRequest] = useState<{ serviceId: string; seq: number } | undefined>(undefined)
  const [demoPopoverOpen, setDemoPopoverOpen] = useState(false)
  const [demoStocking, setDemoStocking] = useState<DemoStockingPrefs>(DEFAULT_DEMO_STOCKING_PREFS)
  const [paused, setPaused] = useState(false)
  // Debug FPS counter (AQ-83 AC #1): opt-in, default off, persisted locally.
  // SSR-safe: the stored value is read after mount, so the first client
  // render matches the server HTML (no badge, checkbox unchecked) and the
  // hydration mismatch (React error #418) from a render-time localStorage
  // read is gone. The badge itself is also mount-gated in AquariumScene.
  const [fpsCounterEnabled, setFpsCounterEnabled] = useState(false)
  const [showUnlinkedLabels, setShowUnlinkedLabels] = useState(false)
  const [reefStocking, setReefStocking] = useState<ReefStocking>('normal')
  const [renderer, setRenderer] = useState<'webgpu' | 'webgl'>()
  const [habitatPreset, setHabitatPreset] = useState<HabitatPreset>(DEFAULT_HABITAT_PRESET)
  const [qualityPreference, setQualityPreference] = useState<ReefQualityPreference>(DEFAULT_REEF_QUALITY_PREFERENCE)
  const [qualityQueryOverride, setQualityQueryOverride] = useState<ReefQuality | undefined>(undefined)
  const [qualityHydrated, setQualityHydrated] = useState(false)
  const [lightingMode, setLightingMode] = useState<LightingMode>(DEFAULT_LIGHTING_MODE)
  const [weatherMode, setWeatherMode] = useState<WeatherMode>(DEFAULT_WEATHER_MODE)
  const [pointerReactionsEnabled, setPointerReactionsEnabled] = useState(DEFAULT_POINTER_REACTIONS_ENABLED)
  const [territoryZoningEnabled, setTerritoryZoningEnabled] = useState(DEFAULT_TERRITORY_ZONING_ENABLED)
  const [predationEnabled, setPredationEnabled] = useState(false)
  // Opt-in procedural ambient reef soundscape (AQ-181): strictly off on SSR and
  // initial mount so no AudioContext is instantiated or resumed before user opt-in.
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [audioArmed, setAudioArmed] = useState(false)
  const [audioVolume, setAudioVolume] = useState(DEFAULT_REEF_AUDIO_VOLUME)
  const [audioSupported, setAudioSupported] = useState(true)
  const audioEngineRef = useRef<ReefAudioEngine | null>(null)
  const audioVolumeRef = useRef(DEFAULT_REEF_AUDIO_VOLUME)
  audioVolumeRef.current = audioVolume
  const [eatenServices, setEatenServices] = useState<readonly EatenServiceRecord[]>([])
  const [restockSignal, setRestockSignal] = useState(0)
  const [feedSignal, setFeedSignal] = useState(0)
  const [foodMode, setFoodMode] = useState<ReefFoodMode>('mix')
  const [foodChooserAvailable, setFoodChooserAvailable] = useState(false)
  const [followRequest, setFollowRequest] = useState<FollowServiceRequest | undefined>(undefined)
  const [feedPulse, setFeedPulse] = useState(false)
  const [statusAnnouncement, setStatusAnnouncement] = useState('')
  const lastAnnouncementRef = useRef('')
  const feedPulseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const feedDropCount = useRef(0)
  const [zenMode, setZenMode] = useState(false)
  const [zenAutoCruise, setZenAutoCruise] = useState(false)
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>('loading')
  const [capturingSnapshot, setCapturingSnapshot] = useState(false)
  const snapshotCaptureRef = useRef<(() => Promise<Blob | null>) | null>(null)
  const zenRevealTrigger = useRef<HTMLButtonElement | null>(null)
  const focusBeforeZenRef = useRef<HTMLElement | null>(null)
  const zenModeRef = useRef(zenMode)
  zenModeRef.current = zenMode
  const zenAutoCruiseRef = useRef(zenAutoCruise)
  zenAutoCruiseRef.current = zenAutoCruise
  const capturingSnapshotRef = useRef(false)
  const [thermometerPlacement, setThermometerPlacement] = useState<ThermometerPlacement>(DEFAULT_THERMOMETER_PLACEMENT)
  const [thermometerSensorId, setThermometerSensorId] = useState<string>(DEFAULT_CPU_TEMPERATURE_SENSOR_ID)
  const [thermometerPrefsLoaded, setThermometerPrefsLoaded] = useState(false)
  const [thermometerSensors, setThermometerSensors] = useState<CpuTemperatureSensor[]>([])
  const [thermometerReading, setThermometerReading] = useState<CpuTemperatureReading | undefined>(undefined)

  useEffect(() => {
    // A predation record includes the service name and private hostname.
    setEatenServices([])
  }, [canAccessPrivate])

  useEffect(() => {
    setFpsCounterEnabled(readFpsCounterEnabled())
    setShowUnlinkedLabels(readShowUnlinkedLabels())
    setReefStocking(readReefStocking())
    setHabitatPreset(resolveInitialHabitatPreset(window.location.search))
    setQualityPreference(readReefQualityPreference())
    setQualityQueryOverride(readReefQualityQueryOverride(window.location.search))
    setQualityHydrated(true)
    setLightingMode(resolveInitialLightingMode(window.location.search))
    setWeatherMode(resolveInitialWeatherMode(window.location.search))
    setPointerReactionsEnabled(readPointerReactionsEnabled())
    setTerritoryZoningEnabled(resolveInitialTerritoryZoningEnabled(window.location.search))
    setPredationEnabled(readPredationEnabled())
    setThermometerPlacement(readThermometerPlacement())
    setThermometerSensorId(readThermometerSensorId())
    setDemoStocking(readDemoStockingPrefs())
    setThermometerPrefsLoaded(true)
    if (parseZenAutoCruiseQuery(window.location.search)) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      setZenMode(true)
      if (!reduced) setZenAutoCruise(true)
    }

    const supported = isWebAudioSupported()
    setAudioSupported(supported)
    const storedAudio = readReefAudioPrefs()
    setAudioVolume(storedAudio.volume)
    audioVolumeRef.current = storedAudio.volume
    // Keep previously enabled sound gracefully armed until the user's next
    // explicit click/gesture so we never trigger browser autoplay warnings.
    if (storedAudio.enabled && supported) {
      setAudioArmed(true)
    }
  }, [])

  useEffect(() => {
    if (!canAccessPrivate) {
      setThermometerSensors([])
      setThermometerReading(undefined)
      return
    }
    if (!thermometerPrefsLoaded) return
    if (thermometerPlacement === 'hidden' && !managerOpen) return

    return startCpuTemperaturePolling({
      sensorId: thermometerSensorId,
      onTelemetry: (telemetry) => {
        setThermometerSensors(telemetry.sensors)
        setThermometerReading(telemetry.reading)
      },
    })
  }, [canAccessPrivate, managerOpen, thermometerPlacement, thermometerPrefsLoaded, thermometerSensorId])
  const [reducedBySystem, setReducedBySystem] = useState(false)
  const servicesTrigger = useRef<HTMLButtonElement | null>(null)
  const servicesReturnFocusRef = useRef<HTMLElement | null>(null)
  const [equipmentSettingsId, setEquipmentSettingsId] = useState<string>()
  const managerTrigger = useRef<HTMLElement | null>(null)
  const demoTrigger = useRef<HTMLButtonElement | null>(null)
  const demoPopover = useRef<HTMLElement | null>(null)
  const demoClose = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedBySystem(preference.matches)
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!demoMode) setDemoPopoverOpen(false)
  }, [demoMode])

  useEffect(() => {
    if (!demoPopoverOpen) return
    demoClose.current?.focus({ preventScroll: true })
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setDemoPopoverOpen(false)
      window.requestAnimationFrame(() => demoTrigger.current?.focus())
    }
    function dismissOutside(event: PointerEvent | FocusEvent) {
      const target = event.target as Node | null
      if (!target) return
      if (demoPopover.current?.contains(target) || demoTrigger.current?.contains(target)) return
      setDemoPopoverOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', dismissOutside)
    window.addEventListener('focusin', dismissOutside)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', dismissOutside)
      window.removeEventListener('focusin', dismissOutside)
    }
  }, [demoPopoverOpen])

  const demoServices = useMemo(() => selectDemoServices(demoStocking), [demoStocking])
  const activeServices = canAccessPrivate ? services : demoServices

  const canStockReef = habitatPreset === 'reef' && renderer === 'webgpu'
  const mode = canStockReef ? reefStocking : 'normal'
  const tankServices = useMemo(() => stockReef(activeServices, mode), [activeServices, mode])

  const shortcuts = useMemo(() => mode === 'nemo'
    ? includeExtraShortcuts(tankServices, activeServices)
    : tankServices, [activeServices, mode, tankServices])
  const demoTitle = mode === 'nemo' ? `Nemo mode · ${tankServices.length} fish`
    : mode === 'clown' ? 'Oops all clownfish'
    : undefined

  function changeReefStocking(next: ReefStocking) {
    setReefStocking(next)
    writeReefStocking(next)
  }

  function changeDemoFishCount(count: number) {
    setDemoStocking((prev) => {
      const next: DemoStockingPrefs = {
        ...prev,
        fishCount: normalizeDemoFishCount(count),
        maxFish: false,
      }
      writeDemoStockingPrefs(next)
      return next
    })
  }

  function toggleDemoMaxFish(maxFish: boolean) {
    setDemoStocking((prev) => {
      const next: DemoStockingPrefs = { ...prev, maxFish }
      writeDemoStockingPrefs(next)
      return next
    })
  }

  function downloadServices() {
    const blob = new Blob([exportServices(activeServices)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'reef-control-services.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  useQuickLauncherShortcut({
    enabled: !servicesOpen && !managerOpen && !demoPopoverOpen,
    onOpen: (activeElement) => {
      servicesReturnFocusRef.current = activeElement
      setDemoPopoverOpen(false)
      setServicesOpen(true)
    },
  })

  function openServices(event: MouseEvent<HTMLButtonElement>) {
    servicesTrigger.current = event.currentTarget
    servicesReturnFocusRef.current = event.currentTarget
    setDemoPopoverOpen(false)
    setServicesOpen(true)
  }

  function closeServices(restoreFocus = true) {
    setServicesOpen(false)
    setHighlightedServiceId(undefined)
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        if (zenModeRef.current) {
          zenRevealTrigger.current?.focus({ preventScroll: true })
        } else {
          const target = resolveFocusRestoreTarget(servicesReturnFocusRef.current, servicesTrigger.current)
          target?.focus()
        }
      })
    }
  }

  function focusServiceFromDialog(serviceId: string) {
    closeServices(false)
    setFocusFishRequest((prev) => ({ serviceId, seq: (prev?.seq ?? 0) + 1 }))
  }

  function openManager(event: MouseEvent<HTMLButtonElement>) {
    setEquipmentSettingsId(undefined)
    managerTrigger.current = event.currentTarget
    setDemoPopoverOpen(false)
    setManagerOpen(true)
  }

  function openEquipmentSettings(kind: EquipmentKind, trigger: HTMLButtonElement | null) {
    if (!canAccessPrivate) return
    managerTrigger.current = trigger
    setEquipmentSettingsId(EQUIPMENT_SETTINGS[kind].controlId)
    setDemoPopoverOpen(false)
    setManagerOpen(true)
  }

  function manageFromServices() {
    setEquipmentSettingsId(undefined)
    managerTrigger.current = resolveFocusRestoreTarget(servicesReturnFocusRef.current, servicesTrigger.current)
    closeServices(false)
    window.requestAnimationFrame(() => setManagerOpen(true))
  }

  function followFromServices(serviceId: string) {
    closeServices(false)
    setFollowRequest((prev) => ({ serviceId, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  function closeManager() {
    setManagerOpen(false)
    window.requestAnimationFrame(() => {
      if (zenModeRef.current) zenRevealTrigger.current?.focus({ preventScroll: true })
      else if (managerTrigger.current?.isConnected) managerTrigger.current.focus()
      else if (equipmentSettingsId) servicesTrigger.current?.focus()
    })
  }

  const reservoir = useDiskReservoir({ enabled: canAccessPrivate })
  const pump = useNetworkPump({ enabled: canAccessPrivate })
  const motionStopped = paused || reducedBySystem
  const soundOn = audioEnabled && audioVolume > 0
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const reducedBySystemRef = useRef(reducedBySystem)
  reducedBySystemRef.current = reducedBySystem
  const habitatPresetRef = useRef(habitatPreset)
  habitatPresetRef.current = habitatPreset
  const weatherModeRef = useRef(weatherMode)
  weatherModeRef.current = weatherMode

  function ensureAudioEngine(): ReefAudioEngine {
    if (!audioEngineRef.current) {
      const engine = createReefAudioEngine({ habitatPreset: habitatPresetRef.current })
      engine.setVolume(audioVolumeRef.current)
      engine.setPaused(pausedRef.current)
      engine.setReducedMotion(reducedBySystemRef.current)
      engine.setRainShower?.(weatherModeRef.current === 'rain')
      audioEngineRef.current = engine
    }
    return audioEngineRef.current
  }

  function togglePaused() {
    const nextPaused = !paused
    pausedRef.current = nextPaused
    setPaused(nextPaused)
    audioEngineRef.current?.setPaused(nextPaused)
  }

  useEffect(() => {
    audioEngineRef.current?.setPaused(paused)
  }, [paused])

  useEffect(() => {
    audioEngineRef.current?.setReducedMotion(reducedBySystem)
  }, [reducedBySystem])

  useEffect(() => {
    audioEngineRef.current?.setHabitatPreset(habitatPreset)
  }, [habitatPreset])

  useEffect(() => () => {
    audioEngineRef.current?.dispose()
    audioEngineRef.current = null
  }, [])

  // When a returning user previously opted in via localStorage, resume cleanly
  // on their next explicit page click or key gesture without triggering browser
  // autoplay warnings. Never runs when audio was not previously enabled.
  useEffect(() => {
    if (!audioArmed || audioEnabled || !audioSupported) return
    function resumeArmedSound() {
      const engine = ensureAudioEngine()
      const nextVolume = audioVolumeRef.current > 0 ? audioVolumeRef.current : DEFAULT_REEF_AUDIO_VOLUME
      if (nextVolume !== audioVolumeRef.current) {
        setAudioVolume(nextVolume)
        audioVolumeRef.current = nextVolume
      }
      engine.setVolume(nextVolume)
      const started = engine.setEnabled(true)
      setAudioArmed(false)
      setAudioEnabled(started)
      if (!started) setAudioSupported(engine.isSupported())
    }
    function onWindowClick(event: globalThis.MouseEvent) {
      if (event.target instanceof Element && event.target.closest('[data-audio-control]')) return
      resumeArmedSound()
    }
    function onWindowKeyDown(event: KeyboardEvent) {
      if (event.key === 'Tab' || event.key === 'Escape' || event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') return
      if (event.target instanceof Element && event.target.closest('[data-audio-control]')) return
      resumeArmedSound()
    }
    window.addEventListener('click', onWindowClick)
    window.addEventListener('keydown', onWindowKeyDown)
    return () => {
      window.removeEventListener('click', onWindowClick)
      window.removeEventListener('keydown', onWindowKeyDown)
    }
  }, [audioArmed, audioEnabled, audioSupported, paused, reducedBySystem])

  function toggleAudio(nextEnabled: boolean) {
    if (!audioSupported && nextEnabled) return
    setAudioArmed(false)
    if (nextEnabled) {
      const effectiveVolume = audioVolume > 0 ? audioVolume : DEFAULT_REEF_AUDIO_VOLUME
      if (effectiveVolume !== audioVolume) {
        setAudioVolume(effectiveVolume)
        audioVolumeRef.current = effectiveVolume
      }
      const engine = ensureAudioEngine()
      engine.setVolume(effectiveVolume)
      const started = engine.setEnabled(true)
      setAudioEnabled(started)
      setAudioSupported(engine.isSupported())
      writeReefAudioPrefs({ enabled: started, volume: effectiveVolume })
    } else {
      audioEngineRef.current?.setEnabled(false)
      setAudioEnabled(false)
      writeReefAudioPrefs({ enabled: false, volume: audioVolume })
    }
  }

  function changeAudioVolume(nextVolume: number) {
    const normalized = normalizeReefAudioVolume(nextVolume, DEFAULT_REEF_AUDIO_VOLUME)
    setAudioVolume(normalized)
    audioVolumeRef.current = normalized
    if (!audioEnabled && normalized > 0) {
      if (!audioSupported) return
      setAudioArmed(false)
      const engine = ensureAudioEngine()
      engine.setVolume(normalized)
      const started = engine.setEnabled(true)
      setAudioEnabled(started)
      setAudioSupported(engine.isSupported())
      writeReefAudioPrefs({ enabled: started, volume: normalized })
      return
    }
    audioEngineRef.current?.setVolume(normalized)
    writeReefAudioPrefs({ enabled: audioEnabled || audioArmed, volume: normalized })
  }

  function handleFishActivated() {
    audioEngineRef.current?.playStartleCue()
  }

  function toggleFpsCounter(enabled: boolean) {
    setFpsCounterEnabled(enabled)
    writeFpsCounterEnabled(enabled)
  }

  function toggleShowUnlinkedLabels(enabled: boolean) {
    setShowUnlinkedLabels(enabled)
    writeShowUnlinkedLabels(enabled)
  }

  const resolvedQuality = useMemo(() => resolveEffectiveReefQuality({
    search: qualityQueryOverride ? `?reefQuality=${qualityQueryOverride}` : '',
    preference: qualityPreference,
    serverDefaultQuality,
    serverDefaultSource: serverDefaultQualitySource,
  }), [qualityQueryOverride, qualityPreference, serverDefaultQuality, serverDefaultQualitySource])

  function changeHabitatPreset(preset: HabitatPreset) {
    const normalized = normalizeHabitatPreset(preset)
    setHabitatPreset(normalized)
    writeHabitatPreset(normalized)
  }

  function changeQualityPreference(preference: ReefQualityPreference) {
    const normalized = normalizeReefQualityPreference(preference)
    setQualityPreference(normalized)
    writeReefQualityPreference(normalized)
  }

  function changeLightingMode(mode: LightingMode) {
    const normalized = normalizeLightingMode(mode)
    setLightingMode(normalized)
    writeLightingMode(normalized)
  }

  function changeWeatherMode(mode: WeatherMode) {
    const normalized = normalizeWeatherMode(mode)
    setWeatherMode(normalized)
    writeWeatherMode(normalized)
    audioEngineRef.current?.setRainShower?.(normalized === 'rain')
  }

  function toggleWeatherMode(enabled: boolean) {
    changeWeatherMode(enabled ? 'clouds' : 'off')
  }

  function togglePointerReactions(enabled: boolean) {
    setPointerReactionsEnabled(enabled)
    writePointerReactionsEnabled(enabled)
  }

  function toggleTerritoryZoning(enabled: boolean) {
    setTerritoryZoningEnabled(enabled)
    writeTerritoryZoningEnabled(enabled)
  }

  useEffect(() => () => {
    if (feedPulseTimer.current) clearTimeout(feedPulseTimer.current)
  }, [])

  function triggerFeed() {
    if (motionStopped) return
    setFeedSignal((value) => value + 1)
  }

  function announceStatus(message: string) {
    const next = message === lastAnnouncementRef.current ? `${message}\u00A0` : message
    lastAnnouncementRef.current = next
    setStatusAnnouncement(next)
  }

  function setZenDisplayMode(next: boolean, options?: { manageFocus?: boolean }) {
    if (next === zenModeRef.current) return
    const manageFocus = options?.manageFocus ?? true
    const modalOpen = hasOpenDialog(document)
    if (next) {
      setDemoPopoverOpen(false)
      const active = document.activeElement
      const hasControlFocus =
        !modalOpen
        && active instanceof HTMLElement
        && active !== document.body
        && active !== document.documentElement
      if (manageFocus) {
        focusBeforeZenRef.current = hasControlFocus ? active : null
      }
      setZenMode(true)
      if (!modalOpen) announceStatus(formatZenModeAnnouncement(true))
      if (manageFocus && hasControlFocus) {
        // Move focus off hidden/inert controls onto the focusable corner reveal button.
        window.requestAnimationFrame(() => zenRevealTrigger.current?.focus({ preventScroll: true }))
      }
      return
    }
    const wasOnZenBar =
      document.activeElement instanceof HTMLElement
      && Boolean(document.activeElement.closest('.zen-reveal-bar'))
    setZenMode(false)
    setZenAutoCruise(false)
    if (!modalOpen) announceStatus(formatZenModeAnnouncement(false))
    if (manageFocus && !modalOpen) {
      const target = focusBeforeZenRef.current
      focusBeforeZenRef.current = null
      if (wasOnZenBar || (target && target.isConnected)) {
        window.requestAnimationFrame(() => {
          const restore = target && target.isConnected ? target : servicesTrigger.current
          restore?.focus({ preventScroll: true })
        })
      }
    }
  }

  async function capturePhoto(): Promise<SnapshotExportResult> {
    if (capturingSnapshotRef.current) {
      return { ok: false, reason: 'unavailable' }
    }
    capturingSnapshotRef.current = true
    setCapturingSnapshot(true)
    try {
      const result = await exportAquariumSnapshot(snapshotCaptureRef.current)
      if (!hasOpenDialog(document)) {
        announceStatus(formatSnapshotResultMessage(result))
      }
      return result
    } finally {
      capturingSnapshotRef.current = false
      setCapturingSnapshot(false)
    }
  }

  function toggleZenAutoCruise(next?: boolean) {
    if (!zenModeRef.current) return
    if (reducedBySystem) {
      setZenAutoCruise(false)
      announceStatus(formatZenAutoCruiseAnnouncement(false, 'reduced-motion'))
      return
    }
    const target = next ?? !zenAutoCruiseRef.current
    setZenAutoCruise(target)
    announceStatus(formatZenAutoCruiseAnnouncement(target))
  }

  function handleZenAutoCruiseYield(reason: 'user-input' | 'reduced-motion') {
    setZenAutoCruise(false)
    announceStatus(formatZenAutoCruiseAnnouncement(false, reason))
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const action = resolveZenShortcutAction(event, {
        zenMode: zenModeRef.current,
        popoverOpen: demoPopoverOpen,
      })
      if (!action) return
      if (action === 'enter-zen') {
        event.preventDefault()
        setZenDisplayMode(true)
      } else if (action === 'exit-zen') {
        event.preventDefault()
        setZenDisplayMode(false)
      } else if (action === 'toggle-auto-cruise') {
        event.preventDefault()
        toggleZenAutoCruise()
      } else if (action === 'capture-snapshot') {
        event.preventDefault()
        void capturePhoto()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [demoPopoverOpen, reducedBySystem])

  const habitatCopy = resolveHabitatUiCopy(habitatPreset)

  function handleFeedDropped() {
    feedDropCount.current += 1
    setFeedPulse(false)
    window.requestAnimationFrame(() => setFeedPulse(true))
    if (feedPulseTimer.current) clearTimeout(feedPulseTimer.current)
    feedPulseTimer.current = setTimeout(() => setFeedPulse(false), 680)
    // Vary announcement slightly on consecutive drops so screen readers re-announce cleanly.
    announceStatus(
      feedDropCount.current % 2 === 1
        ? habitatCopy.feedDropPrimary
        : habitatCopy.feedDropRepeat,
    )
    audioEngineRef.current?.playFeedCue()
  }

  function togglePredation(enabled: boolean) {
    setPredationEnabled(enabled)
    writePredationEnabled(enabled)
    if (!enabled) setEatenServices([])
  }

  function restockEatenFish() {
    setRestockSignal((value) => value + 1)
    setEatenServices([])
  }

  async function addDisplayGrouper() {
    await addService({ name: 'Flagtail grouper', url: '', fishId: FLAGTAIL_GROUPER_ID })
  }

  function changeThermometerPlacement(placement: ThermometerPlacement) {
    const normalized = normalizeThermometerPlacement(placement)
    setThermometerPlacement(normalized)
    writeThermometerPlacement(normalized)
  }

  function changeThermometerSensorId(sensorId: string) {
    const normalized = normalizeThermometerSensorId(sensorId)
    setThermometerSensorId(normalized)
    writeThermometerSensorId(normalized)
  }

  return (
    <main className="page-shell">
      <div className={`aquarium-stage${zenMode ? ' is-zen-mode' : ''}`}>
        <AquariumScene
          services={tankServices}
          paused={motionStopped}
          networkPump={canAccessPrivate ? pump : undefined}
          diskReservoir={canAccessPrivate ? reservoir : undefined}
          configurationReady={authLoaded && (demoMode || isLoaded)}
          focusFallbackRef={zenMode ? zenRevealTrigger : servicesTrigger}
          fpsCounterEnabled={fpsCounterEnabled}
          showUnlinkedLabels={showUnlinkedLabels}
          thermometerPlacement={canAccessPrivate ? thermometerPlacement : 'hidden'}
          thermometerSensorId={thermometerSensorId}
          thermometerReading={canAccessPrivate ? thermometerReading : undefined}
          thermometerSensors={canAccessPrivate ? thermometerSensors : undefined}
          onOpenEquipmentSettings={canAccessPrivate ? openEquipmentSettings : undefined}
          predationEnabled={mode === 'normal' && predationEnabled}
          eatenServices={eatenServices}
          onEatenServicesChange={setEatenServices}
          restockSignal={restockSignal}
          onRestockEatenFish={restockEatenFish}
          feedSignal={feedSignal}
          foodMode={foodMode}
          onFoodChooserAvailable={setFoodChooserAvailable}
          onFeedDropped={handleFeedDropped}
          habitatPreset={habitatPreset}
          reefQuality={resolvedQuality.quality}
          qualityReady={qualityHydrated}
          lightingMode={lightingMode}
          weatherMode={weatherMode}
          weatherModeEnabled={weatherMode !== 'off'}
          territoryZoningEnabled={territoryZoningEnabled}
          pointerReactionsEnabled={pointerReactionsEnabled}
          followRequest={followRequest}
          highlightedServiceId={servicesOpen ? highlightedServiceId : undefined}
          focusFishRequest={focusFishRequest}
          zenMode={zenMode}
          zenAutoCruise={zenAutoCruise}
          onZenAutoCruiseYield={handleZenAutoCruiseYield}
          snapshotCaptureRef={snapshotCaptureRef}
          onRendererChange={setRenderer}
          onSceneStatusChange={setSceneStatus}
          onFishActivated={handleFishActivated}
        />
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{statusAnnouncement}</div>
        <div className="aquarium-controls" role="group" aria-label="Aquarium controls" inert={zenMode || undefined}>
          <button ref={servicesTrigger} className="scene-control services-control" type="button" onClick={openServices} aria-haspopup="dialog" aria-expanded={servicesOpen} title={demoMode ? 'Open demo shortcuts (/ or ⌘K)' : 'Open service shortcuts (/ or ⌘K)'}><ServicesIcon /><span>Services</span></button>
          {demoMode && (
            <button
              ref={demoTrigger}
              className={`scene-control demo-fish-control${demoPopoverOpen ? ' is-open' : ''}`}
              type="button"
              onClick={() => setDemoPopoverOpen((open) => !open)}
              aria-haspopup="dialog"
              aria-expanded={demoPopoverOpen}
              aria-controls="demo-stocking-popover"
              aria-label={demoTitle ? `Demo fish: ${demoTitle}` : demoStocking.maxFish ? 'Demo fish: Max (all fish and invertebrates)' : `Demo fish: ${demoStocking.fishCount}`}
              title={demoTitle ? demoTitle : demoStocking.maxFish ? 'Demo stocking: all fish & inverts' : `Demo stocking: ${demoStocking.fishCount} fish`}
            >
              <FishIcon />
              <span>{mode === 'nemo' ? tankServices.length : demoStocking.maxFish ? 'Max' : demoStocking.fishCount}</span>
            </button>
          )}
          <FeedingControl
            mode={foodChooserAvailable ? foodMode : 'mix'}
            habitatPreset={habitatPreset}
            canChoose={foodChooserAvailable}
            isFeeding={feedPulse}
            paused={paused}
            reducedMotion={reducedBySystem}
            onFeed={triggerFeed}
            onModeChange={setFoodMode}
          />
          <button
            className={`scene-control icon-control sound-control${soundOn ? (motionStopped ? ' is-suspended' : ' is-active') : ''}${audioArmed && !soundOn ? ' is-armed' : ''}`}
            type="button"
            data-audio-control="toolbar-toggle"
            onClick={() => toggleAudio(!soundOn)}
            aria-pressed={soundOn}
            disabled={!audioSupported}
            aria-label={
              !audioSupported
                ? habitatCopy.soundUnavailableLabel
                : audioArmed && !soundOn
                  ? habitatCopy.soundResumeLabel
                  : habitatCopy.soundLabel
            }
            title={
              !audioSupported
                ? 'Ambient sound unavailable in this browser'
                : soundOn && motionStopped
                  ? habitatCopy.soundPausedTitle
                  : soundOn
                    ? habitatCopy.soundMuteTitle
                    : audioArmed
                      ? habitatCopy.soundResumeLabel
                      : habitatCopy.soundEnableTitle
            }
          >
            <SoundIcon enabled={soundOn && !motionStopped} />
          </button>
          <button className="scene-control icon-control" type="button" onClick={togglePaused} aria-pressed={motionStopped} disabled={reducedBySystem} aria-label={reducedBySystem ? 'Reduced motion enabled by system' : paused ? 'Resume fish movement' : 'Pause fish movement'} title={reducedBySystem ? 'Reduced motion' : paused ? 'Resume motion' : 'Pause motion'}><PauseIcon paused={paused && !reducedBySystem} /></button>
          <button className="scene-control icon-control" type="button" onClick={openManager} aria-label={demoMode ? 'Demo aquarium settings' : 'Service settings'} aria-haspopup="dialog" title={demoMode ? 'Demo settings' : 'Manage services'}><SettingsIcon /></button>
        </div>
        {zenMode && (
          <div className="zen-reveal-bar" role="group" aria-label="Zen display controls">
            <button
              className={`zen-reveal-button zen-cruise-button${zenAutoCruise && !motionStopped ? ' is-active' : ''}`}
              type="button"
              onClick={() => toggleZenAutoCruise()}
              aria-pressed={zenAutoCruise}
              disabled={sceneStatus !== 'ready' || reducedBySystem}
              aria-keyshortcuts="C"
              title={
                reducedBySystem
                  ? 'Auto-Cruise disabled under reduced motion'
                  : zenAutoCruise
                    ? 'Stop ambient camera tour (C)'
                    : 'Start ambient camera tour (C)'
              }
            >
              <CompassIcon />
              <span>Cruise</span>
            </button>
            <button
              className="zen-reveal-button zen-capture-button"
              type="button"
              onClick={() => { void capturePhoto() }}
              disabled={sceneStatus !== 'ready' || capturingSnapshot}
              aria-label={capturingSnapshot ? 'Capturing aquarium photo' : 'Capture photo'}
              aria-keyshortcuts="P"
              title="Capture photo (P)"
            >
              <CameraIcon />
            </button>
            <button
              ref={zenRevealTrigger}
              className="zen-reveal-button"
              type="button"
              onClick={() => setZenDisplayMode(false)}
              aria-keyshortcuts="H Escape"
              title="Show controls (H or Esc)"
            >
              <EyeIcon />
              <span>Show controls</span>
            </button>
          </div>
        )}
        {demoMode && demoPopoverOpen && (
          <section
            id="demo-stocking-popover"
            ref={demoPopover}
            className="demo-stocking-popover"
            role="dialog"
            aria-labelledby="demo-popover-title"
          >
            <header className="demo-popover-header">
              <div>
                <p className="demo-popover-kicker">{habitatCopy.demoPopoverKicker}</p>
                <h2 id="demo-popover-title">Stock the tank</h2>
              </div>
              <button
                type="button"
                ref={demoClose}
                className="icon-button close-button demo-popover-close"
                onClick={() => {
                  setDemoPopoverOpen(false)
                  window.requestAnimationFrame(() => demoTrigger.current?.focus())
                }}
                aria-label="Close demo fish controls"
              >
                <CloseIcon />
              </button>
            </header>
            {canStockReef && <ReefStockingControl mode={mode} onChange={changeReefStocking} />}
            <DemoStockingControls
              mode={mode}
              fishCount={demoStocking.fishCount}
              maxFish={demoStocking.maxFish}
              onChangeFishCount={changeDemoFishCount}
              onToggleMaxFish={toggleDemoMaxFish}
              compact
            />
            {authStatus.authEnabled && !authStatus.authenticated && (
              <div className="demo-popover-footer">
                <span>Want your private links?</span>
                <a className="demo-popover-signin" href={authStatus.loginUrl || '/login'}>Sign in</a>
              </div>
            )}
          </section>
        )}
      </div>
      {servicesOpen && (
        <ServicesDialog
          services={shortcuts}
          eatenServices={eatenServices}
          habitatPreset={habitatPreset}
          onRestockEatenFish={restockEatenFish}
          onFollowService={followFromServices}
          onHighlightService={setHighlightedServiceId}
          onFocusService={focusServiceFromDialog}
          onClose={() => closeServices()}
          onManage={manageFromServices}
          demoMode={demoMode}
        />
      )}
      {managerOpen && <ServiceManager
        key={canAccessPrivate ? 'private' : 'demo'}
        equipmentSettingsId={canAccessPrivate ? equipmentSettingsId : undefined}
        equipmentSettings={canAccessPrivate ? <><DiskReservoirSettings reservoir={reservoir} /><NetworkPumpSettings pump={pump} /></> : undefined}
        services={activeServices}
        onClose={closeManager}
        onAdd={addService}
        onUpdate={updateService}
        onDelete={deleteService}
        onImport={importServices}
        onExport={downloadServices}
        loadError={demoMode ? undefined : loadError}
        onRetryLoad={retryLoad}
        onReset={resetServices}
        fpsCounterEnabled={fpsCounterEnabled}
        onToggleFpsCounter={toggleFpsCounter}
        showUnlinkedLabels={showUnlinkedLabels}
        onToggleShowUnlinkedLabels={toggleShowUnlinkedLabels}
        pointerReactionsEnabled={pointerReactionsEnabled}
        onTogglePointerReactions={togglePointerReactions}
        territoryZoningEnabled={territoryZoningEnabled}
        onToggleTerritoryZoning={toggleTerritoryZoning}
        predationEnabled={predationEnabled}
        onTogglePredation={togglePredation}
        eatenServices={eatenServices}
        onRestockEatenFish={restockEatenFish}
        onAddDisplayGrouper={addDisplayGrouper}
        thermometerPlacement={thermometerPlacement}
        onChangeThermometerPlacement={changeThermometerPlacement}
        thermometerSensorId={thermometerSensorId}
        onChangeThermometerSensorId={changeThermometerSensorId}
        thermometerSensors={thermometerSensors}
        thermometerReading={thermometerReading}
        authStatus={authStatus}
        reefStocking={mode}
        onChangeReefStocking={canStockReef ? changeReefStocking : undefined}
        demoFishCount={demoStocking.fishCount}
        demoMaxFish={demoStocking.maxFish}
        onChangeDemoFishCount={changeDemoFishCount}
        onToggleDemoMaxFish={toggleDemoMaxFish}
        habitatPreset={habitatPreset}
        onChangeHabitatPreset={changeHabitatPreset}
        qualityPreference={qualityPreference}
        serverDefaultQuality={resolvedQuality.serverDefault}
        qualityQueryOverride={resolvedQuality.queryOverride}
        onChangeQualityPreference={changeQualityPreference}
        lightingMode={lightingMode}
        onChangeLightingMode={changeLightingMode}
        weatherMode={weatherMode}
        onChangeWeatherMode={changeWeatherMode}
        weatherModeEnabled={weatherMode !== 'off'}
        onToggleWeatherMode={toggleWeatherMode}
        zenMode={zenMode}
        onToggleZenMode={(enabled) => setZenDisplayMode(enabled, { manageFocus: false })}
        onCaptureSnapshot={capturePhoto}
        canCaptureSnapshot={sceneStatus === 'ready'}
        audioEnabled={audioEnabled}
        audioArmed={audioArmed}
        audioVolume={audioVolume}
        audioSupported={audioSupported}
        audioSuspendedReason={reducedBySystem ? 'reduced-motion' : paused ? 'paused' : undefined}
        onToggleAudio={toggleAudio}
        onChangeAudioVolume={changeAudioVolume}
      />}
    </main>
  )
}
