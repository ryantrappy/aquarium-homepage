import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { DiskReservoir, DiskReservoirSettings, useDiskReservoir } from '../components/DiskReservoir'
import { NetworkPump, NetworkPumpSettings, useNetworkPump } from '../components/NetworkPump'
import { AquariumScene } from '../components/AquariumScene'
import { FeedIcon, PauseIcon, ServicesIcon, SettingsIcon } from '../components/Icons'
import { ServicesDialog } from '../components/ServicesDialog'
import { ServiceManager } from '../components/ServiceManager'
import { exportServices } from '../lib/services'
import { readFpsCounterEnabled, writeFpsCounterEnabled } from '../lib/debug-settings'
import { readShowUnlinkedLabels, writeShowUnlinkedLabels } from '../lib/label-settings'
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

function ReefHome() {
  const { services, isLoaded, loadError, retryLoad, addService, updateService, deleteService, importServices, resetServices } = useServices()
  const { authStatus } = useAuth()
  const [managerOpen, setManagerOpen] = useState(false)
  const [servicesOpen, setServicesOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  // Debug FPS counter (AQ-83 AC #1): opt-in, default off, persisted locally.
  // SSR-safe: the stored value is read after mount, so the first client
  // render matches the server HTML (no badge, checkbox unchecked) and the
  // hydration mismatch (React error #418) from a render-time localStorage
  // read is gone. The badge itself is also mount-gated in AquariumScene.
  const [fpsCounterEnabled, setFpsCounterEnabled] = useState(false)
  const [showUnlinkedLabels, setShowUnlinkedLabels] = useState(false)
  const [predationEnabled, setPredationEnabled] = useState(false)
  const [eatenServices, setEatenServices] = useState<readonly EatenServiceRecord[]>([])
  const [restockSignal, setRestockSignal] = useState(0)
  const [feedSignal, setFeedSignal] = useState(0)
  const [feedPulse, setFeedPulse] = useState(false)
  const [feedAnnouncement, setFeedAnnouncement] = useState('')
  const feedPulseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const feedDropCount = useRef(0)
  const [thermometerPlacement, setThermometerPlacement] = useState<ThermometerPlacement>(DEFAULT_THERMOMETER_PLACEMENT)
  const [thermometerSensorId, setThermometerSensorId] = useState<string>(DEFAULT_CPU_TEMPERATURE_SENSOR_ID)
  const [thermometerPrefsLoaded, setThermometerPrefsLoaded] = useState(false)
  const [thermometerSensors, setThermometerSensors] = useState<CpuTemperatureSensor[]>([])
  const [thermometerReading, setThermometerReading] = useState<CpuTemperatureReading | undefined>(undefined)

  useEffect(() => {
    setFpsCounterEnabled(readFpsCounterEnabled())
    setShowUnlinkedLabels(readShowUnlinkedLabels())
    setPredationEnabled(readPredationEnabled())
    setThermometerPlacement(readThermometerPlacement())
    setThermometerSensorId(readThermometerSensorId())
    setThermometerPrefsLoaded(true)
  }, [])

  useEffect(() => {
    if (!thermometerPrefsLoaded) return
    if (thermometerPlacement === 'hidden' && !managerOpen) return

    return startCpuTemperaturePolling({
      sensorId: thermometerSensorId,
      onTelemetry: (telemetry) => {
        setThermometerSensors(telemetry.sensors)
        setThermometerReading(telemetry.reading)
      },
    })
  }, [managerOpen, thermometerPlacement, thermometerPrefsLoaded, thermometerSensorId])
  const [reducedBySystem, setReducedBySystem] = useState(false)
  const servicesTrigger = useRef<HTMLButtonElement | null>(null)
  const managerTrigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedBySystem(preference.matches)
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  function downloadServices() {
    const blob = new Blob([exportServices(services)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'reef-control-services.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function openServices(event: MouseEvent<HTMLButtonElement>) {
    servicesTrigger.current = event.currentTarget
    setServicesOpen(true)
  }

  function closeServices(restoreFocus = true) {
    setServicesOpen(false)
    if (restoreFocus) window.requestAnimationFrame(() => servicesTrigger.current?.focus())
  }

  function openManager(event: MouseEvent<HTMLButtonElement>) {
    managerTrigger.current = event.currentTarget
    setManagerOpen(true)
  }

  function manageFromServices() {
    managerTrigger.current = servicesTrigger.current
    closeServices(false)
    window.requestAnimationFrame(() => setManagerOpen(true))
  }

  function closeManager() {
    setManagerOpen(false)
    window.requestAnimationFrame(() => managerTrigger.current?.focus())
  }

  const reservoir = useDiskReservoir()
  const pump = useNetworkPump()
  const motionStopped = paused || reducedBySystem

  function toggleFpsCounter(enabled: boolean) {
    setFpsCounterEnabled(enabled)
    writeFpsCounterEnabled(enabled)
  }

  function toggleShowUnlinkedLabels(enabled: boolean) {
    setShowUnlinkedLabels(enabled)
    writeShowUnlinkedLabels(enabled)
  }

  useEffect(() => () => {
    if (feedPulseTimer.current) clearTimeout(feedPulseTimer.current)
  }, [])

  function triggerFeed() {
    if (motionStopped) return
    setFeedSignal((value) => value + 1)
  }

  function handleFeedDropped() {
    feedDropCount.current += 1
    setFeedPulse(false)
    window.requestAnimationFrame(() => setFeedPulse(true))
    if (feedPulseTimer.current) clearTimeout(feedPulseTimer.current)
    feedPulseTimer.current = setTimeout(() => setFeedPulse(false), 680)
    // Vary announcement slightly on consecutive drops so screen readers re-announce cleanly.
    setFeedAnnouncement(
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
      <AquariumScene
        services={services}
        paused={motionStopped}
        configurationReady={isLoaded}
        focusFallbackRef={servicesTrigger}
        fpsCounterEnabled={fpsCounterEnabled}
        showUnlinkedLabels={showUnlinkedLabels}
        thermometerPlacement={thermometerPlacement}
        thermometerSensorId={thermometerSensorId}
        thermometerReading={thermometerReading}
        predationEnabled={predationEnabled}
        eatenServices={eatenServices}
        onEatenServicesChange={setEatenServices}
        restockSignal={restockSignal}
        onRestockEatenFish={restockEatenFish}
        feedSignal={feedSignal}
        onFeedDropped={handleFeedDropped}
      />
      <DiskReservoir reservoir={reservoir} />
      <NetworkPump pump={pump} paused={motionStopped} />
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{feedAnnouncement}</div>
      <div className="aquarium-controls" role="group" aria-label="Aquarium controls">
        <button ref={servicesTrigger} className="scene-control services-control" type="button" onClick={openServices} aria-haspopup="dialog" aria-expanded={servicesOpen} title="Open service shortcuts"><ServicesIcon /><span>Services</span></button>
        <button className={`scene-control feed-control${feedPulse ? ' is-feeding' : ''}`} type="button" onClick={triggerFeed} aria-disabled={motionStopped || undefined} aria-label={reducedBySystem ? 'Feed fish (unavailable while reduced motion is enabled)' : paused ? 'Feed fish (resume motion to feed)' : 'Feed fish'} title={reducedBySystem ? 'Reduced motion enabled' : paused ? 'Resume motion to feed fish' : 'Feed fish (F)'}><FeedIcon /><span>Feed</span></button>
        <button className="scene-control icon-control" type="button" onClick={() => setPaused(!paused)} aria-pressed={motionStopped} disabled={reducedBySystem} aria-label={reducedBySystem ? 'Reduced motion enabled by system' : paused ? 'Resume fish movement' : 'Pause fish movement'} title={reducedBySystem ? 'Reduced motion' : paused ? 'Resume motion' : 'Pause motion'}><PauseIcon paused={paused && !reducedBySystem} /></button>
        <button className="scene-control icon-control" type="button" onClick={openManager} aria-label="Service settings" aria-haspopup="dialog" title="Manage services"><SettingsIcon /></button>
      </div>
      {servicesOpen && <ServicesDialog services={services} eatenServices={eatenServices} onRestockEatenFish={restockEatenFish} onClose={() => closeServices()} onManage={manageFromServices} />}
      {managerOpen && <ServiceManager
        equipmentSettings={<><DiskReservoirSettings reservoir={reservoir} /><NetworkPumpSettings pump={pump} /></>}
        services={services}
        onClose={closeManager}
        onAdd={addService}
        onUpdate={updateService}
        onDelete={deleteService}
        onImport={importServices}
        onExport={downloadServices}
        loadError={loadError}
        onRetryLoad={retryLoad}
        onReset={resetServices}
        fpsCounterEnabled={fpsCounterEnabled}
        onToggleFpsCounter={toggleFpsCounter}
        showUnlinkedLabels={showUnlinkedLabels}
        onToggleShowUnlinkedLabels={toggleShowUnlinkedLabels}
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
      />}
    </main>
  )
}
