import { describe, expect, it } from 'vitest'
import {
  createRainShowerController,
  evaluateRainOvercastModulation,
  RAIN_SHOWER_LIMITS,
} from './rain-shower'

describe('Tropical rain shower surface emitter (AQ-234)', () => {
  it('emits spatially distributed raindrop impacts across the water surface when enabled', () => {
    const controller = createRainShowerController()
    const collected = []
    for (let i = 0; i < 60; i++) {
      const res = controller.step({
        dtSeconds: 1 / 30,
        enabled: true,
        paused: false,
        reducedMotion: false,
        surfaceHalfWidthM: 4.2,
      })
      collected.push(...res.drops)
    }
    expect(collected.length).toBeGreaterThanOrEqual(12)
    expect(collected.length).toBeLessThanOrEqual(40)
    const xs = collected.map(d => d.x)
    const zs = collected.map(d => d.z)
    expect(Math.min(...xs)).toBeLessThan(-1.5)
    expect(Math.max(...xs)).toBeGreaterThan(1.5)
    expect(Math.min(...zs)).toBeGreaterThanOrEqual(RAIN_SHOWER_LIMITS.SURFACE_Z_MIN)
    expect(Math.max(...zs)).toBeLessThanOrEqual(RAIN_SHOWER_LIMITS.SURFACE_Z_MAX)
    for (const drop of collected) {
      expect(drop.strength).toBeGreaterThanOrEqual(RAIN_SHOWER_LIMITS.MIN_STRENGTH)
      expect(drop.strength).toBeLessThanOrEqual(RAIN_SHOWER_LIMITS.MAX_STRENGTH)
    }
  })

  it('freezes cleanly during Pause and disables immediately under prefers-reduced-motion', () => {
    const controller = createRainShowerController()
    for (let i = 0; i < 30; i++) {
      controller.step({ dtSeconds: 1 / 30, enabled: true, paused: false, reducedMotion: false })
    }
    const activeIntensity = controller.getIntensity()
    expect(activeIntensity).toBeGreaterThan(0.4)

    const pausedStep = controller.step({ dtSeconds: 0.2, enabled: true, paused: true, reducedMotion: false })
    expect(pausedStep.drops).toHaveLength(0)
    expect(pausedStep.intensity01).toBeCloseTo(activeIntensity, 5)

    const reducedStep = controller.step({ dtSeconds: 0.2, enabled: true, paused: false, reducedMotion: true })
    expect(reducedStep.drops).toHaveLength(0)
    expect(reducedStep.intensity01).toBe(0)
    expect(reducedStep.overcast.cloudCover).toBe(0)
  })

  it('returns clear overcast modulation at zero intensity and soft sky dimming + caustic boost at full intensity', () => {
    const clear = evaluateRainOvercastModulation(0, 10)
    expect(clear.cloudCover).toBe(0)
    expect(clear.keyScale).toBe(1)
    expect(clear.causticScale).toBe(1)

    const active = evaluateRainOvercastModulation(1, 10)
    expect(active.cloudCover).toBeGreaterThan(0.35)
    expect(active.keyScale).toBeLessThan(0.9)
    expect(active.causticScale).toBeGreaterThan(1)
  })
})
