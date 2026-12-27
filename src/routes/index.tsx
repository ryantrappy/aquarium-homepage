import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { DiskReservoir, DiskReservoirSettings, useDiskReservoir } from '../components/DiskReservoir'
import { NetworkPumpSettings, useNetworkPump } from '../components/NetworkPump'
import { AquariumScene, type FollowServiceRequest } from '../components/AquariumScene'
import { DemoStockingControls } from '../components/DemoStockingControls'
import { CameraIcon, CloseIcon, EyeIcon, FeedIcon, FishIcon, PauseIcon, ServicesIcon, SettingsIcon } from '../components/Icons'
import { ServicesDialog } from '../components/ServicesDialog'
import { ServiceManager } from '../components/ServiceManager'
import type { SceneStatus } from '../rendering/scene/aquarium'
import {
  exportAquariumSnapshot,
  formatSnapshotResultMessage,
  type SnapshotExportResult,
} from '../lib/aquarium-snapshot'
import {
  formatZenModeAnnouncement,
  hasOpenDialog,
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
  DEFAULT_LIGHTING_MODE,
  normalizeLightingMode,
  resolveInitialLightingMode,
  writeLightingMode,
  type LightingMode,
} from '../lib/lighting-settings'
import {
  DEFAULT_POINTER_REACTIONS_ENABLED,
  readPointerReactionsEnabled,
  writePointerReactionsEnabled,
} from '../lib/pointer-reaction-settings'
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
import { useAuth } from '../lib/useAuth'
import { useServices } from '../lib/useServices'

export const Route = createFileRoute('/')({ component: ReefHome })

export function ReefHome() {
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
  const [lightingMode, setLightingMode] = useState<LightingMode>(DEFAULT_LIGHTING_MODE)
  const [pointerReactionsEnabled, setPointerReactionsEnabled] = useState(DEFAULT_POINTER_REACTIONS_ENABLED)
  const [predationEnabled, setPredationEnabled] = useState(false)
  const [eatenServices, setEatenServices] = useState<readonly EatenServiceRecord[]>([])
  const [restockSignal, setRestockSignal] = useState(0)
  const [feedSignal, setFeedSignal] = useState(0)
  const [followRequest, setFollowRequest] = useState<FollowServiceRequest | undefined>(undefined)
  const [feedPulse, setFeedPulse] = useState(false)
  const [statusAnnouncement, setStatusAnnouncement] = useState('')
  const lastAnnouncementRef = useRef('')
  const feedPulseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const feedDropCount = useRef(0)
  const [zenMode, setZenMode] = useState(false)
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>('loading')
  const [capturingSnapshot, setCapturingSnapshot] = useState(false)
  const snapshotCaptureRef = useRef<(() => Promise<Blob | null>) | null>(null)
  const zenRevealTrigger = useRef<HTMLButtonElement | null>(null)
  const focusBeforeZenRef = useRef<HTMLElement | null>(null)
  const zenModeRef = useRef(zenMode)
  zenModeRef.current = zenMode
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
    setLightingMode(resolveInitialLightingMode(window.location.search))
    setPointerReactionsEnabled(readPointerReactionsEnabled())
    setPredationEnabled(readPredationEnabled())
    setThermometerPlacement(readThermometerPlacement())
    setThermometerSensorId(readThermometerSensorId())
    setDemoStocking(readDemoStockingPrefs())
    setThermometerPrefsLoaded(true)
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
    managerTrigger.current = event.currentTarget
    setDemoPopoverOpen(false)
    setManagerOpen(true)
  }

  function manageFromServices() {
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
      else managerTrigger.current?.focus()
    })
  }

  const reservoir = useDiskReservoir({ enabled: canAccessPrivate })
  const pump = useNetworkPump({ enabled: canAccessPrivate })
  const motionStopped = paused || reducedBySystem

  function toggleFpsCounter(enabled: boolean) {
    setFpsCounterEnabled(enabled)
    writeFpsCounterEnabled(enabled)
  }

  function toggleShowUnlinkedLabels(enabled: boolean) {
    setShowUnlinkedLabels(enabled)
    writeShowUnlinkedLabels(enabled)
  }

  function changeLightingMode(mode: LightingMode) {
    const normalized = normalizeLightingMode(mode)
    setLightingMode(normalized)
    writeLightingMode(normalized)
  }

  function togglePointerReactions(enabled: boolean) {
    setPointerReactionsEnabled(enabled)
    writePointerReactionsEnabled(enabled)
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
      } else if (action === 'capture-snapshot') {
        event.preventDefault()
        void capturePhoto()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [demoPopoverOpen])

  function handleFeedDropped() {
    feedDropCount.current += 1
    setFeedPulse(false)
    window.requestAnimationFrame(() => setFeedPulse(true))
    if (feedPulseTimer.current) clearTimeout(feedPulseTimer.current)
    feedPulseTimer.current = setTimeout(() => setFeedPulse(false), 680)
    // Vary announcement slightly on consecutive drops so screen readers re-announce cleanly.
    announceStatus(
      feedDropCount.current % 2 === 1
        ? 'Dropped a pinch of reef food into the aquarium.'
        : 'Sprinkled another pinch of reef food into the aquarium.',
    )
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
          services={activeServices}
          paused={motionStopped}
          networkPump={canAccessPrivate ? pump : undefined}
          configurationReady={authLoaded && (demoMode || isLoaded)}
          focusFallbackRef={zenMode ? zenRevealTrigger : servicesTrigger}
          fpsCounterEnabled={fpsCounterEnabled}
          showUnlinkedLabels={showUnlinkedLabels}
          thermometerPlacement={canAccessPrivate ? thermometerPlacement : 'hidden'}
          thermometerSensorId={thermometerSensorId}
          thermometerReading={canAccessPrivate ? thermometerReading : undefined}
          predationEnabled={predationEnabled}
          eatenServices={eatenServices}
          onEatenServicesChange={setEatenServices}
          restockSignal={restockSignal}
          onRestockEatenFish={restockEatenFish}
          feedSignal={feedSignal}
          onFeedDropped={handleFeedDropped}
          lightingMode={lightingMode}
          pointerReactionsEnabled={pointerReactionsEnabled}
          followRequest={followRequest}
          highlightedServiceId={servicesOpen ? highlightedServiceId : undefined}
          focusFishRequest={focusFishRequest}
          zenMode={zenMode}
          snapshotCaptureRef={snapshotCaptureRef}
          onSceneStatusChange={setSceneStatus}
        />
        {canAccessPrivate && <DiskReservoir reservoir={reservoir} zenHidden={zenMode} />}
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
              aria-label={demoStocking.maxFish ? 'Demo fish: Max (all fish and invertebrates)' : `Demo fish: ${demoStocking.fishCount}`}
              title={demoStocking.maxFish ? 'Demo stocking: all fish & inverts' : `Demo stocking: ${demoStocking.fishCount} fish`}
            >
              <FishIcon />
              <span>{demoStocking.maxFish ? 'Max' : demoStocking.fishCount}</span>
            </button>
          )}
          <button className={`scene-control feed-control${feedPulse ? ' is-feeding' : ''}`} type="button" onClick={triggerFeed} aria-disabled={motionStopped || undefined} aria-label={reducedBySystem ? 'Feed fish (unavailable while reduced motion is enabled)' : paused ? 'Feed fish (resume motion to feed)' : 'Feed fish'} title={reducedBySystem ? 'Reduced motion enabled' : paused ? 'Resume motion to feed fish' : 'Feed fish (F)'}><FeedIcon /><span>Feed</span></button>
          <button className="scene-control icon-control" type="button" onClick={() => setPaused(!paused)} aria-pressed={motionStopped} disabled={reducedBySystem} aria-label={reducedBySystem ? 'Reduced motion enabled by system' : paused ? 'Resume fish movement' : 'Pause fish movement'} title={reducedBySystem ? 'Reduced motion' : paused ? 'Resume motion' : 'Pause motion'}><PauseIcon paused={paused && !reducedBySystem} /></button>
          <button className="scene-control icon-control" type="button" onClick={openManager} aria-label={demoMode ? 'Demo aquarium settings' : 'Service settings'} aria-haspopup="dialog" title={demoMode ? 'Demo settings' : 'Manage services'}><SettingsIcon /></button>
        </div>
        {zenMode && (
          <div className="zen-reveal-bar" role="group" aria-label="Zen display controls">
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
                <p className="demo-popover-kicker">Demo reef</p>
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
            <DemoStockingControls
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
          services={activeServices}
          eatenServices={eatenServices}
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
        demoFishCount={demoStocking.fishCount}
        demoMaxFish={demoStocking.maxFish}
        onChangeDemoFishCount={changeDemoFishCount}
        onToggleDemoMaxFish={toggleDemoMaxFish}
        lightingMode={lightingMode}
        onChangeLightingMode={changeLightingMode}
        zenMode={zenMode}
        onToggleZenMode={(enabled) => setZenDisplayMode(enabled, { manageFocus: false })}
        onCaptureSnapshot={capturePhoto}
        canCaptureSnapshot={sceneStatus === 'ready'}
      />}
    </main>
  )
}
