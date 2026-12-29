import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TERRITORY_ZONING_ENABLED,
  REEF_TERRITORY_LABELS,
  TERRITORY_ZONING_STORAGE_KEY,
  isHabitatBoundTerritoryExempt,
  parseTerritoryZoningOverride,
  readTerritoryZoningEnabled,
  resolveCategoryTerritoryAssignments,
  resolveCategoryTerritoryMap,
  resolveInitialTerritoryZoningEnabled,
  resolveServiceTerritorySector,
  writeTerritoryZoningEnabled,
} from './territory-zoning'
import { createSwimmingFish, stepSwimmingSchool, type WaterHabitat } from '../rendering/scene/motion'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null
    },
    setItem(key: string, value: string) {
      data.set(key, value)
    },
  }
}

describe('territory-zoning (AQ-208)', () => {
  it('persists opt-in preference (off by default) and supports query overrides', () => {
    const store = createMemoryStorage()
    expect(DEFAULT_TERRITORY_ZONING_ENABLED).toBe(false)
    expect(readTerritoryZoningEnabled(store)).toBe(false)

    writeTerritoryZoningEnabled(true, store)
    expect(store.getItem(TERRITORY_ZONING_STORAGE_KEY)).toBe('true')
    expect(readTerritoryZoningEnabled(store)).toBe(true)

    expect(parseTerritoryZoningOverride('?territoryZoning=on')).toBe(true)
    expect(parseTerritoryZoningOverride('?territoryZoning=off')).toBe(false)
    expect(parseTerritoryZoningOverride('?territoryZoning=invalid')).toBeUndefined()
    expect(resolveInitialTerritoryZoningEnabled('?territoryZoning=off', store)).toBe(false)
    expect(resolveInitialTerritoryZoningEnabled('', store)).toBe(true)
  })

  it('deterministically maps distinct service categories across reef regions regardless of list order', () => {
    const servicesA = [
      { id: '1', name: 'Plex', fishId: 'yellow-tang', category: 'Media' },
      { id: '2', name: 'Grafana', fishId: 'blue-tang', category: 'Infra' },
      { id: '3', name: 'Home Assistant', fishId: 'royal-gramma', category: 'Home' },
    ]
    const servicesB = [...servicesA].reverse()

    const assignA = resolveCategoryTerritoryAssignments(servicesA)
    const assignB = resolveCategoryTerritoryAssignments(servicesB)
    expect(assignA).toEqual(assignB)
    expect(assignA.map(a => [a.category, a.sector, a.regionLabel])).toEqual([
      ['Home', -1, REEF_TERRITORY_LABELS[-1]],
      ['Infra', 0, REEF_TERRITORY_LABELS[0]],
      ['Media', 1, REEF_TERRITORY_LABELS[1]],
    ])

    // Two categories separate onto opposite flanks (-1 left island, +1 right island)
    const twoCats = resolveCategoryTerritoryAssignments([
      { category: 'Media' },
      { category: 'Infra' },
      { category: 'media' }, // case-insensitive duplicate
    ])
    expect(twoCats.map(a => [a.category, a.sector])).toEqual([
      ['Infra', -1],
      ['Media', 1],
    ])
  })

  it('exempts habitat-bound species (clownfish, moray, cleaner shrimp, garden eels) and uncategorized fish', () => {
    const map = resolveCategoryTerritoryMap([{ category: 'Home' }, { category: 'Media' }])

    expect(isHabitatBoundTerritoryExempt('ocellaris-clownfish')).toBe(true)
    expect(isHabitatBoundTerritoryExempt('snowflake-moray-eel')).toBe(true)
    expect(isHabitatBoundTerritoryExempt('scarlet-skunk-cleaner-shrimp')).toBe(true)
    expect(isHabitatBoundTerritoryExempt('spotted-garden-eel')).toBe(true)

    expect(isHabitatBoundTerritoryExempt('yellow-tang')).toBe(false)
    expect(isHabitatBoundTerritoryExempt('blue-tang')).toBe(false)
    expect(isHabitatBoundTerritoryExempt('royal-gramma')).toBe(false)
    expect(isHabitatBoundTerritoryExempt('blue-green-chromis')).toBe(false)

    for (const exemptSpecies of [
      'ocellaris-clownfish',
      'snowflake-moray-eel',
      'scarlet-skunk-cleaner-shrimp',
      'spotted-garden-eel',
    ]) {
      expect(resolveServiceTerritorySector({ fishId: exemptSpecies, category: 'Media' }, map, true)).toBeUndefined()
    }

    expect(resolveServiceTerritorySector({ fishId: 'yellow-tang', category: 'Media' }, map, false)).toBeUndefined()
    expect(resolveServiceTerritorySector({ fishId: 'yellow-tang', category: undefined }, map, true)).toBeUndefined()
    expect(resolveServiceTerritorySector({ fishId: 'yellow-tang', category: 'Home' }, map, true)).toBe(-1)
    expect(resolveServiceTerritorySector({ fishId: 'blue-tang', category: 'Media' }, map, true)).toBe(1)
  })

  it('biases free-cruising fish gently toward their assigned reef sector without acting as a hard wall', () => {
    const habitat: WaterHabitat = {
      bounds: {
        min: { x: -4.8, y: -1.8, z: -2.2 },
        max: { x: 4.8, y: 2.2, z: 2.2 },
      },
      obstacles: [],
      anchors: [],
    }

    const leftFish = createSwimmingFish('svc-left', 'yellow-tang', { x: 0, y: 0.4, z: 0.4 }, 0.35)
    const rightFish = createSwimmingFish('svc-right', 'blue-tang', { x: 0, y: 0.5, z: 0.2 }, 0.35)
    leftFish.preferredTerritorySector = -1
    rightFish.preferredTerritorySector = 1

    let leftSumX = 0
    let rightSumX = 0
    let leftVisitedOutside = false
    let rightVisitedOutside = false
    const samples = 480

    for (let step = 0; step < samples; step++) {
      stepSwimmingSchool([leftFish, rightFish], habitat, 0.25)
      leftSumX += leftFish.position.x
      rightSumX += rightFish.position.x
      // Soft bias allows occasional excursions past x = 0 (not a rigid wall)
      if (leftFish.position.x > 0.2) leftVisitedOutside = true
      if (rightFish.position.x < -0.2) rightVisitedOutside = true
    }

    const meanLeftX = leftSumX / samples
    const meanRightX = rightSumX / samples
    expect(meanLeftX).toBeLessThan(-0.75)
    expect(meanRightX).toBeGreaterThan(0.75)
    expect(meanRightX - meanLeftX).toBeGreaterThan(2.0)
    // At least one fish took a natural excursion outside its strict half over 2 minutes
    expect(leftVisitedOutside || rightVisitedOutside).toBe(true)
  })
})
