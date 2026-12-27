import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react'
import { hasServiceUrl, type ServiceConfig } from '../lib/services'
import { getFishById } from '../lib/fish'
import { isPredatorSpecies, type EatenServiceRecord } from '../lib/predation-settings'
import { FishFigure } from './FishFigure'
import type { ReefWebGPU } from '../rendering/scene/webgpu'
import type { AquariumController, SceneStatus } from '../rendering/scene/aquarium'
import { formatFrameRate, type FrameRateSample } from '../rendering/scene/frame-rate'
import { clientPointToStage, isElementInRotatedStage } from '../lib/viewport-orientation'
import { NetworkPump, type NetworkPumpState } from './NetworkPump'
import { networkPumpDisplay } from '../lib/network-pump'
import { AquariumThermometer } from './AquariumThermometer'
import { DEFAULT_LIGHTING_MODE, type LightingMode } from '../lib/lighting-settings'
import {
  DEFAULT_CPU_TEMPERATURE_SENSOR_ID,
  DEFAULT_THERMOMETER_PLACEMENT,
  type CpuTemperatureReading,
  type ThermometerPlacement,
} from '../lib/thermometer-settings'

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
  networkPump?: NetworkPumpState
  predationEnabled?: boolean
  eatenServices?: readonly EatenServiceRecord[]
  onEatenServicesChange?: (records: readonly EatenServiceRecord[]) => void
  restockSignal?: number
  onRestockEatenFish?: () => void
  feedSignal?: number
  onFeedDropped?: () => void
  lightingMode?: LightingMode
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
  networkPump,
  predationEnabled = false,
  eatenServices = [],
  onEatenServicesChange,
  restockSignal = 0,
  onRestockEatenFish,
  feedSignal = 0,
  onFeedDropped,
  lightingMode = DEFAULT_LIGHTING_MODE,
}: AquariumSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null), overlayRef = useRef<HTMLDivElement>(null)
  const fpsBadgeRef = useRef<HTMLDivElement>(null)
  const controller = useRef<AquariumController | undefined>(undefined)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const current = useRef({ services, paused, configurationReady, focusFallbackRef, status, lightingMode }); current.current = { services, paused, configurationReady, focusFallbackRef, status, lightingMode }
  const [useFallback, setUseFallback] = useState(false)
  const [renderer, setRenderer] = useState<'webgpu' | 'webgl'>()
  const [zoomed, setZoomed] = useState(false)
  const [focusedServiceId, setFocusedServiceId] = useState<string | undefined>(undefined)
  const [toastRecord, setToastRecord] = useState<EatenServiceRecord | undefined>(undefined)
  const [dialogOpen, setDialogOpen] = useState(false)
  const seenEatenIdsRef = useRef<Set<string>>(new Set())
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastRestockSignalRef = useRef(restockSignal)
  const lastFeedSignalRef = useRef(feedSignal)
  const lastPointerRef = useRef<{ clientX: number; clientY: number } | undefined>(undefined)
  const onEatenChangeRef = useRef(onEatenServicesChange)
  onEatenChangeRef.current = onEatenServicesChange
  const onFeedDroppedRef = useRef(onFeedDropped)
  onFeedDroppedRef.current = onFeedDropped
  const eatenById = new Map(eatenServices.map(record => [record.serviceId, record]))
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
    setFocusedServiceId(undefined)
  }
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
        resetPanoramaView()
        return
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
        if (controller.current?.feedFish?.(lastPointerRef.current)) {
          onFeedDroppedRef.current?.()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  useEffect(() => {
    let cancelled = false
    // A canvas can only have one context type. Remount once if WebGPU
    // initialization fails or the device is lost, preserving the live props.
    function fallback() {
      if (cancelled) return
      setStatus('loading')
      setFocusedServiceId(undefined)
      setZoomed(false)
      setRenderer(undefined)
      setUseFallback(true)
    }
    void import('../rendering/scene/aquarium').then(async ({ createAquarium }) => {
      if (cancelled || !canvasRef.current || !overlayRef.current) return
      const canvas = canvasRef.current
      const params = new URLSearchParams(window.location.search)
      const study = import.meta.env.DEV && (params.has('lookdev') || params.has('reef'))
      const preferGPU = !study && !useFallback && params.get('renderer') !== 'webgl' && navigator.gpu
      let gpu: ReefWebGPU | undefined
      if (preferGPU) {
        try {
          const { createReefWebGPU } = await import('../rendering/scene/webgpu')
          if (cancelled) return
          gpu = await createReefWebGPU(canvas, fallback)
          if (cancelled) { gpu.dispose(); return }
        } catch (error) {
          console.warn('WebGPU unavailable, using WebGL', error)
          fallback()
          return
        }
      }
      canvas.dataset.renderer = gpu ? 'webgpu' : 'webgl'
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
        }, () => current.current.focusFallbackRef?.current ?? null, undefined, onFrameRate, current.current.configurationReady, gpu)
        controller.current.setPredation?.(predationEnabled, records => onEatenChangeRef.current?.(records))
        controller.current.setLightingMode?.(current.current.lightingMode)
      } catch (error) {
        if (!gpu) throw error
        gpu.dispose()
        console.warn('WebGPU scene initialization failed, using WebGL', error)
        fallback()
      }
    }).catch(error => { console.error('Aquarium renderer unavailable', error); if (!cancelled) setStatus('failed') })
    return () => { cancelled = true; controller.current?.dispose(); controller.current = undefined; acknowledgments.current.forEach(clearTimeout); acknowledgments.current.clear() }
  }, [useFallback])
  useEffect(() => {
    if (renderer === 'webgpu' && status === 'ready') controller.current?.setNetworkPump?.(networkPump && networkPumpDisplay(networkPump, paused))
  }, [renderer, status, networkPump, paused])
  useEffect(() => {
    controller.current?.update(services, paused, configurationReady)
    if (focusedServiceId && !services.some(service => service.id === focusedServiceId)) {
      setFocusedServiceId(undefined)
    }
  }, [services, paused, focusedServiceId, configurationReady])
  useEffect(() => {
    if (status !== 'ready') return
    controller.current?.setPredation?.(predationEnabled, records => onEatenChangeRef.current?.(records))
  }, [predationEnabled, status])
  useEffect(() => {
    controller.current?.setLightingMode?.(lightingMode)
  }, [lightingMode, status])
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
    if (controller.current?.feedFish?.()) {
      onFeedDroppedRef.current?.()
    }
  }, [feedSignal, paused, status])
  useEffect(() => {
    const currentIds = new Set(eatenServices.map(record => record.serviceId))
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
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current) }, [])
  useEffect(() => {
    const syncDialog = () => setDialogOpen(Boolean(document.querySelector('dialog[open]')))
    syncDialog()
    const observer = new MutationObserver(syncDialog)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })
    return () => observer.disconnect()
  }, [])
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
    const selected = nativeTarget(event, service)
    if (!selected) return
    // Preserve the native anchor's immediate new-tab navigation. Animation is
    // only a synchronous per-fish signal and never waits before launching.
    const anchor = Array.from(overlayRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-service-id]') ?? []).find(candidate => candidate.dataset.serviceId === selected.id) ?? event.currentTarget
    if (selected.id !== service.id) anchor.focus({ preventScroll: true })
    controller.current?.activate(selected.id)
    if (status === 'ready') {
      const focused = controller.current?.focusServiceFish?.(selected.id)
      setFocusedServiceId(selected.id)
      if (focused !== undefined) setZoomed(focused)
      else setZoomed(true)
    }
    anchor.classList.add('is-acknowledged')
    const timer = setTimeout(() => { anchor.classList.remove('is-acknowledged'); acknowledgments.current.delete(timer) }, 1000)
    acknowledgments.current.add(timer)
  }
  function onSceneClick(event: MouseEvent<HTMLElement>) {
    if (status !== 'ready' || event.defaultPrevented) return
    if (event.target instanceof Element && event.target.closest('a, button, dialog, .fish-inspect-card, .aquarium-zoom-controls, .aquarium-controls, .demo-stocking-popover, .aquarium-toast-region')) return
    if (focusedServiceId) {
      resetPanoramaView()
      return
    }
    if (zoomed) {
      // Allow tapping the WebGPU Tridacna clam while zoomed in without kicking back to overview;
      // clicking anywhere else while zoomed still resets to panorama.
      if (!paused && controller.current?.tapClamAt?.(event.clientX, event.clientY)) {
        return
      }
      resetPanoramaView()
      return
    }
    // AQ-154: tapping the shimmering upper water-surface zone drops a pinch right at the tap.
    if (!paused) {
      const rect = event.currentTarget.getBoundingClientRect()
      const point = clientPointToStage(rect, event.clientX, event.clientY, isElementInRotatedStage(event.currentTarget))
      if (point.stageHeight > 0 && point.localY >= 0 && point.localY <= point.stageHeight * 0.2) {
        if (controller.current?.feedFish?.({ clientX: event.clientX, clientY: event.clientY })) {
          onFeedDroppedRef.current?.()
          return
        }
      }
      // AQ-173: lowest-priority direct tap on the WebGPU Tridacna clam triggers protective flinch.
      controller.current?.tapClamAt?.(event.clientX, event.clientY)
    }
  }
  function onScenePointerMove(event: MouseEvent<HTMLElement>) {
    lastPointerRef.current = { clientX: event.clientX, clientY: event.clientY }
  }
  function onScenePointerLeave() {
    lastPointerRef.current = undefined
  }
  const focusedService = focusedServiceId ? services.find(candidate => candidate.id === focusedServiceId) : undefined
  const focusedSpecies = focusedService ? getFishById(focusedService.fishId) : undefined
  const focusedEatenRecord = focusedService ? eatenById.get(focusedService.id) : undefined
  const stomachContents = focusedService && isPredatorSpecies(focusedService.fishId)
    ? eatenServices.filter(record => record.predatorServiceId === focusedService.id)
    : []
  return (
    <section className={`aquarium-scene aquarium-three ${status === 'ready' ? 'is-rendered' : 'is-fallback'}${paused ? ' is-paused' : ''}${mounted && showUnlinkedLabels ? ' show-unlinked-labels' : ''}`} aria-label="Aquarium with clickable service fish" onClick={onSceneClick} onPointerMove={onScenePointerMove} onPointerLeave={onScenePointerLeave}>
      <canvas key={useFallback ? 'fallback' : 'primary'} ref={canvasRef} className="aquarium-canvas" aria-hidden="true" />
      <div ref={overlayRef} className="aquarium-link-layer">
        {services.map(service => {
          const species = getFishById(service.fishId)
          if (!species) return null
          const linked = hasServiceUrl(service)
          return <a key={service.id} data-service-id={service.id}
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
      {networkPump && <NetworkPump pump={networkPump} paused={paused} inScene={renderer !== 'webgl'} />}
      {mounted && thermometerPlacement !== 'hidden' && (
        <AquariumThermometer
          placement={thermometerPlacement}
          sensorId={thermometerSensorId}
          reading={thermometerReading}
        />
      )}
      {status === 'ready' && focusedService && focusedSpecies && (
        <aside className="fish-inspect-card" aria-label={`Inspecting ${focusedService.name}`}>
          <div className="fish-inspect-details">
            <span className="fish-inspect-title"><i className={`fish-status-dot${hasServiceUrl(focusedService) && !focusedEatenRecord ? '' : ' is-unlinked'}`} aria-hidden="true" /><span>{focusedService.name}</span>{focusedEatenRecord ? <small className="eaten-badge">410 · eaten</small> : !hasServiceUrl(focusedService) && <small className="no-link-badge">no link</small>}</span>
            <span className="fish-inspect-species">{focusedSpecies.commonName}</span>
            {stomachContents.length > 0 && (
              <span className="fish-inspect-stomach">Stomach contents: {stomachContents.map(record => record.serviceName).join(', ')}</span>
            )}
          </div>
          <div className="fish-inspect-actions">
            {focusedEatenRecord ? (
              <span className="fish-inspect-unlinked">410 Gone · Eaten by {focusedEatenRecord.predatorName}</span>
            ) : hasServiceUrl(focusedService) ? (
              <a className="fish-inspect-launch" href={focusedService.url} target="_blank" rel="noreferrer">Open {focusedService.name}</a>
            ) : (
              <span className="fish-inspect-unlinked">No link associated</span>
            )}
            {stomachContents.length > 0 && onRestockEatenFish && (
              <button className="fish-inspect-reset" type="button" onClick={onRestockEatenFish}>Restock</button>
            )}
            <button className="fish-inspect-reset" type="button" onClick={resetPanoramaView}>Reset view</button>
          </div>
        </aside>
      )}
      {mounted && toastRecord && !dialogOpen && (
        <div className="aquarium-toast-region" role="region" aria-label="Aquarium events">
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
      {status === 'ready' && <div className="aquarium-zoom-controls" role="group" aria-label="Camera zoom">
        <button className="scene-control icon-control" type="button" onClick={() => { const isZoomed = controller.current?.zoomIn(); if (isZoomed !== undefined) setZoomed(isZoomed) }} aria-label="Zoom in" title="Zoom in"><span aria-hidden="true">+</span></button>
        <button className="scene-control icon-control" type="button" onClick={() => { const isZoomed = controller.current?.zoomOut(); if (isZoomed !== undefined) setZoomed(isZoomed) }} aria-label="Zoom out" title="Zoom out"><span aria-hidden="true">−</span></button>
        <button className="scene-control" type="button" onClick={resetPanoramaView} disabled={!zoomed && !focusedServiceId} aria-label="Reset view to full tank overview" title="Reset view (Esc)">Reset view</button>
      </div>}
      {status === 'failed' && <p className="aquarium-load-notice" role="status">Aquarium visuals unavailable. Your service links and Settings still work.</p>}
    </section>
  )
}
