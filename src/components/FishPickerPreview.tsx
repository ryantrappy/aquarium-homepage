import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ReefFish } from '../lib/fish'
import { clientDeltaToStageDelta, isElementInRotatedStage } from '../lib/viewport-orientation'
import type { createFishPreviewCache, FishPreview } from '../rendering/scene/fish-preview'

type FishPreviewCache = ReturnType<typeof createFishPreviewCache>

const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const TURN_STEP = Math.PI / 6

export function FishPickerPreview({ fish, count }: { fish: ReefFish; count: number }) {
  const viewport = useRef<HTMLDivElement>(null)
  const session = useRef<FishPreview | null>(null)
  const cache = useRef<FishPreviewCache | undefined>(undefined)
  const drag = useRef<{ id: number; x: number; y: number; rotated: boolean } | null>(null)
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(MOTION_QUERY).matches))
  const [visible, setVisible] = useState(false)
  const [entered, setEntered] = useState(false)
  const [failedThumb, setFailedThumb] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  const [rotate, setRotate] = useState(true)
  const [result, setResult] = useState<{ id: string; status: 'ready' | 'unavailable' } | null>(null)
  const allowModel = !reduced || shown
  const ready = allowModel && result?.id === fish.id && result.status === 'ready'
  const unavailable = result?.id === fish.id && result.status === 'unavailable'
  const spinning = visible && rotate && !reduced
  const spinningRef = useRef(spinning)
  spinningRef.current = spinning

  useEffect(() => {
    const query = window.matchMedia?.(MOTION_QUERY)
    if (!query) return
    function sync(event: MediaQueryListEvent) {
      setReduced(event.matches)
      setShown(false)
      setResult(null)
    }
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const host = viewport.current
    if (!host) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      setEntered(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting)
      if (entry.isIntersecting) setEntered(true)
    })
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const host = viewport.current
    if (!host || !entered || !allowModel) return
    let cancelled = false
    // Arrow-key browsing should not allocate a context for every intermediate fish.
    const timer = window.setTimeout(() => {
      void import('../rendering/scene/fish-preview').then(({ createFishPreviewCache, mountFishPreview }) => {
        if (cancelled) return
        cache.current ??= createFishPreviewCache()
        session.current = mountFishPreview(host, fish.id, cache.current, status => {
          setResult({ id: fish.id, status })
        }, spinningRef.current)
      }).catch(() => {
        if (!cancelled) setResult({ id: fish.id, status: 'unavailable' })
      })
    }, 140)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      session.current?.dispose()
      session.current = null
      drag.current = null
      setResult(null)
    }
  }, [fish.id, allowModel, entered])

  useEffect(() => {
    session.current?.setSpinning(spinning)
  }, [spinning])

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!ready || !event.isPrimary || event.button !== 0) return
    const rotated = isElementInRotatedStage(event.currentTarget.closest('dialog'))
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, rotated }
    event.currentTarget.setPointerCapture(event.pointerId)
    setRotate(false)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    const { dx } = clientDeltaToStageDelta(event.clientX - state.x, event.clientY - state.y, state.rotated)
    state.x = event.clientX
    state.y = event.clientY
    session.current?.rotate(dx * 0.024)
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null
  }

  function turn(radians: number) {
    setRotate(false)
    session.current?.rotate(radians)
  }

  return (
    <div className="fish-picker-selected">
      <div
        className="fish-picker-viewport"
        data-ready={ready || undefined}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <img
          key={fish.id}
          src={fish.thumbnail}
          alt=""
          aria-hidden="true"
          hidden={ready || failedThumb === fish.id}
          onError={() => setFailedThumb(fish.id)}
          onLoad={() => setFailedThumb(null)}
        />
        <div className="fish-picker-canvas" ref={viewport} aria-hidden="true" />
      </div>
      <div className="fish-picker-details">
        <span aria-live="polite">
          <strong>{fish.commonName}</strong>
          <em>{fish.scientificName}</em>
          <small className="fish-picker-count">{count > 0 ? `${count} in tank` : 'None in tank'}</small>
        </span>
        {(ready || (reduced && !unavailable)) && (
          <div className="fish-picker-controls" role="group" aria-label="3D fish preview">
            {reduced && (
              <button type="button" className="quiet-button" onClick={() => { setShown(!shown); setResult(null) }}>
                {shown ? 'Hide 3D' : 'View 3D'}
              </button>
            )}
            {ready && (
              <>
                <button type="button" className="quiet-button" aria-label="Turn fish left" onClick={() => turn(-TURN_STEP)}>←</button>
                <button type="button" className="quiet-button" aria-label="Turn fish right" onClick={() => turn(TURN_STEP)}>→</button>
                {!reduced && (
                  <button type="button" className="quiet-button" aria-pressed={rotate} onClick={() => setRotate(!rotate)}>Auto-rotate</button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
