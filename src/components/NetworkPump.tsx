import { useEffect, useState, type CSSProperties } from 'react'
import {
  NETWORK_PUMP_AUTO,
  NETWORK_PUMP_HIDDEN,
  NETWORK_PUMP_STORAGE_KEY,
  computePumpFlowDynamics,
  formatTrafficRate,
  isWarmingUpReading,
  networkTelemetrySchema,
  type NetworkPumpReading,
  type NetworkPumpSource,
} from '../lib/network-pump'

type UseNetworkPumpOptions = {
  enabled?: boolean
  pollIntervalMs?: number
  warmupDelayMs?: number
}

export function useNetworkPump(options: UseNetworkPumpOptions = {}) {
  const enabled = options.enabled ?? true
  const pollIntervalMs = options.pollIntervalMs ?? 5000
  const warmupDelayMs = options.warmupDelayMs ?? 1000
  const [selection, setSelection] = useState<string>()
  const [sources, setSources] = useState<NetworkPumpSource[]>([])
  const [reading, setReading] = useState<NetworkPumpReading>()

  useEffect(() => {
    try {
      setSelection(localStorage.getItem(NETWORK_PUMP_STORAGE_KEY) || NETWORK_PUMP_AUTO)
    } catch {
      setSelection(NETWORK_PUMP_AUTO)
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      setSources([])
      setReading(undefined)
      return
    }
    if (!selection || selection === NETWORK_PUMP_HIDDEN) return
    let active = true
    let request: AbortController | undefined
    let timer: number | undefined

    function markDegraded(message: string) {
      setReading((previous) => {
        if (
          previous &&
          previous.status !== 'unavailable' &&
          (selection === NETWORK_PUMP_AUTO || previous.sourceId === selection)
        ) {
          return { ...previous, status: 'stale', message }
        }
        return {
          status: 'unavailable',
          sourceId: selection === NETWORK_PUMP_AUTO ? 'unconfigured' : selection!,
          unit: 'B/s',
          message,
        }
      })
    }

    async function poll() {
      if (!active || document.hidden || request) return
      window.clearTimeout(timer)
      let nextDelay = pollIntervalMs
      const controller = new AbortController()
      request = controller
      const timeout = window.setTimeout(() => controller.abort(), 10000)

      try {
        const endpoint =
          selection === NETWORK_PUMP_AUTO
            ? '/api/telemetry/network-traffic'
            : `/api/telemetry/network-traffic?sourceId=${encodeURIComponent(selection!)}`
        const response = await fetch(endpoint, {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Network traffic endpoint unavailable')
        const data = networkTelemetrySchema.parse(await response.json())
        if (!active || request !== controller) return

        setSources(data.sources)
        if (
          selection !== NETWORK_PUMP_AUTO &&
          data.reading.status !== 'unavailable' &&
          data.reading.sourceId !== selection
        ) {
          markDegraded('The selected network traffic source is unavailable.')
          return
        }

        setReading(data.reading)

        if (data.sources.length > 0 && isWarmingUpReading(data.reading)) {
          nextDelay = warmupDelayMs
        }
      } catch {
        if (active && request === controller) {
          markDegraded('Network traffic telemetry could not be refreshed.')
        }
      } finally {
        window.clearTimeout(timeout)
        // A slow refresh must reach its own timeout before the next poll starts.
        if (active && request === controller) {
          request = undefined
          timer = window.setTimeout(poll, nextDelay)
        }
      }
    }

    void poll()
    const onVisibilityChange = () => {
      if (!document.hidden) {
        void poll()
        return
      }
      window.clearTimeout(timer)
      request?.abort()
      request = undefined
      setReading(previous => previous?.status === 'fresh'
        ? { ...previous, status: 'stale', message: 'Waiting for an updated network traffic sample.' }
        : previous)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      active = false
      request?.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [enabled, pollIntervalMs, selection, warmupDelayMs])

  function select(value: string) {
    setReading(undefined)
    setSelection(value)
    try {
      localStorage.setItem(NETWORK_PUMP_STORAGE_KEY, value)
    } catch {
      /* Device storage is optional. */
    }
  }

  const effectiveSelection = selection ?? NETWORK_PUMP_AUTO
  const scopedReading =
    effectiveSelection === NETWORK_PUMP_HIDDEN
      ? undefined
      : effectiveSelection === NETWORK_PUMP_AUTO
        ? reading
        : reading &&
            (reading.sourceId === effectiveSelection ||
              reading.sourceId === 'unsupported' ||
              reading.sourceId === 'unconfigured')
          ? reading
          : undefined

  return {
    enabled,
    selection: effectiveSelection,
    sources,
    reading: scopedReading,
    select,
  }
}

export type NetworkPumpState = Omit<ReturnType<typeof useNetworkPump>, 'enabled'> & {
  enabled?: boolean
}

function formatPumpSettingsSummary(pump: NetworkPumpState): string {
  const { selection, sources, reading } = pump
  if (selection === NETWORK_PUMP_HIDDEN) {
    return 'Hidden on tank glass. Read-only; saved on this device.'
  }
  if (!reading) {
    return sources.length > 0
      ? 'Connecting to selected network interface. Read-only; saved on this device.'
      : 'No network traffic source is configured. Read-only; saved on this device.'
  }
  if (reading.status === 'fresh') {
    return `${reading.label}: IN ${formatTrafficRate(reading.ingressBytesPerSecond)} · OUT ${formatTrafficRate(reading.egressBytesPerSecond)}. Read-only; saved on this device.`
  }
  if (reading.status === 'stale') {
    return `Stale (${reading.label}): ${reading.message} Read-only; saved on this device.`
  }
  return `${reading.message} Read-only; saved on this device.`
}

export function NetworkPumpSettings({ pump }: { pump: NetworkPumpState }) {
  const { selection, sources, select } = pump
  const isMissingSelection =
    selection !== NETWORK_PUMP_AUTO &&
    selection !== NETWORK_PUMP_HIDDEN &&
    !sources.some((source) => source.id === selection)

  return (
    <section className="thermometer-settings" aria-labelledby="network-pump-settings-title">
      <h3 id="network-pump-settings-title">Circulation pump</h3>
      <div className="thermometer-sensor-field">
        <label htmlFor="network-pump-source">Network traffic source</label>
        <select
          id="network-pump-source"
          value={selection}
          onChange={(event) => select(event.target.value)}
        >
          <option value={NETWORK_PUMP_AUTO}>Auto (first configured interface)</option>
          {isMissingSelection && (
            <option value={selection}>{selection} (unavailable)</option>
          )}
          {sources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.label}
            </option>
          ))}
          <option value={NETWORK_PUMP_HIDDEN}>Hidden</option>
        </select>
      </div>
      <p className="thermometer-status-summary">{formatPumpSettingsSummary(pump)}</p>
    </section>
  )
}

export function NetworkPump({
  pump,
  paused,
}: {
  pump: NetworkPumpState
  paused: boolean
}) {
  const { enabled = true, selection, sources, reading } = pump
  if (!enabled || selection === NETWORK_PUMP_HIDDEN || (!sources.length && selection === NETWORK_PUMP_AUTO)) {
    return null
  }

  const measured = reading && reading.status !== 'unavailable' ? reading : undefined
  const warmingUp = isWarmingUpReading(reading)
  const status = reading?.status ?? 'unavailable'
  const dynamics = computePumpFlowDynamics(reading, paused)

  const label =
    measured?.label ??
    (reading?.status === 'unavailable' ? reading.label : undefined) ??
    (selection === NETWORK_PUMP_AUTO
      ? sources[0]?.label ?? 'Network pump'
      : sources.find((source) => source.id === selection)?.label ?? selection)

  const statusBadge =
    status === 'stale'
      ? 'Stale'
      : status === 'unavailable'
        ? warmingUp
          ? 'Sampling'
          : 'Unavailable'
        : paused
          ? 'Paused'
          : undefined

  const titleText =
    measured
      ? `${label} · Observed ${measured.observedAt}${status === 'stale' ? ` · ${reading?.status === 'stale' ? reading.message : ''}` : ''}`
      : reading?.status === 'unavailable'
        ? reading.message
        : 'Network traffic telemetry unavailable'

  const styleVars = {
    '--pump-impeller-duration': dynamics.impellerDurationSec > 0 ? `${dynamics.impellerDurationSec}s` : '0s',
    '--pump-ingress-duration': dynamics.ingressDurationSec > 0 ? `${dynamics.ingressDurationSec}s` : '0s',
    '--pump-egress-duration': dynamics.egressDurationSec > 0 ? `${dynamics.egressDurationSec}s` : '0s',
    '--pump-ingress-opacity': dynamics.ingressActive ? String(Number((0.4 + dynamics.ingressIntensity * 0.6).toFixed(2))) : '0.18',
    '--pump-egress-opacity': dynamics.egressActive ? String(Number((0.4 + dynamics.egressIntensity * 0.6).toFixed(2))) : '0.18',
  } as CSSProperties

  return (
    <aside
      className="network-pump"
      aria-label="Network traffic circulation pump"
      data-status={status}
      data-paused={paused ? 'true' : 'false'}
      data-active={dynamics.active ? 'true' : 'false'}
      data-ingress-active={dynamics.ingressActive ? 'true' : 'false'}
      data-egress-active={dynamics.egressActive ? 'true' : 'false'}
      style={styleVars}
    >
      <div className="network-pump-fixture" aria-hidden="true">
        <svg className="network-pump-svg" viewBox="0 0 176 74" fill="none">
          <defs>
            <linearGradient id="pump-body-grad" x1="82" y1="12" x2="156" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#35525a" />
              <stop offset="50%" stopColor="#1b3037" />
              <stop offset="100%" stopColor="#0f1d23" />
            </linearGradient>
            <linearGradient id="pump-glass-grad" x1="88" y1="16" x2="132" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#b8edf4" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#58a5b5" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#081a21" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="pump-magnet-grad" x1="158" y1="10" x2="174" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#263b42" />
              <stop offset="100%" stopColor="#0d181c" />
            </linearGradient>
          </defs>

          {/* Ingress (intake) water currents entering top/side slots in cool aqua-cyan */}
          <g className="network-pump-stream network-pump-stream--ingress">
            <g className="network-pump-ingress-particle network-pump-ingress-particle--1">
              <path d="M126 3 C126 9 124 12 122 16" stroke="#67e8f9" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="122" cy="16" r="1.4" fill="#a5f3fc" />
            </g>
            <g className="network-pump-ingress-particle network-pump-ingress-particle--2">
              <path d="M137 4 C136 9 135 12 133 16" stroke="#22d3ee" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="133" cy="16" r="1.3" fill="#cffafe" />
            </g>
            <g className="network-pump-ingress-particle network-pump-ingress-particle--3">
              <path d="M147 6 C145 10 144 13 142 17" stroke="#67e8f9" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="142" cy="17" r="1.2" fill="#a5f3fc" />
            </g>
          </g>

          {/* Egress (discharge) water plumes jetting left from nozzle in warm amber-coral */}
          <g className="network-pump-stream network-pump-stream--egress">
            <g className="network-pump-egress-particle network-pump-egress-particle--1">
              <path d="M76 37 C58 35 40 37 22 35" stroke="#fbbf24" strokeWidth="2.1" strokeLinecap="round" />
              <circle cx="18" cy="35" r="1.8" fill="#fde68a" />
            </g>
            <g className="network-pump-egress-particle network-pump-egress-particle--2">
              <path d="M74 29 C56 26 39 24 24 22" stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="20" cy="21.5" r="1.5" fill="#fef3c7" />
            </g>
            <g className="network-pump-egress-particle network-pump-egress-particle--3">
              <path d="M74 45 C56 48 39 50 24 52" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="20" cy="52.5" r="1.5" fill="#fde68a" />
            </g>
          </g>

          {/* Right glass magnetic suction mount */}
          <rect x="160" y="13" width="14" height="48" rx="4" fill="url(#pump-magnet-grad)" stroke="#63838d" strokeWidth="1.2" />
          <line x1="164" y1="18" x2="164" y2="56" stroke="#9cc6cf" strokeOpacity="0.28" strokeWidth="1" />
          {/* Swivel mounting stem */}
          <rect x="148" y="31" width="13" height="12" rx="3" fill="#17282e" stroke="#53727b" strokeWidth="1" />

          {/* Flared discharge nozzle pointing left into the reef tank */}
          <path
            d="M84 22 L73 26 L73 48 L84 52 Z"
            fill="#14262c"
            stroke="#6f949e"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <line x1="77" y1="26" x2="77" y2="48" stroke="#fbbf24" strokeOpacity="0.45" strokeWidth="1" />

          {/* Main cylindrical wavemaker housing */}
          <rect x="84" y="16" width="66" height="42" rx="11" fill="url(#pump-body-grad)" stroke="#7fa6b0" strokeWidth="1.3" />

          {/* Top cyan intake louver vents */}
          <line x1="120" y1="18" x2="120" y2="23" stroke="#67e8f9" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="127" y1="18" x2="127" y2="23" stroke="#67e8f9" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="134" y1="18" x2="134" y2="23" stroke="#67e8f9" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="141" y1="18" x2="141" y2="23" stroke="#67e8f9" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />

          {/* Acrylic impeller chamber window */}
          <circle cx="111" cy="37" r="15.5" fill="url(#pump-glass-grad)" stroke="#8ec2cc" strokeWidth="1.2" />

          {/* Rotating 6-blade pump impeller gear */}
          <g className="network-pump-impeller">
            <path d="M111 24 C115 26 116 30 113 35 L109 35 C107 30 108 26 111 24 Z" fill="#a8dde6" />
            <path d="M122.2 30.5 C122.2 34.8 119.3 37.5 114.2 37.5 L112.2 34 C115.6 31.1 119.3 29.5 122.2 30.5 Z" fill="#82c8d5" />
            <path d="M122.2 43.5 C118.5 45.8 114.7 44.8 112.2 40 L114.2 36.5 C118.5 37.5 121.6 40 122.2 43.5 Z" fill="#a8dde6" />
            <path d="M111 50 C107 48 106 44 109 39 L113 39 C115 44 114 48 111 50 Z" fill="#82c8d5" />
            <path d="M99.8 43.5 C99.8 39.2 102.7 36.5 107.8 36.5 L109.8 40 C106.4 42.9 102.7 44.5 99.8 43.5 Z" fill="#a8dde6" />
            <path d="M99.8 30.5 C103.5 28.2 107.3 29.2 109.8 34 L107.8 37.5 C103.5 36.5 100.4 34 99.8 30.5 Z" fill="#82c8d5" />
            <circle cx="111" cy="37" r="4.2" fill="#172c33" stroke="#d5f6fa" strokeWidth="1.3" />
            <circle cx="111" cy="37" r="1.4" fill="#67e8f9" />
          </g>

          {/* Subtle glass specular arc on impeller lens */}
          <path d="M100 30 A14 14 0 0 1 119 25" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.2" strokeLinecap="round" />

          {/* Housing side cooling ribs */}
          <line x1="135" y1="30" x2="145" y2="30" stroke="#7aa0aa" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="135" y1="37" x2="145" y2="37" stroke="#7aa0aa" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="135" y1="44" x2="145" y2="44" stroke="#7aa0aa" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </div>

      <div className="network-pump-plate" title={titleText}>
        <div className="network-pump-header">
          <strong className="network-pump-label">{label}</strong>
          {statusBadge && <span className="network-pump-badge">{statusBadge}</span>}
        </div>
        {measured ? (
          <dl className="network-pump-rates">
            <div className="network-pump-rate network-pump-rate--ingress">
              <dt><span className="network-pump-dir" aria-hidden="true">↓</span> IN</dt>
              <dd>{formatTrafficRate(measured.ingressBytesPerSecond)}</dd>
            </div>
            <div className="network-pump-rate network-pump-rate--egress">
              <dt><span className="network-pump-dir" aria-hidden="true">↑</span> OUT</dt>
              <dd>{formatTrafficRate(measured.egressBytesPerSecond)}</dd>
            </div>
          </dl>
        ) : (
          <p className="network-pump-unavailable">
            {warmingUp ? 'Waiting for second sample…' : 'No live traffic sample'}
          </p>
        )}
      </div>
    </aside>
  )
}
