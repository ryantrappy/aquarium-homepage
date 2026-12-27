import { describe, expect, it } from 'vitest'
import {
  NETWORK_PUMP_AUTO,
  NETWORK_PUMP_HIDDEN,
  networkPumpDisplay,
  type NetworkPumpDisplay,
  type NetworkPumpReading,
} from '../../lib/network-pump'
import {
  CALM_BASELINE_REEF_FLOW,
  REEF_FLOW_LIMITS,
  activePlumeParticleCount,
  clampReefFlowIntensity,
  computeTargetReefFlowIntensity,
  createReefFlowController,
  deriveReefFlowSnapshot,
  evaluatePowerheadPlumeParticle,
  evaluateReefCurrentAtPosition,
} from './wall-pump-flow'

const source = { id: 'lan', label: 'Home LAN' }

function makeFreshReading(ingressBytesPerSecond: number, egressBytesPerSecond: number): NetworkPumpReading {
  return {
    status: 'fresh',
    sourceId: source.id,
    label: source.label,
    unit: 'B/s',
    ingressBytesPerSecond,
    egressBytesPerSecond,
    observedAt: '2026-12-26T18:00:00Z',
    ageMs: 0,
  }
}

function makeDisplay(reading: NetworkPumpReading | undefined, paused = false, selection = NETWORK_PUMP_AUTO, enabled = true) {
  return networkPumpDisplay({ enabled, selection, sources: [source], reading }, paused)
}

describe('wall-pump reef flow coupling (AQ-172)', () => {
  it('returns calm baseline (1.0) with inactive plume for demo, hidden, stale, unavailable, warming-up, 0 B/s, paused, hidden-tab, and reduced-motion states', () => {
    const freshHeavy = makeDisplay(makeFreshReading(60_000_000, 60_000_000), false)!
    const cases: Array<[string, NetworkPumpDisplay | undefined, Parameters<typeof computeTargetReefFlowIntensity>[1]]> = [
      ['unauthenticated / demo (undefined)', undefined, undefined],
      ['Hidden selection', makeDisplay(makeFreshReading(10_000_000, 10_000_000), false, NETWORK_PUMP_HIDDEN), undefined],
      ['disabled private access', makeDisplay(makeFreshReading(10_000_000, 10_000_000), false, NETWORK_PUMP_AUTO, false), undefined],
      ['stale reading', makeDisplay({
        status: 'stale',
        sourceId: source.id,
        label: source.label,
        unit: 'B/s',
        ingressBytesPerSecond: 25_000_000,
        egressBytesPerSecond: 25_000_000,
        observedAt: '2026-12-26T17:50:00Z',
        ageMs: 600_000,
        message: 'Stale sample',
      }), undefined],
      ['unavailable reading', makeDisplay({
        status: 'unavailable',
        sourceId: source.id,
        unit: 'B/s',
        message: 'Offline',
      }), undefined],
      ['warming-up reading', makeDisplay({
        status: 'unavailable',
        sourceId: source.id,
        label: source.label,
        unit: 'B/s',
        message: 'Waiting for second counter sample',
      }), undefined],
      ['fresh 0 B/s reading', makeDisplay(makeFreshReading(0, 0)), undefined],
      ['paused display', makeDisplay(makeFreshReading(50_000_000, 50_000_000), true), undefined],
      ['paused flag', freshHeavy, { paused: true }],
      ['prefers-reduced-motion flag', freshHeavy, { reducedMotion: true }],
      ['hidden tab flag', freshHeavy, { hidden: true }],
    ]

    for (const [_label, display, flags] of cases) {
      const target = computeTargetReefFlowIntensity(display, flags)
      expect(target.plumeActive).toBe(false)
      expect(target.throughput01).toBe(0)
      expect(target.targetIntensity).toBe(REEF_FLOW_LIMITS.BASELINE_INTENSITY)
    }

    expect(CALM_BASELINE_REEF_FLOW.flowIntensity).toBe(1)
    expect(CALM_BASELINE_REEF_FLOW.coralAmplitudeScale).toBe(1)
    expect(CALM_BASELINE_REEF_FLOW.coralTempoScale).toBe(1)
    expect(CALM_BASELINE_REEF_FLOW.coralLeftwardLean).toBe(0)
    expect(CALM_BASELINE_REEF_FLOW.foodFlakeAdvectionX).toBe(0)
    expect(CALM_BASELINE_REEF_FLOW.foodPelletAdvectionX).toBe(0)
    expect(CALM_BASELINE_REEF_FLOW.moteAdvectionX).toBe(0)
    expect(CALM_BASELINE_REEF_FLOW.plumeVisibility).toBe(0)
    expect(CALM_BASELINE_REEF_FLOW.plumeSpeedScale).toBe(0)
  })

  it('scales monotonically with live ingress+egress throughput and strictly clamps flow and coral sway below the 1.75x safety margin', () => {
    const light = computeTargetReefFlowIntensity(makeDisplay(makeFreshReading(5_000, 5_000)))
    const medium = computeTargetReefFlowIntensity(makeDisplay(makeFreshReading(2_000_000, 1_000_000)))
    const heavy = computeTargetReefFlowIntensity(makeDisplay(makeFreshReading(80_000_000, 80_000_000)))
    const extreme = computeTargetReefFlowIntensity(makeDisplay(makeFreshReading(1e15, 1e15)))

    expect(light.plumeActive).toBe(true)
    expect(light.targetIntensity).toBeGreaterThan(REEF_FLOW_LIMITS.BASELINE_INTENSITY)
    expect(medium.targetIntensity).toBeGreaterThan(light.targetIntensity)
    expect(heavy.targetIntensity).toBeGreaterThan(medium.targetIntensity)
    expect(heavy.targetIntensity).toBeLessThanOrEqual(REEF_FLOW_LIMITS.MAX_INTENSITY)
    expect(extreme.targetIntensity).toBe(REEF_FLOW_LIMITS.MAX_INTENSITY)

    // Defense-in-depth clamping against malformed or out-of-range inputs.
    expect(clampReefFlowIntensity(Number.NaN)).toBe(REEF_FLOW_LIMITS.BASELINE_INTENSITY)
    expect(clampReefFlowIntensity(-50)).toBe(REEF_FLOW_LIMITS.BASELINE_INTENSITY)
    expect(clampReefFlowIntensity(999)).toBe(REEF_FLOW_LIMITS.MAX_INTENSITY)

    const forged = {
      ...makeDisplay(makeFreshReading(10_000, 0))!,
      dynamics: {
        ...makeDisplay(makeFreshReading(10_000, 0))!.dynamics,
        totalIntensity: 99,
      },
    }
    expect(computeTargetReefFlowIntensity(forged).targetIntensity).toBe(REEF_FLOW_LIMITS.MAX_INTENSITY)

    const maxSnap = deriveReefFlowSnapshot(999, 5, true)
    expect(maxSnap.flowIntensity).toBe(REEF_FLOW_LIMITS.MAX_INTENSITY)
    expect(maxSnap.coralAmplitudeScale).toBe(REEF_FLOW_LIMITS.MAX_CORAL_AMPLITUDE_SCALE)
    expect(maxSnap.coralTempoScale).toBe(REEF_FLOW_LIMITS.MAX_CORAL_TEMPO_SCALE)
    expect(maxSnap.coralLeftwardLean).toBe(REEF_FLOW_LIMITS.MAX_CORAL_LEFTWARD_LEAN)
    expect(maxSnap.plumeVisibility).toBe(1)

    // Verify worst-case coral surge travel stays strictly within reefFreshSwayMarginM (1.75x):
    // max lateral factor = (1.21 + lean) * 1.13 * ampScale < 1.75.
    const worstCaseLateralMultiplier = (1.21 + maxSnap.coralLeftwardLean) * 1.13 * maxSnap.coralAmplitudeScale
    expect(worstCaseLateralMultiplier).toBeLessThan(1.75)
  })

  it('smoothly ramps live flow, hides plume immediately on Hidden/degraded transitions, freezes on Pause, and resets on reduced motion', () => {
    const controller = createReefFlowController()
    const heavyDisplay = makeDisplay(makeFreshReading(90_000_000, 60_000_000), false)!

    controller.setDisplay(heavyDisplay)
    const afterOneTick = controller.step(1 / 60)
    expect(afterOneTick.plumeActive).toBe(true)
    expect(afterOneTick.flowIntensity).toBeGreaterThan(1)
    expect(afterOneTick.flowIntensity).toBeLessThan(REEF_FLOW_LIMITS.MAX_INTENSITY)

    // Ramp smoothly over ~2.5 seconds.
    let settled = afterOneTick
    for (let i = 0; i < 150; i++) {
      settled = controller.step(1 / 60)
    }
    expect(settled.flowIntensity).toBeGreaterThan(1.55)
    expect(settled.flowIntensity).toBeLessThanOrEqual(REEF_FLOW_LIMITS.MAX_INTENSITY)
    const phaseBeforePause = controller.getCoralPhaseOffset()
    const driftBeforePause = controller.getMoteDriftAccumX()
    expect(phaseBeforePause).toBeGreaterThan(0)
    expect(driftBeforePause).toBeLessThan(0)

    // Pause freezes intensity, accumulated phase, and mote drift bit-for-bit.
    const pausedDisplay = makeDisplay(makeFreshReading(90_000_000, 60_000_000), true)!
    controller.setDisplay(pausedDisplay)
    const frozen = controller.step(1.0, { paused: true })
    expect(frozen.flowIntensity).toBe(settled.flowIntensity)
    expect(frozen.plumeActive).toBe(true)
    expect(controller.getCoralPhaseOffset()).toBe(phaseBeforePause)
    expect(controller.getMoteDriftAccumX()).toBe(driftBeforePause)

    // Hidden tab also freezes cleanly without advancing phase or drift.
    const hiddenTab = controller.step(1.0, { hidden: true })
    expect(hiddenTab.flowIntensity).toBe(settled.flowIntensity)
    expect(controller.getCoralPhaseOffset()).toBe(phaseBeforePause)
    expect(controller.getMoteDriftAccumX()).toBe(driftBeforePause)

    // Switching to Hidden / demo (undefined) hides plume immediately and eases flow back to 1.0 when unpaused.
    controller.setDisplay(undefined)
    expect(controller.getSnapshot().plumeActive).toBe(false)
    expect(controller.getSnapshot().plumeVisibility).toBe(0)
    let relaxed = controller.getSnapshot()
    for (let i = 0; i < 240; i++) {
      relaxed = controller.step(1 / 60)
    }
    expect(relaxed.plumeActive).toBe(false)
    expect(relaxed.flowIntensity).toBeCloseTo(REEF_FLOW_LIMITS.BASELINE_INTENSITY, 2)
    expect(relaxed.coralAmplitudeScale).toBeCloseTo(1, 2)
    expect(relaxed.coralLeftwardLean).toBeCloseTo(0, 3)

    // prefers-reduced-motion snaps immediately to calm static baseline with zero phase/drift.
    controller.setDisplay(heavyDisplay)
    for (let i = 0; i < 60; i++) controller.step(1 / 60)
    expect(controller.getCoralPhaseOffset()).toBeGreaterThan(0)
    const reduced = controller.step(1 / 60, { reducedMotion: true })
    expect(reduced.plumeActive).toBe(false)
    expect(reduced.flowIntensity).toBe(REEF_FLOW_LIMITS.BASELINE_INTENSITY)
    expect(reduced.coralAmplitudeScale).toBe(1)
    expect(reduced.coralLeftwardLean).toBe(0)
    expect(controller.getCoralPhaseOffset()).toBe(0)
    expect(controller.getMoteDriftAccumX()).toBe(0)
  })

  it('keeps discharge plume particles inside submerged open water and expands them conically along +Z', () => {
    const active = deriveReefFlowSnapshot(1.65, 1, true)
    const bubbleCount = activePlumeParticleCount('bubble', active.throughput01, true)
    const moteCount = activePlumeParticleCount('mote', active.throughput01, true)
    expect(bubbleCount).toBe(REEF_FLOW_LIMITS.PLUME_BUBBLE_COUNT)
    expect(moteCount).toBe(REEF_FLOW_LIMITS.PLUME_MOTE_COUNT)
    expect(activePlumeParticleCount('bubble', 1, false)).toBe(0)
    expect(activePlumeParticleCount('bubble', 0, true)).toBe(REEF_FLOW_LIMITS.PLUME_MIN_ACTIVE_BUBBLES)

    for (const kind of ['bubble', 'mote'] as const) {
      const count = kind === 'bubble' ? bubbleCount : moteCount
      for (let i = 0; i < count; i++) {
        for (const phase of [0, 0.25, 0.5, 0.75]) {
          const sample = evaluatePowerheadPlumeParticle(i, count, kind, phase, active)
          expect(sample.z).toBeGreaterThanOrEqual(REEF_FLOW_LIMITS.PLUME_OUTLET_Z)
          // Never clips through rear glass (-0.49) or above water surface (+1.42).
          expect(sample.x).toBeGreaterThanOrEqual(REEF_FLOW_LIMITS.PLUME_MIN_LOCAL_X)
          expect(sample.x).toBeLessThanOrEqual(REEF_FLOW_LIMITS.PLUME_MAX_LOCAL_X)
          expect(sample.y).toBeGreaterThanOrEqual(REEF_FLOW_LIMITS.PLUME_MIN_LOCAL_Y)
          expect(sample.y).toBeLessThanOrEqual(REEF_FLOW_LIMITS.PLUME_MAX_LOCAL_Y)
          expect(sample.alpha).toBeGreaterThanOrEqual(0)
          expect(sample.alpha).toBeLessThanOrEqual(1)
          expect(sample.scale).toBeGreaterThan(0)
        }
      }
    }

    // Particle 0 advances strictly forward along +Z (tank left) over a short time step.
    const start = evaluatePowerheadPlumeParticle(0, bubbleCount, 'bubble', 0.0, active)
    const later = evaluatePowerheadPlumeParticle(0, bubbleCount, 'bubble', 0.2, active)
    expect(later.z).toBeGreaterThan(start.z)
  })

  it('evaluates stronger leftward advection in upper jet water than near the sand and zero at baseline', () => {
    const outlet = { x: 5.3, y: 1.9, z: -5.15 }
    expect(evaluateReefCurrentAtPosition({ x: 2.0, y: 1.8, z: -2.0 }, 'flake', CALM_BASELINE_REEF_FLOW, outlet)).toEqual({ x: 0, y: 0, z: 0 })

    const active = deriveReefFlowSnapshot(1.65, 1, true)
    const upperFlake = evaluateReefCurrentAtPosition({ x: 2.5, y: 1.8, z: -1.5 }, 'flake', active, outlet)
    const lowerFlake = evaluateReefCurrentAtPosition({ x: 2.5, y: -1.9, z: -1.5 }, 'flake', active, outlet)
    const upperPellet = evaluateReefCurrentAtPosition({ x: 2.5, y: 1.8, z: -1.5 }, 'pellet', active, outlet)

    expect(upperFlake.x).toBeLessThan(0)
    expect(Math.abs(upperFlake.x)).toBeGreaterThan(Math.abs(lowerFlake.x))
    expect(Math.abs(upperFlake.x)).toBeGreaterThan(Math.abs(upperPellet.x))
  })
})
