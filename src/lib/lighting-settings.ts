/**
 * Programmable reef LED photoperiod settings and diurnal interpolation helpers (AQ-171).
 * Client-only preference stored in localStorage with optional `?lighting=` query override;
 * read inside `useEffect` in React routes so SSR HTML and initial client hydration agree.
 */

export type LightingMode = 'daylight' | 'sunset' | 'actinic' | 'auto'
export type WeatherMode = 'off' | 'clouds' | 'rain'

export const DEFAULT_LIGHTING_MODE: LightingMode = 'daylight'
export const DEFAULT_WEATHER_MODE: WeatherMode = 'off'
export const LIGHTING_MODE_STORAGE_KEY = 'reef-control:lighting-mode'
export const LIGHTING_MODE_QUERY_PARAM = 'lighting'
export const DEFAULT_WEATHER_MODE_ENABLED = false
export const WEATHER_MODE_STORAGE_KEY = 'reef-control:weather-mode'
export const WEATHER_MODE_QUERY_PARAM = 'weather'
export const AUTO_PHOTOPERIOD_SAMPLE_INTERVAL_MS = 15_000

export type WeatherModeOption = Readonly<{
  value: WeatherMode
  label: string
  description: string
}>

export const WEATHER_MODE_OPTIONS: readonly WeatherModeOption[] = Object.freeze([
  {
    value: 'off',
    label: 'Off',
    description: 'Steady calm water surface and unobstructed overhead lighting.',
  },
  {
    value: 'clouds',
    label: 'Passing clouds',
    description: 'Gently sweeps soft cumulus cloud shadows across daytime Auto photoperiod on WebGPU.',
  },
  {
    value: 'rain',
    label: 'Tropical shower',
    description: 'Drops glistening concentric raindrop ripples across the water surface with shimmering floor caustics and soft rain audio on WebGPU.',
  },
])

export type LightingModeOption = Readonly<{
  value: LightingMode
  label: string
  description: string
}>

export const LIGHTING_MODE_OPTIONS: readonly LightingModeOption[] = Object.freeze([
  {
    value: 'daylight',
    label: 'Daylight',
    description: 'Crisp 16,000 K reef daylight overhead.',
  },
  {
    value: 'sunset',
    label: 'Sunset',
    description: 'Warm golden-amber reef dusk over deep sapphire shadows.',
  },
  {
    value: 'actinic',
    label: 'Actinic Night',
    description: 'Deep 450 nm royal-blue night light revealing vivid coral fluorescence.',
  },
  {
    value: 'auto',
    label: 'Auto (local time)',
    description: 'Smoothly follows your local clock from dawn through daylight, sunset, and actinic night.',
  },
])

export type PhotoperiodWeights = Readonly<{
  daylight: number
  sunset: number
  actinic: number
}>

const VALID_LIGHTING_MODES = new Set<LightingMode>(['daylight', 'sunset', 'actinic', 'auto'])

export function isLightingMode(value: unknown): value is LightingMode {
  return typeof value === 'string' && VALID_LIGHTING_MODES.has(value as LightingMode)
}

export function normalizeLightingMode(value: unknown): LightingMode {
  if (typeof value !== 'string') return DEFAULT_LIGHTING_MODE
  const normalized = value.trim().toLowerCase()
  return isLightingMode(normalized) ? normalized : DEFAULT_LIGHTING_MODE
}

/**
 * Parses an optional `?lighting=daylight|sunset|actinic|auto` URL override.
 * Returns `undefined` when absent or invalid so persisted storage can apply.
 */
export function parseLightingModeOverride(search?: string): LightingMode | undefined {
  const rawSearch = search !== undefined
    ? search
    : typeof window !== 'undefined'
      ? window.location.search
      : ''
  if (!rawSearch) return undefined
  try {
    const raw = new URLSearchParams(rawSearch).get(LIGHTING_MODE_QUERY_PARAM)
    if (raw === null) return undefined
    const normalized = raw.trim().toLowerCase()
    return isLightingMode(normalized) ? normalized : undefined
  } catch {
    return undefined
  }
}

export function readLightingMode(storage?: Pick<Storage, 'getItem'>): LightingMode {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return DEFAULT_LIGHTING_MODE
    return normalizeLightingMode(store.getItem(LIGHTING_MODE_STORAGE_KEY))
  } catch {
    return DEFAULT_LIGHTING_MODE
  }
}

export function writeLightingMode(mode: LightingMode, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return
    store.setItem(LIGHTING_MODE_STORAGE_KEY, normalizeLightingMode(mode))
  } catch {
    // Private-mode / disabled storage must not break the settings modal.
  }
}

/**
 * Resolves the initial client lighting mode: explicit `?lighting=` URL override wins
 * over saved localStorage preference, falling back to `daylight`.
 */
export function resolveInitialLightingMode(
  search?: string,
  storage?: Pick<Storage, 'getItem'>,
): LightingMode {
  return parseLightingModeOverride(search) ?? readLightingMode(storage)
}

export function normalizeWeatherMode(value: unknown): WeatherMode {
  if (value === true) return 'clouds'
  if (typeof value !== 'string') return DEFAULT_WEATHER_MODE
  const normalized = value.trim().toLowerCase()
  if (normalized === 'rain' || normalized === 'shower' || normalized === 'storm') return 'rain'
  if (normalized === 'clouds' || normalized === 'on' || normalized === 'true' || normalized === '1') return 'clouds'
  return 'off'
}

export function describeWeatherMode(mode: WeatherMode): string {
  const normalized = normalizeWeatherMode(mode)
  return WEATHER_MODE_OPTIONS.find(option => option.value === normalized)?.description
    ?? WEATHER_MODE_OPTIONS[0]!.description
}

export function parseWeatherModePresetOverride(search?: string): WeatherMode | undefined {
  const rawSearch = search !== undefined
    ? search
    : typeof window !== 'undefined'
      ? window.location.search
      : ''
  if (!rawSearch) return undefined
  try {
    const raw = new URLSearchParams(rawSearch).get(WEATHER_MODE_QUERY_PARAM)
    if (raw === null) return undefined
    const normalized = raw.trim().toLowerCase()
    if (normalized === 'rain' || normalized === 'shower' || normalized === 'storm') return 'rain'
    if (normalized === '1' || normalized === 'true' || normalized === 'on' || normalized === 'clouds') return 'clouds'
    if (normalized === '0' || normalized === 'false' || normalized === 'off') return 'off'
    return undefined
  } catch {
    return undefined
  }
}

export function readWeatherMode(storage?: Pick<Storage, 'getItem'>): WeatherMode {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return DEFAULT_WEATHER_MODE
    return normalizeWeatherMode(store.getItem(WEATHER_MODE_STORAGE_KEY))
  } catch {
    return DEFAULT_WEATHER_MODE
  }
}

export function writeWeatherMode(mode: WeatherMode, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return
    store.setItem(WEATHER_MODE_STORAGE_KEY, normalizeWeatherMode(mode))
  } catch {
    // Private-mode / disabled storage must not break the settings modal.
  }
}

export function resolveInitialWeatherMode(
  search?: string,
  storage?: Pick<Storage, 'getItem'>,
): WeatherMode {
  return parseWeatherModePresetOverride(search) ?? readWeatherMode(storage)
}

/**
 * Parses an optional `?weather=on|off|clouds|rain|1|0|true|false` URL override for
 * Weather Mode (AQ-200 / AQ-234).
 */
export function parseWeatherModeOverride(search?: string): boolean | undefined {
  const preset = parseWeatherModePresetOverride(search)
  if (preset === undefined) return undefined
  return preset !== 'off'
}

export function readWeatherModeEnabled(storage?: Pick<Storage, 'getItem'>): boolean {
  return readWeatherMode(storage) !== 'off'
}

export function writeWeatherModeEnabled(enabled: boolean, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!store) return
    store.setItem(WEATHER_MODE_STORAGE_KEY, enabled ? 'true' : 'false')
  } catch {
    // Private-mode / disabled storage must not break the settings modal.
  }
}

export function resolveInitialWeatherModeEnabled(
  search?: string,
  storage?: Pick<Storage, 'getItem'>,
): boolean {
  return parseWeatherModeOverride(search) ?? readWeatherModeEnabled(storage)
}

export function describeLightingMode(mode: LightingMode): string {
  const normalized = normalizeLightingMode(mode)
  return LIGHTING_MODE_OPTIONS.find(option => option.value === normalized)?.description
    ?? LIGHTING_MODE_OPTIONS[0]!.description
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * Resolves fractional local wall-clock hour in `[0, 24)` from a `Date` or numeric hour.
 * Non-finite numbers and invalid dates fail safely to `12` (midday daylight).
 */
export function resolveLocalHour(dateOrHour?: Date | number): number {
  if (typeof dateOrHour === 'number') {
    if (!Number.isFinite(dateOrHour)) return 12
    const wrapped = dateOrHour % 24
    return wrapped < 0 ? wrapped + 24 : wrapped
  }
  const date = dateOrHour ?? new Date()
  if (Number.isNaN(date.getTime())) return 12
  return (
    date.getHours()
    + date.getMinutes() / 60
    + date.getSeconds() / 3600
    + date.getMilliseconds() / 3_600_000
  )
}

/**
 * Evaluates normalized, C1-continuous photoperiod blend weights (`daylight + sunset + actinic === 1`):
 * - Fixed modes return pure one-hot weights (preserving `daylight` identically at `{1, 0, 0}`).
 * - `auto` smoothly follows local time:
 *   - `20:00–06:00`: Actinic Night
 *   - `06:00–07:00`: Actinic -> Dawn (warm golden-blue ramp)
 *   - `07:00–08:00`: Dawn -> Daylight
 *   - `08:00–17:00`: Daylight (16,000 K midday reef)
 *   - `17:00–18:30`: Daylight -> Sunset (golden-amber dusk peak)
 *   - `18:30–20:00`: Sunset -> Actinic Night
 */
export function resolvePhotoperiodWeights(
  mode: LightingMode,
  dateOrHour?: Date | number,
): PhotoperiodWeights {
  const normalized = normalizeLightingMode(mode)
  if (normalized === 'daylight') return { daylight: 1, sunset: 0, actinic: 0 }
  if (normalized === 'sunset') return { daylight: 0, sunset: 1, actinic: 0 }
  if (normalized === 'actinic') return { daylight: 0, sunset: 0, actinic: 1 }

  const hour = resolveLocalHour(dateOrHour)
  if (hour < 6 || hour >= 20) {
    return { daylight: 0, sunset: 0, actinic: 1 }
  }
  if (hour < 7) {
    const s = smoothstep(6, 7, hour)
    return { daylight: 0, sunset: s, actinic: 1 - s }
  }
  if (hour < 8) {
    const s = smoothstep(7, 8, hour)
    return { daylight: s, sunset: 1 - s, actinic: 0 }
  }
  if (hour < 17) {
    return { daylight: 1, sunset: 0, actinic: 0 }
  }
  if (hour < 18.5) {
    const s = smoothstep(17, 18.5, hour)
    return { daylight: 1 - s, sunset: s, actinic: 0 }
  }
  const s = smoothstep(18.5, 20, hour)
  return { daylight: 0, sunset: 1 - s, actinic: s }
}

export function normalizePhotoperiodWeights(weights: PhotoperiodWeights): PhotoperiodWeights {
  const d = Number.isFinite(weights.daylight) ? Math.max(0, weights.daylight) : 0
  const s = Number.isFinite(weights.sunset) ? Math.max(0, weights.sunset) : 0
  const a = Number.isFinite(weights.actinic) ? Math.max(0, weights.actinic) : 0
  const total = d + s + a
  if (total <= 1e-9) return { daylight: 1, sunset: 0, actinic: 0 }
  return {
    daylight: d / total,
    sunset: s / total,
    actinic: a / total,
  }
}

export function photoperiodWeightsDistance(a: PhotoperiodWeights, b: PhotoperiodWeights): number {
  return Math.max(
    Math.abs(a.daylight - b.daylight),
    Math.abs(a.sunset - b.sunset),
    Math.abs(a.actinic - b.actinic),
  )
}

/**
 * Exponentially damps live photoperiod weights toward `target` with exact convergence.
 * Snaps immediately when `dtSeconds <= 0` or `tauSeconds <= 0` (used for Pause / reduced motion).
 */
export function dampPhotoperiodWeights(
  current: PhotoperiodWeights,
  target: PhotoperiodWeights,
  dtSeconds: number,
  tauSeconds = 0.45,
): PhotoperiodWeights {
  const cleanTarget = normalizePhotoperiodWeights(target)
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || !Number.isFinite(tauSeconds) || tauSeconds <= 0) {
    return cleanTarget
  }
  if (photoperiodWeightsDistance(current, cleanTarget) <= 1e-4) {
    return cleanTarget
  }
  const alpha = 1 - Math.exp(-dtSeconds / tauSeconds)
  const next = normalizePhotoperiodWeights({
    daylight: current.daylight + (cleanTarget.daylight - current.daylight) * alpha,
    sunset: current.sunset + (cleanTarget.sunset - current.sunset) * alpha,
    actinic: current.actinic + (cleanTarget.actinic - current.actinic) * alpha,
  })
  return photoperiodWeightsDistance(next, cleanTarget) <= 1e-4 ? cleanTarget : next
}

export function describePhotoperiodPhase(weights: PhotoperiodWeights): string {
  const w = normalizePhotoperiodWeights(weights)
  if (w.daylight >= 0.92) return 'Daylight'
  if (w.sunset >= 0.92) return 'Sunset'
  if (w.actinic >= 0.92) return 'Actinic Night'
  if (w.daylight > 0 && w.sunset > 0) return 'Daylight / Sunset transition'
  if (w.actinic > 0 && w.sunset > 0) return 'Sunset / Actinic transition'
  return 'Transitional'
}
