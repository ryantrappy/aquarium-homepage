export type HabitatPreset = 'reef' | 'rio-negro'
export type HabitatRoutePath = '/reef' | '/rio-negro'

export const DEFAULT_HABITAT_PRESET: HabitatPreset = 'reef'
export const HABITAT_PRESET_STORAGE_KEY = 'aquarium-habitat-preset-v1'
export const HABITAT_ROUTE_PATHS: Readonly<Record<HabitatPreset, HabitatRoutePath>> = Object.freeze({
  reef: '/reef',
  'rio-negro': '/rio-negro',
})

export type HabitatPresetOption = Readonly<{
  value: HabitatPreset
  label: string
  subtitle: string
  description: string
}>

export const HABITAT_PRESET_OPTIONS: readonly HabitatPresetOption[] = Object.freeze([
  Object.freeze({
    value: 'reef',
    label: 'Reef Tank',
    subtitle: 'Indo-Pacific coral reef',
    description: 'Clear turquoise seawater, live rock arches, corals, anemones, and reef fish.',
  }),
  Object.freeze({
    value: 'rio-negro',
    label: 'Rio Negro Blackwater',
    subtitle: 'Amazon flooded-forest biotope',
    description: 'Translucent cognac-amber water, submerged roots, leaf litter, quartz sand, and native Amazonian fish.',
  }),
])

export function parseHabitatPreset(value: unknown): HabitatPreset | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().toLowerCase()
  if (trimmed === 'reef' || trimmed === 'coral-reef') return 'reef'
  if (trimmed === 'rio-negro' || trimmed === 'rionegro' || trimmed === 'blackwater' || trimmed === 'freshwater') {
    return 'rio-negro'
  }
  return undefined
}

export function normalizeHabitatPreset(
  value: unknown,
  fallback: HabitatPreset = DEFAULT_HABITAT_PRESET,
): HabitatPreset {
  return parseHabitatPreset(value) ?? fallback
}

export function habitatPathForPreset(preset: HabitatPreset): HabitatRoutePath {
  return HABITAT_ROUTE_PATHS[normalizeHabitatPreset(preset)]
}

export function resolveBuildDefaultHabitatPreset(
  env?: Readonly<Record<string, string | undefined>>,
): HabitatPreset | undefined {
  const source = env ?? (import.meta as { env?: Readonly<Record<string, string | undefined>> }).env
  return parseHabitatPreset(source?.VITE_REEF_DEFAULT_HABITAT)
}

export function describeHabitatPreset(preset: HabitatPreset): string {
  return preset === 'rio-negro'
    ? 'Rio Negro Blackwater displays native Amazonian species while keeping all of your saved service links and Reef fish assignments untouched.'
    : 'Reef Tank displays your configured coral-reef species, live rock, anemones, and invertebrates.'
}

export function readStoredHabitatPreset(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): HabitatPreset | undefined {
  try {
    return parseHabitatPreset(storage?.getItem(HABITAT_PRESET_STORAGE_KEY))
  } catch {
    return undefined
  }
}

export function readHabitatPreset(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
  fallback: HabitatPreset = DEFAULT_HABITAT_PRESET,
): HabitatPreset {
  return readStoredHabitatPreset(storage) ?? fallback
}

export function writeHabitatPreset(
  preset: HabitatPreset,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): void {
  try {
    storage?.setItem(HABITAT_PRESET_STORAGE_KEY, normalizeHabitatPreset(preset))
  } catch {
    // Ignore storage quota / privacy-mode errors.
  }
}

export function resolveInitialHabitatPreset(
  search = typeof window !== 'undefined' ? window.location.search : '',
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
  fallback: HabitatPreset = DEFAULT_HABITAT_PRESET,
  routeHabitat?: HabitatPreset,
): HabitatPreset {
  if (routeHabitat !== undefined) {
    return normalizeHabitatPreset(routeHabitat, fallback)
  }
  if (search) {
    const params = new URLSearchParams(search)
    const queryValue = params.get('habitat') ?? params.get('biome')
    if (queryValue !== null) {
      return normalizeHabitatPreset(queryValue, readHabitatPreset(storage, fallback))
    }
  }
  return readHabitatPreset(storage, fallback)
}
