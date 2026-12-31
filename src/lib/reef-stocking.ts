import { getFishById, type ReefFish } from './fish'
import type { ServiceConfig } from './services'

export type ReefStocking = 'normal' | 'clown' | 'nemo'
const STORAGE_KEY = 'aquarium-reef-stocking-v1'

export function readReefStocking(): ReefStocking {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'clown' || saved === 'nemo') return saved
  } catch { /* Storage is optional. */ }
  return 'normal'
}

export function writeReefStocking(mode: ReefStocking) {
  try { window.localStorage.setItem(STORAGE_KEY, mode) } catch { /* Keep the session selection. */ }
}

export const CLOWN_VARIANTS = ['Classic', 'Black', 'Gold', 'Mocha', 'Frost', 'Ember'] as const
export type ClownVariant = typeof CLOWN_VARIANTS[number]

// A presentation belongs to the scene and launcher only. Keep the editor,
// exports and the strict service API on the unmodified configuration.
export type ReefInhabitant = ServiceConfig & {
  clownVariant?: ClownVariant
  guestSpecies?: GuestSpecies
  shortcutOnly?: boolean
}

// These species borrow motion profiles and skeletons, never service identities.
// They are only available as a group, outside the configurable fish catalog.
export const REEF_GUESTS = {
  'moorish-idol': {
    id: 'moorish-idol',
    commonName: 'Moorish idol',
    scientificName: 'Zanclus cornutus',
    habitat: 'Reef flats and lagoons across the tropical Indo-Pacific.',
    thumbnail: '/reef-guests/moorish-idol.webp',
    rig: 'copperband-butterflyfish',
  },
  'four-stripe-damselfish': {
    id: 'four-stripe-damselfish',
    commonName: 'Four-stripe damselfish',
    scientificName: 'Dascyllus melanurus',
    habitat: 'Sheltered lagoons of the western Pacific, close to branching coral.',
    thumbnail: '/reef-guests/four-stripe-damselfish.webp',
    rig: 'flame-angelfish',
  },
  'longspine-porcupinefish': {
    id: 'longspine-porcupinefish',
    commonName: 'Longspine porcupinefish',
    scientificName: 'Diodon holocanthus',
    habitat: 'Tropical rocky and coral reefs, sheltering beneath ledges by day.',
    thumbnail: '/reef-guests/longspine-porcupinefish.webp',
    rig: 'blue-tang',
  },
} as const satisfies Record<string, ReefFish & { rig: string }>

export type GuestSpecies = keyof typeof REEF_GUESTS
export const NEMO_FISH = [
  'ocellaris-clownfish', 'yellow-tang', 'royal-gramma',
  'moorish-idol', 'four-stripe-damselfish', 'longspine-porcupinefish',
] as const

export function reefSpecies(id: string): ReefFish | undefined {
  return Object.hasOwn(REEF_GUESTS, id) ? REEF_GUESTS[id as GuestSpecies] : getFishById(id)
}

export function resolveSwimRigs(services: ReefInhabitant[]): ReefInhabitant[] {
  if (!services.some(service => Object.hasOwn(REEF_GUESTS, service.fishId))) return services
  return services.map(service => {
    const id = service.fishId as GuestSpecies
    if (!Object.hasOwn(REEF_GUESTS, id)) return service
    return { ...service, fishId: REEF_GUESTS[id].rig, guestSpecies: id }
  })
}

function dentistFish(services: ServiceConfig[]): ReefInhabitant[] {
  // Reserve exact matches before filling vacancies, so a small or reordered
  // list never displaces a configured fish that already belongs in the group.
  const matched = NEMO_FISH.map(id => services.find(s => s.fishId === id))
  const remaining = services.filter(service => !matched.includes(service))
  const usedIds = new Set(services.map(service => service.id))
  return NEMO_FISH.map((fishId, index) => {
    const service = matched[index] ?? remaining.shift()
    if (service) return { ...service, fishId }
    let id = 'reef-guest-' + fishId
    while (usedIds.has(id)) id += '-'
    return { id, fishId, name: reefSpecies(fishId)!.commonName, url: '', isExample: false }
  })
}

export function includeExtraShortcuts(tank: ReefInhabitant[], original: ServiceConfig[]): ReefInhabitant[] {
  const ids = new Set(tank.map(service => service.id))
  const extra = original.filter(service => service.url && !ids.has(service.id))
  return [...tank, ...extra.map(service => ({ ...service, shortcutOnly: true }))]
}

export function stockReef(services: ServiceConfig[], mode: ReefStocking): ReefInhabitant[] {
  if (mode === 'normal') return services
  if (mode === 'nemo') return dentistFish(services)
  return services.map((service, index) => ({
    ...service,
    fishId: 'ocellaris-clownfish',
    clownVariant: CLOWN_VARIANTS[index % CLOWN_VARIANTS.length],
  }))
}
