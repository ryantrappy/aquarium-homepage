import type { ServiceConfig } from './services'

export type ReefStocking = 'normal' | 'clown'
const STORAGE_KEY = 'aquarium-reef-stocking-v1'

export function readReefStocking(): ReefStocking {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'clown') return saved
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
export type ReefInhabitant = ServiceConfig & { clownVariant?: ClownVariant }

export function stockReef(services: ServiceConfig[], mode: ReefStocking): ReefInhabitant[] {
  if (mode === 'normal') return services
  return services.map((service, index) => ({
    ...service,
    fishId: 'ocellaris-clownfish',
    clownVariant: CLOWN_VARIANTS[index % CLOWN_VARIANTS.length],
  }))
}
