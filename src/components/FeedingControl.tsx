import { useEffect, useId, useRef, useState } from 'react'
import { REEF_FOOD_OPTIONS, type ReefFoodMode } from '../lib/reef-foods'
import { FeedIcon } from './Icons'

type FeedingControlProps = {
  mode: ReefFoodMode
  canChoose: boolean
  isFeeding: boolean
  paused: boolean
  reducedMotion: boolean
  onFeed: () => void
  onModeChange: (mode: ReefFoodMode) => void
}

export function FeedingControl({ mode, canChoose, isFeeding, paused, reducedMotion, onFeed, onModeChange }: FeedingControlProps) {
  const [open, setOpen] = useState(false)
  const group = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const shown = canChoose && open
  const stopped = paused || reducedMotion
  const label = REEF_FOOD_OPTIONS.find(option => option.mode === mode)?.label ?? REEF_FOOD_OPTIONS[0].label

  useEffect(() => {
    if (!shown) return
    group.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !group.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [shown])

  return (
    <div
      ref={group}
      className="feeding-control-group"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
      onKeyDown={event => {
        if (!shown || event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        trigger.current?.focus()
        setOpen(false)
      }}
    >
      <button
        className={`scene-control feed-control${isFeeding ? ' is-feeding' : ''}`}
        type="button"
        onClick={onFeed}
        aria-disabled={stopped || undefined}
        aria-label={reducedMotion ? 'Feed fish (unavailable while reduced motion is enabled)' : paused ? 'Feed fish (resume motion to feed)' : mode === 'mix' ? 'Feed fish' : `Feed fish: ${label}`}
        title={reducedMotion ? 'Reduced motion enabled' : paused ? 'Resume motion to feed fish' : mode === 'mix' ? 'Feed fish (F)' : `Feed fish (F) · ${label}`}
      ><FeedIcon /><span>Feed</span></button>
      {canChoose && (
        <button
          ref={trigger}
          className="scene-control feed-type-control"
          type="button"
          aria-label={`Choose food type: ${label}`}
          title={`Choose food type · ${label}`}
          aria-expanded={shown}
          aria-controls={shown ? menuId : undefined}
          onClick={() => setOpen(value => !value)}
        ><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      )}
      {shown && (
        <div className="feed-type-options" id={menuId} role="group" aria-label="Food type">
          {REEF_FOOD_OPTIONS.map(option => (
            <button
              className="scene-control feed-type-option"
              type="button"
              key={option.mode}
              aria-pressed={option.mode === mode}
              onClick={() => {
                onModeChange(option.mode)
                trigger.current?.focus()
                setOpen(false)
              }}
            >{option.label}</button>
          ))}
        </div>
      )}
    </div>
  )
}
