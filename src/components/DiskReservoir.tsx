import { useCallback, useEffect, useMemo, useState } from 'react'
import { reportAccessDenied } from '../lib/auth'
import {
  DISK_RESERVOIR_ALL,
  DISK_RESERVOIR_HIDDEN,
  DISK_RESERVOIR_STORAGE_KEY,
  diskReservoirDisplay,
  diskTelemetry,
  type ReservoirTelemetry,
} from '../lib/disk-reservoir'

export function useDiskReservoir({ enabled }: { enabled: boolean }) {
  const [scope, setScope] = useState<string>()
  const [sources, setSources] = useState<ReservoirTelemetry['sources']>([])
  const [reading, setReading] = useState<ReservoirTelemetry['reading']>()
  useEffect(() => {
    if (!enabled) {
      setScope(undefined)
      setSources([])
      setReading(undefined)
      return
    }
    try { setScope(localStorage.getItem(DISK_RESERVOIR_STORAGE_KEY) || DISK_RESERVOIR_ALL) } catch { setScope(DISK_RESERVOIR_ALL) }
  }, [enabled])

  useEffect(() => {
    if (!enabled || !scope || scope === DISK_RESERVOIR_HIDDEN) return
    let active = true
    let request: AbortController | undefined
    function unavailable(message: string) {
      setReading(previous => previous && previous.scopeId === scope && previous.status !== 'unavailable'
        ? { ...previous, status: 'stale', message }
        : { scopeId: scope!, status: 'unavailable', message })
    }
    async function poll() {
      if (!active || document.hidden) return
      request?.abort()
      const controller = new AbortController()
      request = controller
      const timeout = window.setTimeout(() => controller.abort(), 10000)
      try {
        const response = await fetch('/api/telemetry/disk-capacity?scope=' + encodeURIComponent(scope!), {
          cache: 'no-store', signal: controller.signal,
        })
        if (!active || request !== controller) return
        if (reportAccessDenied(response)) {
          setSources([])
          setReading(undefined)
          setScope(undefined)
          return
        }
        if (!response.ok) throw new Error('Disk endpoint unavailable')
        const data = diskTelemetry.parse(await response.json())
        if (!active || request !== controller) return
        setSources(data.sources)
        if (data.reading.scopeId === scope) setReading(data.reading)
        else unavailable('The selected disk is unavailable.')
      } catch {
        if (active && request === controller) unavailable('Disk telemetry could not be refreshed.')
      } finally { window.clearTimeout(timeout) }
    }
    void poll()
    const timer = window.setInterval(poll, 30000)
    document.addEventListener('visibilitychange', poll)
    return () => {
      active = false
      request?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [enabled, scope])

  const select = useCallback((value: string) => {
    setReading(undefined)
    setScope(value)
    try { localStorage.setItem(DISK_RESERVOIR_STORAGE_KEY, value) } catch { /* Device storage is optional. */ }
  }, [])

  const effectiveScope = enabled ? (scope ?? DISK_RESERVOIR_ALL) : DISK_RESERVOIR_HIDDEN
  const scopedReading = enabled && reading?.scopeId === scope ? reading : undefined
  const activeSources = useMemo(() => (enabled ? sources : []), [enabled, sources])

  return useMemo(() => ({
    enabled,
    scope: effectiveScope,
    sources: activeSources,
    reading: scopedReading,
    select,
  }), [enabled, effectiveScope, activeSources, scopedReading, select])
}

export type DiskReservoirState = Omit<ReturnType<typeof useDiskReservoir>, 'enabled'> & {
  enabled?: boolean
}

export function DiskReservoirSettings({ reservoir }: { reservoir: DiskReservoirState }) {
  const { scope, sources, select, reading } = reservoir
  return <section className="thermometer-settings">
    <h3>Top-off reservoir</h3>
    <div className="thermometer-sensor-field">
      <label htmlFor="reservoir-scope">Disk capacity source</label>
      <select id="reservoir-scope" value={scope} onChange={event => select(event.target.value)}>
        <option value={DISK_RESERVOIR_ALL}>All configured disks</option>
        {scope !== DISK_RESERVOIR_ALL && scope !== DISK_RESERVOIR_HIDDEN && !sources.some(source => source.id === scope) &&
          <option value={scope}>{scope} (unavailable)</option>}
        {sources.map(source => <option key={source.id} value={source.id}>{source.label}</option>)}
        <option value={DISK_RESERVOIR_HIDDEN}>Hidden</option>
      </select>
    </div>
    {reading?.message && <p className="thermometer-status-summary">{reading.message}</p>}
  </section>
}

export function DiskReservoir({
  reservoir,
  inScene = false,
  zenHidden = false,
}: {
  reservoir: DiskReservoirState
  inScene?: boolean
  zenHidden?: boolean
}) {
  const display = diskReservoirDisplay(reservoir)
  if (!display) return null
  const { label, measured, status, statusBadge, percentText, bytesText } = display
  return <section
    className={inScene ? 'sr-only' : 'disk-reservoir'}
    aria-label="Disk capacity top-off reservoir"
    data-status={status}
    inert={zenHidden || undefined}
  >
    {!inScene && <div className="reservoir-chamber" aria-hidden="true">
      {measured && <i className="reservoir-water" style={{ height: measured.availablePercent + '%' }} />}
    </div>}
    <div className="reservoir-plate" title={measured && `Observed ${measured.observedAt}`}>
      <strong>{label}</strong>
      {measured && <span>{percentText} · {bytesText}</span>}
      {status !== 'fresh' && <span>{statusBadge}</span>}
    </div>
  </section>
}
