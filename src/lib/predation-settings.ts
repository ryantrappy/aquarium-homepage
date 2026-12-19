import { FLAGTAIL_GROUPER_ID } from './fish'

/** Local persistence for the opt-in Flagtail grouper predation Easter egg (AQ-151). */
export const PREDATION_ENABLED_STORAGE_KEY = 'reef-control:predation-enabled'

/** The seven smallest reef fish species (`<= 2.75 in` render length), excluding invertebrates. */
export const PREDATION_PREY_SPECIES_IDS = [
  'tailspot-blenny',
  'mandarin-dragonet',
  'lyretail-anthias',
  'royal-gramma',
  'banggai-cardinalfish',
  'firefish',
  'mccoskers-flasher-wrasse',
] as const

export type PredationPreySpeciesId = typeof PREDATION_PREY_SPECIES_IDS[number]

const PREDATION_PREY_SET: ReadonlySet<string> = new Set(PREDATION_PREY_SPECIES_IDS)

export type EatenServiceRecord = Readonly<{
  serviceId: string
  serviceName: string
  url: string
  domain: string
  preySpeciesId: string
  predatorServiceId: string
  predatorName: string
  eatenAtMs: number
}>

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): StorageLike | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

/** Defaults to false so predation is strictly opt-in. */
export function readPredationEnabled(storage: StorageLike | undefined = defaultStorage()): boolean {
  try {
    return storage?.getItem(PREDATION_ENABLED_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function writePredationEnabled(enabled: boolean, storage: StorageLike | undefined = defaultStorage()): void {
  try {
    storage?.setItem(PREDATION_ENABLED_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // Private-mode / disabled storage must not break the settings modal.
  }
}

export function isPredationPreySpecies(speciesId: string): speciesId is PredationPreySpeciesId {
  return PREDATION_PREY_SET.has(speciesId)
}

export function isPredatorSpecies(speciesId: string): boolean {
  return speciesId === FLAGTAIL_GROUPER_ID
}

/** Extracts a readable hostname for the joke DNS error banner; falls back cleanly for unlinked fish. */
export function formatEatenDomain(url: string, fallbackName: string): string {
  const trimmed = url.trim()
  if (trimmed) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.hostname) return parsed.hostname
    } catch {
      // Fall through to slugified fallback label.
    }
  }
  const slug = fallbackName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug ? `${slug}.reef.local` : 'fish.reef.local'
}
