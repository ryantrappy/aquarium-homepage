import { describe, expect, it } from 'vitest'
import {
  buildZenCruiseStops,
  clampZenCruiseDwellSeconds,
  createZenAutoCruiseScheduler,
  getZenCruiseScenicStops,
  ZEN_AUTO_CRUISE_DEFAULTS,
  type ZenAutoCruiseContext,
} from './zen-auto-cruise'

function makeContext(overrides: Partial<ZenAutoCruiseContext> = {}): ZenAutoCruiseContext {
  return {
    serviceIds: ['svc-1', 'svc-2', 'svc-3'],
    habitatPreset: 'reef',
    paused: false,
    reducedMotion: false,
    zenMode: true,
    ...overrides,
  }
}

describe('Zen Mode Auto-Cruise scheduler (AQ-207)', () => {
  it('interleaves visible fish with habitat-aware scenic viewpoints without duplicates', () => {
    const stops = buildZenCruiseStops(['svc-1', 'svc-2', 'svc-1', 'svc-3'], 'reef')
    expect(stops.map(stop => stop.id)).toEqual([
      'fish:svc-1',
      'fish:svc-2',
      'focal:left-reef',
      'fish:svc-3',
      'focal:right-reef',
      'focal:sand-bed',
      'focal:overview',
    ])

    const rioStops = getZenCruiseScenicStops('rio-negro')
    expect(rioStops.map(stop => stop.label)).toEqual([
      'Igapó Buttress Roots',
      'Submerged Root Arch',
      'Hojarasca Leaf Floor',
      'Rio Negro Canopy',
    ])
  })

  it('falls back gracefully to scenic viewpoints when no fish are available', () => {
    const stops = buildZenCruiseStops([], 'reef')
    expect(stops).toHaveLength(4)
    expect(stops.every(stop => stop.kind === 'focal-area')).toBe(true)
  })

  it('clamps dwell duration strictly within the 20-30s ambient window', () => {
    expect(clampZenCruiseDwellSeconds(undefined)).toBe(ZEN_AUTO_CRUISE_DEFAULTS.DWELL_SECONDS)
    expect(clampZenCruiseDwellSeconds(5)).toBe(20)
    expect(clampZenCruiseDwellSeconds(25)).toBe(25)
    expect(clampZenCruiseDwellSeconds(90)).toBe(30)
  })

  it('cycles smoothly every 24 seconds without repeating the previous stop', () => {
    const scheduler = createZenAutoCruiseScheduler({ dwellSeconds: 24 })
    const ctx = makeContext()

    const started = scheduler.start(ctx)
    expect(started.active).toBe(true)
    expect(started.changed).toBe(true)
    expect(started.stop?.id).toBe('fish:svc-1')

    expect(scheduler.advance(12, ctx).changed).toBe(false)
    expect(scheduler.advance(11.9, ctx).changed).toBe(false)

    const second = scheduler.advance(0.2, ctx)
    expect(second.changed).toBe(true)
    expect(second.stop?.id).toBe('fish:svc-2')

    const third = scheduler.advance(24, ctx)
    expect(third.changed).toBe(true)
    expect(third.stop?.id).toBe('focal:left-reef')
  })

  it('freezes cleanly during Pause without advancing the dwell clock', () => {
    const scheduler = createZenAutoCruiseScheduler({ dwellSeconds: 20 })
    scheduler.start(makeContext())
    expect(scheduler.advance(15, makeContext()).changed).toBe(false)
    expect(scheduler.advance(25, makeContext({ paused: true })).changed).toBe(false)
    expect(scheduler.getSnapshot().elapsedInStopSeconds).toBeCloseTo(15, 5)
    expect(scheduler.advance(5, makeContext()).changed).toBe(true)
  })

  it('refuses to start and halts immediately under prefers-reduced-motion or leaving Zen mode', () => {
    const scheduler = createZenAutoCruiseScheduler()
    const denied = scheduler.start(makeContext({ reducedMotion: true }))
    expect(denied.active).toBe(false)

    scheduler.start(makeContext())
    const stoppedMotion = scheduler.advance(1, makeContext({ reducedMotion: true }))
    expect(stoppedMotion.active).toBe(false)
    expect(stoppedMotion.stoppedReason).toBe('reduced-motion')

    scheduler.start(makeContext())
    const stoppedZen = scheduler.advance(1, makeContext({ zenMode: false }))
    expect(stoppedZen.active).toBe(false)
    expect(stoppedZen.stoppedReason).toBe('zen-exit')
  })

  it('yields immediately on manual user input and advances immediately when a followed fish vanishes', () => {
    const scheduler = createZenAutoCruiseScheduler({ dwellSeconds: 24 })
    scheduler.start(makeContext())
    expect(scheduler.getSnapshot().currentStop?.id).toBe('fish:svc-1')

    // Followed fish disappears (e.g. eaten or removed)
    const recovered = scheduler.advance(1, makeContext({ serviceIds: ['svc-2', 'svc-3'] }))
    expect(recovered.active).toBe(true)
    expect(recovered.changed).toBe(true)
    expect(recovered.stop?.id).not.toBe('fish:svc-1')

    const yielded = scheduler.yieldToUser()
    expect(yielded.active).toBe(false)
    expect(yielded.stoppedReason).toBe('user-input')
    expect(scheduler.getSnapshot().lastStopReason).toBe('user-input')
  })
})
