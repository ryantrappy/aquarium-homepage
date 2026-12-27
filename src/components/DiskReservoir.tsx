import { useEffect, useState } from 'react'
import { reportAccessDenied } from '../lib/auth'
import { diskTelemetry, formatDiskBytes, type ReservoirTelemetry } from '../lib/disk-reservoir'

const storageKey = 'aquarium.disk-reservoir-scope'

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
    try { setScope(localStorage.getItem(storageKey) || 'all') } catch { setScope('all') }
  }, [enabled])

  useEffect(() => {
    if (!enabled || !scope || scope === ':hidden') return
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

  function select(value: string) {
    setReading(undefined)
    setScope(value)
    try { localStorage.setItem(storageKey, value) } catch { /* Device storage is optional. */ }
  }
  if (!enabled) return { scope: ':hidden', sources: [], reading: undefined, select }
  return { scope: scope ?? 'all', sources, reading: reading?.scopeId === scope ? reading : undefined, select }
}

type ReservoirState = ReturnType<typeof useDiskReservoir>

export function DiskReservoirSettings({ reservoir }: { reservoir: ReservoirState }) {
  const { scope, sources, select, reading } = reservoir
  return <section className="thermometer-settings">
    <h3>Top-off reservoir</h3>
    <div className="thermometer-sensor-field">
      <label htmlFor="reservoir-scope">Disk capacity source</label>
      <select id="reservoir-scope" value={scope} onChange={event => select(event.target.value)}>
        <option value="all">All configured disks</option>
        {scope !== 'all' && scope !== ':hidden' && !sources.some(source => source.id === scope) &&
          <option value={scope}>{scope} (unavailable)</option>}
        {sources.map(source => <option key={source.id} value={source.id}>{source.label}</option>)}
        <option value=":hidden">Hidden</option>
      </select>
    </div>
    {reading?.message && <p className="thermometer-status-summary">{reading.message}</p>}
  </section>
}

export function DiskReservoir({ reservoir, zenHidden = false }: { reservoir: ReservoirState; zenHidden?: boolean }) {
  const { scope, sources, reading } = reservoir
  if (scope === ':hidden' || (!sources.length && scope === 'all')) return null
  const measured = reading && reading.status !== 'unavailable' ? reading : undefined
  const label = scope === 'all' ? 'All configured disks' : sources.find(source => source.id === scope)?.label ?? scope
  const status = reading?.status ?? 'unavailable'
  return <section className="disk-reservoir" aria-label="Disk capacity top-off reservoir" data-status={status} inert={zenHidden || undefined}>
    <div className="reservoir-chamber" aria-hidden="true">
      {measured && <i className="reservoir-water" style={{ height: measured.availablePercent + '%' }} />}
    </div>
    <div className="reservoir-plate" title={measured && `Observed ${measured.observedAt}`}>
      <strong>{label}</strong>
      {measured && <span>{measured.availablePercent > 0 && measured.availablePercent < 0.1 ? '<0.1' : Number(measured.availablePercent.toFixed(1))}% free · {formatDiskBytes(measured.availableBytes)} / {formatDiskBytes(measured.totalBytes)}</span>}
      {status !== 'fresh' && <span>{status === 'stale' ? 'Stale' : 'Unavailable'}</span>}
    </div>
  </section>
}
