import type { HabitatPreset } from '../../lib/habitat-preset'
import type { FocalAreaId } from './camera-zoom'

/**
 * Pure TypeScript scheduler for Zen Mode Auto-Cruise ambient camera tours (AQ-207).
 *
 * Cycles calmly every 20-30 seconds (default 24 s) between live Follow-Cam on
 * visible inhabitants and crisp front-on scenic focal viewpoints while yielding
 * immediately on manual zoom, drag, click, or keyboard input, freezing cleanly
 * on Pause, and disabling automatic camera motion under prefers-reduced-motion.
 */

export const ZEN_AUTO_CRUISE_DEFAULTS = Object.freeze({
  DWELL_SECONDS: 24,
  MIN_DWELL_SECONDS: 20,
  MAX_DWELL_SECONDS: 30,
  FISH_PER_VIEWPOINT: 2,
})

export type ZenCruiseScenicStop = Readonly<{
  kind: 'focal-area'
  id: string
  areaId: FocalAreaId
  label: string
  subtitle: string
}>

export type ZenCruiseFishStop = Readonly<{
  kind: 'fish'
  id: string
  serviceId: string
}>

export type ZenAutoCruiseStop = ZenCruiseFishStop | ZenCruiseScenicStop

export type ZenAutoCruiseYieldReason =
  | 'manual-stop'
  | 'user-input'
  | 'zen-exit'
  | 'reduced-motion'

export type ZenAutoCruiseContext = Readonly<{
  serviceIds: readonly string[]
  habitatPreset: HabitatPreset
  paused: boolean
  reducedMotion: boolean
  zenMode: boolean
}>

export type ZenAutoCruiseSnapshot = Readonly<{
  active: boolean
  currentStop: ZenAutoCruiseStop | null
  elapsedInStopSeconds: number
  dwellSeconds: number
  stepIndex: number
  lastStopReason: ZenAutoCruiseYieldReason | null
}>

export type ZenAutoCruiseStepResult = Readonly<{
  active: boolean
  changed: boolean
  stop: ZenAutoCruiseStop | null
  stoppedReason: ZenAutoCruiseYieldReason | null
}>

const REEF_SCENIC_STOPS: readonly ZenCruiseScenicStop[] = Object.freeze([
  {
    kind: 'focal-area',
    id: 'focal:left-reef',
    areaId: 'left-reef',
    label: 'Left Reef Crest',
    subtitle: 'Branching Acropora, torch & rose anemone',
  },
  {
    kind: 'focal-area',
    id: 'focal:right-reef',
    areaId: 'right-reef',
    label: 'Right Reef Terrace',
    subtitle: 'Scroll plates, branching crests & moray ledge',
  },
  {
    kind: 'focal-area',
    id: 'focal:sand-bed',
    areaId: 'sand-bed',
    label: 'Sand Bed & Arch',
    subtitle: 'Aragonite channel, Tridacna clam & reef floor',
  },
  {
    kind: 'focal-area',
    id: 'focal:overview',
    areaId: 'overview',
    label: 'Full Reef Panorama',
    subtitle: 'Complete front-on reef habitat',
  },
])

const RIO_NEGRO_SCENIC_STOPS: readonly ZenCruiseScenicStop[] = Object.freeze([
  {
    kind: 'focal-area',
    id: 'focal:left-reef',
    areaId: 'left-reef',
    label: 'Igapó Buttress Roots',
    subtitle: 'Flooded-forest snags & shadowed canopy cover',
  },
  {
    kind: 'focal-area',
    id: 'focal:right-reef',
    areaId: 'right-reef',
    label: 'Submerged Root Arch',
    subtitle: 'Tangled Amazonian driftwood & blackwater shafts',
  },
  {
    kind: 'focal-area',
    id: 'focal:sand-bed',
    areaId: 'sand-bed',
    label: 'Hojarasca Leaf Floor',
    subtitle: 'Catappa leaf litter, seed pods & silica sand',
  },
  {
    kind: 'focal-area',
    id: 'focal:overview',
    areaId: 'overview',
    label: 'Rio Negro Canopy',
    subtitle: 'Full flooded-forest blackwater margin',
  },
])

export function getZenCruiseScenicStops(habitatPreset: HabitatPreset): readonly ZenCruiseScenicStop[] {
  return habitatPreset === 'rio-negro' ? RIO_NEGRO_SCENIC_STOPS : REEF_SCENIC_STOPS
}

/**
 * Builds an interleaved tour sequence combining visible inhabitants and scenic
 * habitat viewpoints without duplicate consecutive entries.
 */
export function buildZenCruiseStops(
  serviceIds: readonly string[],
  habitatPreset: HabitatPreset = 'reef',
  fishPerViewpoint = ZEN_AUTO_CRUISE_DEFAULTS.FISH_PER_VIEWPOINT,
): readonly ZenAutoCruiseStop[] {
  const uniqueFish: string[] = []
  const seen = new Set<string>()
  for (const id of serviceIds) {
    if (typeof id !== 'string' || !id || seen.has(id)) continue
    seen.add(id)
    uniqueFish.push(id)
  }

  const scenic = getZenCruiseScenicStops(habitatPreset)
  if (uniqueFish.length === 0) return scenic

  const cadence = Math.max(1, Math.floor(fishPerViewpoint))
  const result: ZenAutoCruiseStop[] = []
  let scenicIdx = 0

  for (let i = 0; i < uniqueFish.length; i++) {
    const serviceId = uniqueFish[i]!
    result.push({ kind: 'fish', id: `fish:${serviceId}`, serviceId })
    if ((i + 1) % cadence === 0 || i === uniqueFish.length - 1) {
      result.push(scenic[scenicIdx % scenic.length]!)
      scenicIdx += 1
    }
  }

  // Ensure remaining scenic viewpoints appear in the cycle if there were few fish.
  while (scenicIdx < scenic.length) {
    result.push(scenic[scenicIdx]!)
    scenicIdx += 1
  }

  return result
}

export function clampZenCruiseDwellSeconds(seconds?: number): number {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) {
    return ZEN_AUTO_CRUISE_DEFAULTS.DWELL_SECONDS
  }
  return Math.min(
    ZEN_AUTO_CRUISE_DEFAULTS.MAX_DWELL_SECONDS,
    Math.max(ZEN_AUTO_CRUISE_DEFAULTS.MIN_DWELL_SECONDS, seconds),
  )
}

export type ZenAutoCruiseScheduler = {
  start(context: ZenAutoCruiseContext): ZenAutoCruiseStepResult
  stop(reason?: ZenAutoCruiseYieldReason): ZenAutoCruiseStepResult
  yieldToUser(): ZenAutoCruiseStepResult
  advance(dtSeconds: number, context: ZenAutoCruiseContext): ZenAutoCruiseStepResult
  skipCurrent(context: ZenAutoCruiseContext): ZenAutoCruiseStepResult
  getSnapshot(): ZenAutoCruiseSnapshot
}

export function createZenAutoCruiseScheduler(options: { dwellSeconds?: number } = {}): ZenAutoCruiseScheduler {
  const dwellSeconds = clampZenCruiseDwellSeconds(options.dwellSeconds)
  let active = false
  let currentStop: ZenAutoCruiseStop | null = null
  let elapsedInStopSeconds = 0
  let stepIndex = 0
  let lastStopReason: ZenAutoCruiseYieldReason | null = null

  function pickStop(
    stops: readonly ZenAutoCruiseStop[],
    preferredIndex: number,
    avoidId?: string,
  ): { stop: ZenAutoCruiseStop; index: number } | null {
    if (stops.length === 0) return null
    const startIdx = ((preferredIndex % stops.length) + stops.length) % stops.length
    if (stops.length === 1) return { stop: stops[0]!, index: 0 }
    for (let offset = 0; offset < stops.length; offset++) {
      const idx = (startIdx + offset) % stops.length
      const candidate = stops[idx]!
      if (candidate.id !== avoidId) return { stop: candidate, index: idx }
    }
    return { stop: stops[startIdx]!, index: startIdx }
  }

  function deactivate(reason: ZenAutoCruiseYieldReason): ZenAutoCruiseStepResult {
    const wasActive = active
    active = false
    currentStop = null
    elapsedInStopSeconds = 0
    lastStopReason = reason
    return {
      active: false,
      changed: wasActive,
      stop: null,
      stoppedReason: wasActive ? reason : null,
    }
  }

  return {
    start(context) {
      if (!context.zenMode) return deactivate('zen-exit')
      if (context.reducedMotion) return deactivate('reduced-motion')
      const stops = buildZenCruiseStops(context.serviceIds, context.habitatPreset)
      const picked = pickStop(stops, 0)
      if (!picked) return deactivate('manual-stop')
      active = true
      stepIndex = picked.index
      currentStop = picked.stop
      elapsedInStopSeconds = 0
      lastStopReason = null
      return { active: true, changed: true, stop: currentStop, stoppedReason: null }
    },

    stop(reason = 'manual-stop') {
      return deactivate(reason)
    },

    yieldToUser() {
      return deactivate('user-input')
    },

    advance(dtSeconds, context) {
      if (!active) {
        return { active: false, changed: false, stop: null, stoppedReason: null }
      }
      if (!context.zenMode) return deactivate('zen-exit')
      if (context.reducedMotion) return deactivate('reduced-motion')
      if (context.paused) {
        return { active: true, changed: false, stop: currentStop, stoppedReason: null }
      }

      const stops = buildZenCruiseStops(context.serviceIds, context.habitatPreset)
      if (stops.length === 0) return deactivate('manual-stop')

      // If the currently followed fish disappeared or was eaten, move immediately to the next stop.
      const currentStillValid = currentStop !== null && stops.some(candidate => candidate.id === currentStop!.id)
      if (!currentStillValid) {
        const picked = pickStop(stops, stepIndex + 1, currentStop?.id)
        if (!picked) return deactivate('manual-stop')
        stepIndex = picked.index
        currentStop = picked.stop
        elapsedInStopSeconds = 0
        return { active: true, changed: true, stop: currentStop, stoppedReason: null }
      }

      const safeDt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(dtSeconds, dwellSeconds) : 0
      elapsedInStopSeconds += safeDt
      if (elapsedInStopSeconds < dwellSeconds) {
        return { active: true, changed: false, stop: currentStop, stoppedReason: null }
      }

      const picked = pickStop(stops, stepIndex + 1, currentStop?.id)
      if (!picked) return deactivate('manual-stop')
      stepIndex = picked.index
      currentStop = picked.stop
      elapsedInStopSeconds = 0
      return { active: true, changed: true, stop: currentStop, stoppedReason: null }
    },

    skipCurrent(context) {
      if (!active) {
        return { active: false, changed: false, stop: null, stoppedReason: null }
      }
      if (!context.zenMode) return deactivate('zen-exit')
      if (context.reducedMotion) return deactivate('reduced-motion')
      const stops = buildZenCruiseStops(context.serviceIds, context.habitatPreset)
      const picked = pickStop(stops, stepIndex + 1, currentStop?.id)
      if (!picked) return deactivate('manual-stop')
      stepIndex = picked.index
      currentStop = picked.stop
      elapsedInStopSeconds = 0
      return { active: true, changed: true, stop: currentStop, stoppedReason: null }
    },

    getSnapshot() {
      return {
        active,
        currentStop,
        elapsedInStopSeconds,
        dwellSeconds,
        stepIndex,
        lastStopReason,
      }
    },
  }
}
