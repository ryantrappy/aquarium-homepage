import { useId, type CSSProperties } from 'react'
import {
  DEMO_FISH_SERVICES,
  DEMO_INVERT_COUNT,
  MAX_DEMO_FISH_COUNT,
  MIN_DEMO_FISH_COUNT,
  TOTAL_DEMO_INHABITANTS,
  normalizeDemoFishCount,
} from '../lib/demo-services'
import type { ReefStocking } from '../lib/reef-stocking'
import { getFishById } from '../lib/fish'

export type DemoStockingControlsProps = {
  mode?: ReefStocking
  fishCount: number
  maxFish: boolean
  onChangeFishCount: (count: number) => void
  onToggleMaxFish: (maxFish: boolean) => void
  compact?: boolean
}

export function DemoStockingControls({
  mode = 'normal',
  fishCount,
  maxFish,
  onChangeFishCount,
  onToggleMaxFish,
  compact = false,
}: DemoStockingControlsProps) {
  const sliderId = useId()
  const maxCheckboxId = useId()
  const summaryId = useId()

  if (mode === 'nemo') return null

  const normalizedCount = normalizeDemoFishCount(fishCount)
  const effectiveSliderValue = maxFish ? MAX_DEMO_FISH_COUNT : normalizedCount
  const firstFishName = getFishById(DEMO_FISH_SERVICES[0].fishId)?.commonName ?? 'Ocellaris clownfish'
  const lastSelectedFish = DEMO_FISH_SERVICES[normalizedCount - 1]
  const lastFishName = lastSelectedFish ? (getFishById(lastSelectedFish.fishId)?.commonName ?? lastSelectedFish.name) : firstFishName
  const nextSpecies = !maxFish && normalizedCount < MAX_DEMO_FISH_COUNT
    ? getFishById(DEMO_FISH_SERVICES[normalizedCount].fishId)?.commonName
    : undefined

  const sliderStyle = {
    '--attr-min': String(MIN_DEMO_FISH_COUNT),
    '--attr-max': String(MAX_DEMO_FISH_COUNT),
    '--control-value': String(effectiveSliderValue),
  } as CSSProperties

  const clowns = mode === 'clown'
  const readoutText = clowns
    ? `${maxFish ? TOTAL_DEMO_INHABITANTS : normalizedCount} clownfish`
    : maxFish
    ? `All ${TOTAL_DEMO_INHABITANTS} (${MAX_DEMO_FISH_COUNT} fish + ${DEMO_INVERT_COUNT} inverts)`
    : `${normalizedCount} / ${MAX_DEMO_FISH_COUNT} ${normalizedCount === 1 ? 'fish' : 'fish'}`

  const summaryText = clowns
    ? 'Clownfish colors repeat in groups of six. Each fish keeps its link.'
    : maxFish
    ? `Showing all ${MAX_DEMO_FISH_COUNT} reef fish and ${DEMO_INVERT_COUNT} invertebrates (${TOTAL_DEMO_INHABITANTS} total) with popular public links.`
    : normalizedCount === 1
      ? `Picked by most common reef species: ${firstFishName}.${nextSpecies ? ` Next: ${nextSpecies}.` : ''}`
      : `Picked by most common reef species: ${firstFishName} through ${lastFishName}.${nextSpecies ? ` Next: ${nextSpecies}.` : ''}`

  return (
    <div className={`demo-stocking-controls${compact ? ' is-compact' : ''}`}>
      <div className="demo-stocking-header">
        <label htmlFor={sliderId}>Number of fish</label>
        <output htmlFor={sliderId} className="demo-stocking-readout">{readoutText}</output>
      </div>

      <div className="demo-slider-row">
        <button
          type="button"
          className="demo-stepper-button"
          aria-label="Remove one demo fish"
          disabled={maxFish || normalizedCount <= MIN_DEMO_FISH_COUNT}
          onClick={() => onChangeFishCount(normalizedCount - 1)}
        >
          −
        </button>
        <input
          id={sliderId}
          type="range"
          className="demo-fish-slider"
          min={MIN_DEMO_FISH_COUNT}
          max={MAX_DEMO_FISH_COUNT}
          step={1}
          value={effectiveSliderValue}
          disabled={maxFish}
          aria-describedby={summaryId}
          aria-valuetext={
            clowns ? readoutText : maxFish
              ? `Max fish enabled: all ${MAX_DEMO_FISH_COUNT} fish and ${DEMO_INVERT_COUNT} invertebrates`
              : `${normalizedCount} most common reef fish, through ${lastFishName}`
          }
          style={sliderStyle}
          onChange={(event) => onChangeFishCount(Number(event.target.value))}
        />
        <button
          type="button"
          className="demo-stepper-button"
          aria-label="Add one demo fish"
          disabled={maxFish || normalizedCount >= MAX_DEMO_FISH_COUNT}
          onClick={() => onChangeFishCount(normalizedCount + 1)}
        >
          +
        </button>
      </div>

      <label className="demo-max-toggle" htmlFor={maxCheckboxId}>
        <input
          id={maxCheckboxId}
          type="checkbox"
          checked={maxFish}
          onChange={(event) => onToggleMaxFish(event.target.checked)}
        />
        <span>{clowns ? `Max fish (${TOTAL_DEMO_INHABITANTS} clownfish)` : `Max fish (all ${MAX_DEMO_FISH_COUNT} fish & ${DEMO_INVERT_COUNT} inverts)`}</span>
      </label>

      <p id={summaryId} className="demo-stocking-summary">
        {summaryText}
      </p>
    </div>
  )
}
