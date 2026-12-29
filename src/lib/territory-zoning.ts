/**
 * Opt-in category-based reef territory zoning preferences and deterministic
 * region assignment helpers (AQ-208).
 *
 * Client-only preference stored in localStorage with optional `?territoryZoning=`
 * query override; off by default so SSR HTML and initial client hydration agree.
 */

import { CLEANING_STATION_CLEANER_SPECIES_ID, getSpeciesBehaviorProfile } from './fish-behavior'
import { normalizeServiceCategory, type ServiceConfig } from './services'

export type ReefTerritorySector = -1 | 0 | 1

export const DEFAULT_TERRITORY_ZONING_ENABLED = false
export const TERRITORY_ZONING_STORAGE_KEY = 'reef-control:territory-zoning'
export const TERRITORY_ZONING_QUERY_PARAM = 'territoryZoning'

export const REEF_TERRITORY_LABELS: Readonly<Record<ReefTerritorySector, string>> = Object.freeze({
  [-1]: 'Left island',
  [0]: 'Central arch',
  [1]: 'Right island',
})

/**
 * Habitat-bound species whose ecological home must never be overridden by
 * category-based territory zoning (hosting clownfish, cave moray, cleaner
 * shrimp station, and foreground sand garden eels).
 */
const EXPLICIT_TERRITORY_EXEMPT_SPECIES: ReadonlySet<string> = new Set([
  'ocellaris-clownfish',
  'snowflake-moray-eel',
  CLEANING_STATION_CLEANER_SPECIES_ID,
  'spotted-garden-eel',
  'candy-stripe-pistol-shrimp',
])

const EXEMPT_HABITAT_MODES: ReadonlySet<string> = new Set([
  'host-associated',
  'crevice-resident',
])

export function isHabitatBoundTerritoryExempt(speciesId: string): boolean {
  if (EXPLICIT_TERRITORY_EXEMPT_SPECIES.has(speciesId)) return true
  const profile = getSpeciesBehaviorProfile(speciesId)
  return Boolean(profile && EXEMPT_HABITAT_MODES.has(profile.habitatMode))
}

export type CategoryTerritoryAssignment = Readonly<{
  category: string
  key: string
  sector: ReefTerritorySector
  regionLabel: string
}>

/**
 * Maps distinct normalized service categories deterministically across reef
 * regions (`-1` Left island, `0` Central arch, `+1` Right island):
 * - Sorted alphabetically by lowercase category key so adding services in an
 *   existing category or reordering services never shuffles regions.
 * - Exactly 2 categories separate cleanly onto opposite flanks (`-1` and `+1`)
 *   for immediate left-vs-right spatial legibility.
 * - 3+ categories spread evenly across `[-1, 0, +1]` in deterministic order.
 */
export function resolveCategoryTerritoryAssignments(
  services: readonly Pick<ServiceConfig, 'category'>[],
): readonly CategoryTerritoryAssignment[] {
  const uniqueByKey = new Map<string, string>()
  for (const service of services) {
    const normalized = normalizeServiceCategory(service.category)
    if (!normalized) continue
    const key = normalized.toLocaleLowerCase()
    if (!uniqueByKey.has(key)) uniqueByKey.set(key, normalized)
  }
  const sortedEntries = [...uniqueByKey.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  const count = sortedEntries.length
  if (count === 0) return []

  const sectorForIndex = (index: number): ReefTerritorySector => {
    if (count === 2) return index === 0 ? -1 : 1
    const slot = index % 3
    return slot === 0 ? -1 : slot === 1 ? 0 : 1
  }

  return sortedEntries.map(([key, category], index) => {
    const sector = sectorForIndex(index)
    return {
      category,
      key,
      sector,
      regionLabel: REEF_TERRITORY_LABELS[sector],
    }
  })
}

export function resolveCategoryTerritoryMap(
  services: readonly Pick<ServiceConfig, 'category'>[],
): ReadonlyMap<string, ReefTerritorySector> {
  const map = new Map<string, ReefTerritorySector>()
  for (const entry of resolveCategoryTerritoryAssignments(services)) {
    map.set(entry.key, entry.sector)
  }
  return map
}

/**
 * Resolves a gentle preferred reef sector for one service fish when territory
 * zoning is enabled. Returns `undefined` when disabled, uncategorized, or when
 * the species is habitat-bound (clownfish, moray, cleaner shrimp, garden eels).
 */
export function resolveServiceTerritorySector(
  service: Pick<ServiceConfig, 'fishId' | 'category'>,
  categoryMap: ReadonlyMap<string, ReefTerritorySector>,
  enabled: boolean,
): ReefTerritorySector | undefined {
  if (!enabled) return undefined
  if (isHabitatBoundTerritoryExempt(service.fishId)) return undefined
  const normalized = normalizeServiceCategory(service.category)
  if (!normalized) return undefined
  return categoryMap.get(normalized.toLocaleLowerCase())
}

export function parseTerritoryZoningOverride(search?: string): boolean | undefined {
  const rawSearch = search !== undefined
    ? search
    : typeof window !== 'undefined'
      ? window.location.search
      : ''
  if (!rawSearch) return undefined
  try {
    const raw = new URLSearchParams(rawSearch).get(TERRITORY_ZONING_QUERY_PARAM)
    if (raw === null) return undefined
    const normalized = raw.trim().toLowerCase()
    if (normalized === '1' || normalized === 'true' || normalized === 'on') return true
    if (normalized === '0' || normalized === 'false' || normalized === 'off') return false
    return undefined
  } catch {
    return undefined
  }
}

export function readTerritoryZoningEnabled(storage?: Pick<Storage, 'getItem'>): boolean {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return DEFAULT_TERRITORY_ZONING_ENABLED
    const raw = store.getItem(TERRITORY_ZONING_STORAGE_KEY)
    if (raw === 'true' || raw === '1' || raw === 'on') return true
    return DEFAULT_TERRITORY_ZONING_ENABLED
  } catch {
    return DEFAULT_TERRITORY_ZONING_ENABLED
  }
}

export function writeTerritoryZoningEnabled(enabled: boolean, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return
    store.setItem(TERRITORY_ZONING_STORAGE_KEY, enabled ? 'true' : 'false')
  } catch {
    // Private-mode / disabled storage must not break Settings.
  }
}

export function resolveInitialTerritoryZoningEnabled(
  search?: string,
  storage?: Pick<Storage, 'getItem'>,
): boolean {
  return parseTerritoryZoningOverride(search) ?? readTerritoryZoningEnabled(storage)
}
