export type ReefQuality = 'standard' | 'medium' | 'max'

export type ReefQualityPreference = 'default' | ReefQuality

export type ReefQualitySource = 'query' | 'device' | 'server' | 'build' | 'fallback'

export const DEFAULT_REEF_QUALITY: ReefQuality = 'standard'
export const DEFAULT_REEF_QUALITY_PREFERENCE: ReefQualityPreference = 'default'
export const REEF_QUALITY_STORAGE_KEY = 'aquarium-reef-quality-v1'

export const REEF_QUALITY_LABELS: Readonly<Record<ReefQuality, string>> = Object.freeze({
  standard: 'Standard',
  medium: 'Medium',
  max: 'Max',
})

export type ReefQualityOption = Readonly<{
  value: ReefQualityPreference
  label: string
  subtitle: string
  description: string
}>

export type ResolvedReefQuality = Readonly<{
  quality: ReefQuality
  source: ReefQualitySource
  queryOverride: ReefQuality | undefined
  serverDefault: ReefQuality
}>

export function parseReefQuality(value: unknown): ReefQuality | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().toLowerCase()
  if (trimmed === 'standard') return 'standard'
  if (trimmed === 'medium' || trimmed === 'high') return 'medium'
  if (trimmed === 'max') return 'max'
  return undefined
}

export function normalizeReefQuality(
  value: unknown,
  fallback: ReefQuality = DEFAULT_REEF_QUALITY,
): ReefQuality {
  return parseReefQuality(value) ?? fallback
}

export function normalizeReefQualityPreference(
  value: unknown,
  fallback: ReefQualityPreference = DEFAULT_REEF_QUALITY_PREFERENCE,
): ReefQualityPreference {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim().toLowerCase()
  if (trimmed === 'default' || trimmed === 'server' || trimmed === 'auto') return 'default'
  return parseReefQuality(trimmed) ?? fallback
}

export function readReefQualityQueryOverride(
  search: string | undefined = typeof window !== 'undefined' ? window.location.search : '',
): ReefQuality | undefined {
  if (!search) return undefined
  const raw = new URLSearchParams(search).get('reefQuality')
  return parseReefQuality(raw)
}

export function resolveBuildDefaultReefQuality(
  env?: Readonly<Record<string, string | undefined>>,
): ReefQuality | undefined {
  const source = env ?? (import.meta as { env?: Readonly<Record<string, string | undefined>> }).env
  return parseReefQuality(source?.VITE_REEF_DEFAULT_QUALITY)
}

export function readReefQualityPreference(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): ReefQualityPreference {
  try {
    return normalizeReefQualityPreference(
      storage?.getItem(REEF_QUALITY_STORAGE_KEY),
      DEFAULT_REEF_QUALITY_PREFERENCE,
    )
  } catch {
    return DEFAULT_REEF_QUALITY_PREFERENCE
  }
}

export function writeReefQualityPreference(
  preference: ReefQualityPreference,
  storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): void {
  try {
    const normalized = normalizeReefQualityPreference(preference)
    if (normalized === 'default') {
      storage?.removeItem(REEF_QUALITY_STORAGE_KEY)
    } else {
      storage?.setItem(REEF_QUALITY_STORAGE_KEY, normalized)
    }
  } catch {
    // Ignore storage quota / privacy-mode errors.
  }
}

export function resolveEffectiveReefQuality(options: {
  search?: string
  preference?: ReefQualityPreference
  serverDefaultQuality?: ReefQuality
  serverDefaultSource?: 'env' | 'build' | 'fallback'
  buildDefaultQuality?: ReefQuality
} = {}): ResolvedReefQuality {
  const buildDefault = 'buildDefaultQuality' in options
    ? options.buildDefaultQuality
    : resolveBuildDefaultReefQuality()

  const serverDefault: ReefQuality = options.serverDefaultQuality ?? buildDefault ?? DEFAULT_REEF_QUALITY
  const defaultSource: ReefQualitySource = options.serverDefaultQuality !== undefined
    ? (options.serverDefaultSource === 'build'
      ? 'build'
      : options.serverDefaultSource === 'fallback'
        ? 'fallback'
        : 'server')
    : buildDefault !== undefined
      ? 'build'
      : 'fallback'

  const queryOverride = readReefQualityQueryOverride(options.search)
  if (queryOverride) {
    return Object.freeze({
      quality: queryOverride,
      source: 'query',
      queryOverride,
      serverDefault,
    })
  }

  const normalizedPreference = normalizeReefQualityPreference(options.preference)
  if (normalizedPreference !== 'default') {
    return Object.freeze({
      quality: normalizedPreference,
      source: 'device',
      queryOverride: undefined,
      serverDefault,
    })
  }

  return Object.freeze({
    quality: serverDefault,
    source: defaultSource,
    queryOverride: undefined,
    serverDefault,
  })
}

export function buildReefQualityOptions(serverDefault: ReefQuality): readonly ReefQualityOption[] {
  const defaultLabel = REEF_QUALITY_LABELS[normalizeReefQuality(serverDefault)]
  return Object.freeze([
    Object.freeze({
      value: 'default',
      label: 'Server default',
      subtitle: `Currently ${defaultLabel}`,
      description: 'Follows the server REEF_DEFAULT_QUALITY setting.',
    }),
    Object.freeze({
      value: 'standard',
      label: 'Standard',
      subtitle: 'Fastest · Draco + WebP',
      description: 'Balanced 1.5× DPR cap with adaptive frame-rate scaling.',
    }),
    Object.freeze({
      value: 'medium',
      label: 'Medium',
      subtitle: '4K WebP · zero-decimation corals',
      description: '4K WebP live rock and full-detail corals at 1.5× DPR.',
    }),
    Object.freeze({
      value: 'max',
      label: 'Max',
      subtitle: '4K lossless · 2× Retina',
      description: 'Uncompressed 4K live rock, master corals, and full 2× Retina detail.',
    }),
  ])
}

export function describeReefQualitySummary(resolved: ResolvedReefQuality): string {
  const activeLabel = REEF_QUALITY_LABELS[resolved.quality]
  if (resolved.queryOverride) {
    return `Active: ${activeLabel} (overridden on this URL by ?reefQuality=${resolved.queryOverride}). Remove the query parameter to use your Settings choice.`
  }
  if (resolved.source === 'device') {
    return `Active: ${activeLabel} (saved on this device). Switching tiers reloads the 3D aquarium scene cleanly.`
  }
  return `Active: ${activeLabel} (following server default). Explicit choices are saved on this device and reload the 3D scene cleanly.`
}
