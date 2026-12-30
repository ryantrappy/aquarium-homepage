import type { ServiceConfig } from './services'

export const DEMO_FISH_COUNT_STORAGE_KEY = 'aquarium.demo-fish-count'
export const DEMO_MAX_FISH_STORAGE_KEY = 'aquarium.demo-max-fish'

/**
 * Curated public demo reef fish ordered from most common in marine reef
 * aquariums to less common / specialty species. Each entry points to a
 * well-known public website so unauthenticated visitors never see internal
 * homelab links.
 */
export const DEMO_FISH_SERVICES: readonly ServiceConfig[] = [
  {
    id: 'demo-ocellaris-clownfish',
    name: 'GitHub',
    url: 'https://github.com',
    fishId: 'ocellaris-clownfish',
    isExample: true,
  },
  {
    id: 'demo-yellow-tang',
    name: 'Google',
    url: 'https://www.google.com',
    fishId: 'yellow-tang',
    isExample: true,
  },
  {
    id: 'demo-blue-tang',
    name: 'YouTube',
    url: 'https://www.youtube.com',
    fishId: 'blue-tang',
    isExample: true,
  },
  {
    id: 'demo-royal-gramma',
    name: 'Wikipedia',
    url: 'https://www.wikipedia.org',
    fishId: 'royal-gramma',
    isExample: true,
  },
  {
    id: 'demo-banggai-cardinalfish',
    name: 'Internet Archive',
    url: 'https://archive.org',
    fishId: 'banggai-cardinalfish',
    isExample: true,
  },
  {
    id: 'demo-blue-green-chromis',
    name: 'Reddit',
    url: 'https://www.reddit.com',
    fishId: 'blue-green-chromis',
    isExample: true,
  },
  {
    id: 'demo-firefish',
    name: 'Hacker News',
    url: 'https://news.ycombinator.com',
    fishId: 'firefish',
    isExample: true,
  },
  {
    id: 'demo-yellow-watchman-goby',
    name: 'MDN Web Docs',
    url: 'https://developer.mozilla.org',
    fishId: 'yellow-watchman-goby',
    isExample: true,
  },
  {
    id: 'demo-six-line-wrasse',
    name: 'Stack Overflow',
    url: 'https://stackoverflow.com',
    fishId: 'six-line-wrasse',
    isExample: true,
  },
  {
    id: 'demo-flame-angelfish',
    name: 'NASA',
    url: 'https://www.nasa.gov',
    fishId: 'flame-angelfish',
    isExample: true,
  },
  {
    id: 'demo-tailspot-blenny',
    name: 'OpenStreetMap',
    url: 'https://www.openstreetmap.org',
    fishId: 'tailspot-blenny',
    isExample: true,
  },
  {
    id: 'demo-lyretail-anthias',
    name: 'Cloudflare',
    url: 'https://www.cloudflare.com',
    fishId: 'lyretail-anthias',
    isExample: true,
  },
  {
    id: 'demo-mandarin-dragonet',
    name: 'Khan Academy',
    url: 'https://www.khanacademy.org',
    fishId: 'mandarin-dragonet',
    isExample: true,
  },
  {
    id: 'demo-mccoskers-flasher-wrasse',
    name: 'npm',
    url: 'https://www.npmjs.com',
    fishId: 'mccoskers-flasher-wrasse',
    isExample: true,
  },
  {
    id: 'demo-copperband-butterflyfish',
    name: 'MIT OpenCourseWare',
    url: 'https://ocw.mit.edu',
    fishId: 'copperband-butterflyfish',
    isExample: true,
  },
  {
    id: 'demo-longnose-hawkfish',
    name: 'Rust Lang',
    url: 'https://www.rust-lang.org',
    fishId: 'longnose-hawkfish',
    isExample: true,
  },
  {
    id: 'demo-desjardins-sailfin-tang',
    name: 'arXiv',
    url: 'https://arxiv.org',
    fishId: 'desjardins-sailfin-tang',
    isExample: true,
  },
  {
    id: 'demo-snowflake-moray-eel',
    name: 'Project Gutenberg',
    url: 'https://www.gutenberg.org',
    fishId: 'snowflake-moray-eel',
    isExample: true,
  },
  {
    id: 'demo-flagtail-grouper',
    name: 'FishBase',
    url: 'https://www.fishbase.se',
    fishId: 'flagtail-grouper',
    isExample: true,
  },
  {
    id: 'demo-spotted-garden-eel',
    name: 'Aquarium of the Pacific',
    url: 'https://www.aquariumofpacific.org',
    fishId: 'spotted-garden-eel',
    isExample: true,
  },
]

/**
 * Clean-up-crew invertebrates appended when "Max fish" is checked so the demo
 * showcases every reef fish and invertebrate in the catalog.
 */
export const DEMO_INVERT_SERVICES: readonly ServiceConfig[] = [
  {
    id: 'demo-scarlet-skunk-cleaner-shrimp',
    name: 'NOAA',
    url: 'https://www.noaa.gov',
    fishId: 'scarlet-skunk-cleaner-shrimp',
    isExample: true,
  },
  {
    id: 'demo-banded-trochus-snail',
    name: 'DuckDuckGo',
    url: 'https://duckduckgo.com',
    fishId: 'banded-trochus-snail',
    isExample: true,
  },
  {
    id: 'demo-scarlet-reef-hermit-crab',
    name: 'Monterey Bay Aquarium',
    url: 'https://www.montereybayaquarium.org',
    fishId: 'scarlet-reef-hermit-crab',
    isExample: true,
  },
  {
    id: 'demo-emerald-mithrax-crab',
    name: 'Three.js',
    url: 'https://threejs.org',
    fishId: 'emerald-mithrax-crab',
    isExample: true,
  },
  {
    id: 'demo-candy-stripe-pistol-shrimp',
    name: 'Reef Builders',
    url: 'https://reefbuilders.com',
    fishId: 'candy-stripe-pistol-shrimp',
    isExample: true,
  },
  {
    id: 'demo-blood-red-fire-shrimp',
    name: 'Smithsonian Ocean',
    url: 'https://ocean.si.edu',
    fishId: 'blood-red-fire-shrimp',
    isExample: true,
  },
  {
    id: 'demo-blue-tuxedo-urchin',
    name: 'Woods Hole',
    url: 'https://www.whoi.edu',
    fishId: 'blue-tuxedo-urchin',
    isExample: true,
  },
]

export const DEMO_MAX_SERVICES: readonly ServiceConfig[] = [
  ...DEMO_FISH_SERVICES,
  ...DEMO_INVERT_SERVICES,
]

export const MIN_DEMO_FISH_COUNT = 1
export const MAX_DEMO_FISH_COUNT = DEMO_FISH_SERVICES.length
export const DEMO_INVERT_COUNT = DEMO_INVERT_SERVICES.length
export const TOTAL_DEMO_INHABITANTS = DEMO_MAX_SERVICES.length
export const DEFAULT_DEMO_FISH_COUNT = 5

export type DemoStockingPrefs = {
  fishCount: number
  maxFish: boolean
}

export const DEFAULT_DEMO_STOCKING_PREFS: DemoStockingPrefs = {
  fishCount: DEFAULT_DEMO_FISH_COUNT,
  maxFish: false,
}

export function normalizeDemoFishCount(value: unknown): number {
  const numeric = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN
  if (!Number.isFinite(numeric)) return DEFAULT_DEMO_FISH_COUNT
  return Math.min(MAX_DEMO_FISH_COUNT, Math.max(MIN_DEMO_FISH_COUNT, Math.round(numeric)))
}

export function selectDemoServices(prefs: DemoStockingPrefs = DEFAULT_DEMO_STOCKING_PREFS): ServiceConfig[] {
  if (prefs.maxFish) return [...DEMO_MAX_SERVICES]
  return DEMO_FISH_SERVICES.slice(0, normalizeDemoFishCount(prefs.fishCount))
}

function getBrowserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function readDemoStockingPrefs(
  storage: Pick<Storage, 'getItem'> | null = getBrowserStorage(),
): DemoStockingPrefs {
  try {
    const rawCount = storage?.getItem(DEMO_FISH_COUNT_STORAGE_KEY)
    const rawMax = storage?.getItem(DEMO_MAX_FISH_STORAGE_KEY)
    return {
      fishCount: normalizeDemoFishCount(rawCount),
      maxFish: rawMax === 'true' || rawMax === '1',
    }
  } catch {
    return { ...DEFAULT_DEMO_STOCKING_PREFS }
  }
}

export function writeDemoStockingPrefs(
  prefs: DemoStockingPrefs,
  storage: Pick<Storage, 'setItem'> | null = getBrowserStorage(),
): void {
  try {
    storage?.setItem(DEMO_FISH_COUNT_STORAGE_KEY, String(normalizeDemoFishCount(prefs.fishCount)))
    storage?.setItem(DEMO_MAX_FISH_STORAGE_KEY, prefs.maxFish ? 'true' : 'false')
  } catch {
    // Ignore storage quota or private browsing write failures.
  }
}
