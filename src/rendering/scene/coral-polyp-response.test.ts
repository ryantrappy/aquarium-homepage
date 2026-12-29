import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  CORAL_POLYP_LIMITS,
  createCoralPolypResponseController,
  evaluateCoralFeedingTarget,
  evaluateLPSPolypExtension,
  evaluateNightSweeperMask,
} from './coral-polyp-response'
import {
  createWebGPUCoralPolypUniforms,
  writeWebGPUCoralPolypUniforms,
} from './webgpu-motion'
import { expandZoanthids } from './zoanthids'

describe('AQ-198 diurnal Actinic Night and feeding coral polyp response', () => {
  it('stays bit-identically zero in resting Daylight with no active food', () => {
    const ctrl = createCoralPolypResponseController()
    for (let i = 0; i < 60; i++) {
      const s = ctrl.step(1 / 60, { actinicWeight: 0, morsels: [] })
      expect(s).toEqual({
        nightMotion: 0,
        nightFluoro: 0,
        feedingPuff: 0,
        feedingSway: 0,
        feedingBiasX: 0,
      })
    }
    expect(evaluateLPSPolypExtension(0.9, 0.42, 0, 0, true)).toBe(0)
    expect(evaluateLPSPolypExtension(0.01, 0.42, 1, 1, true)).toBe(0)
  })

  it('smoothly ramps Actinic Night fluorescence and sweeper/closure motion, freezes on Pause, and dampens under reduced motion', () => {
    const ctrl = createCoralPolypResponseController()
    const first = ctrl.step(1 / 60, { actinicWeight: 1, morsels: [] })
    expect(first.nightFluoro).toBeGreaterThan(0)
    expect(first.nightFluoro).toBeLessThan(0.05)
    expect(first.nightMotion).toBeCloseTo(first.nightFluoro, 5)

    for (let i = 0; i < 300; i++) {
      ctrl.step(1 / 60, { actinicWeight: 1, morsels: [] })
    }
    const night = { ...ctrl.getState() }
    expect(night.nightFluoro).toBeGreaterThan(0.95)
    expect(night.nightMotion).toBeGreaterThan(0.95)

    // Pause freezes state bit-identically even if lighting changes.
    ctrl.step(0.5, { paused: true, actinicWeight: 0, morsels: [] })
    expect(ctrl.getState()).toEqual(night)

    // Reduced motion keeps nightFluoro legible while dampening vertex nightMotion.
    for (let i = 0; i < 360; i++) {
      ctrl.step(1 / 60, { reducedMotion: true, actinicWeight: 1, morsels: [] })
    }
    expect(ctrl.getState().nightFluoro).toBeGreaterThan(0.95)
    expect(ctrl.getState().nightMotion).toBeCloseTo(CORAL_POLYP_LIMITS.REDUCED_MOTION_VERTEX_SCALE, 2)

    // Returning to Daylight snaps back cleanly to exact 0.
    for (let i = 0; i < 600; i++) {
      ctrl.step(1 / 60, { actinicWeight: 0, morsels: [] })
    }
    expect(ctrl.getState().nightFluoro).toBe(0)
    expect(ctrl.getState().nightMotion).toBe(0)
  })

  it('triggers temporary LPS feeding puff, sway boost, and directional centroid bias on active food and decays smoothly', () => {
    const ctrl = createCoralPolypResponseController()
    const planktonCloud = Array.from({ length: 8 }, (_, i) => ({
      kind: 'plankton' as const,
      phase: 'falling' as const,
      position: { x: 1.6 + i * 0.05, y: -0.2, z: 0.2 },
    }))
    const target = evaluateCoralFeedingTarget(planktonCloud)
    expect(target.intensity).toBeGreaterThan(0.85)
    expect(target.biasX).toBeGreaterThan(0.4)

    for (let i = 0; i < 120; i++) {
      ctrl.step(1 / 60, { actinicWeight: 0, morsels: planktonCloud })
    }
    const fed = { ...ctrl.getState() }
    expect(fed.feedingPuff).toBeGreaterThan(0.8)
    expect(fed.feedingSway).toBeGreaterThan(0.8)
    expect(fed.feedingBiasX).toBeGreaterThan(0.35)

    // After food clears, response decays smoothly back to exact 0.
    for (let i = 0; i < 1600; i++) {
      ctrl.step(1 / 60, { actinicWeight: 0, morsels: [] })
    }
    expect(ctrl.getState().feedingPuff).toBe(0)
    expect(ctrl.getState().feedingSway).toBe(0)
    expect(ctrl.getState().feedingBiasX).toBe(0)
  })

  it('selects a sparse subset of strands for nocturnal sweepers within bounded local limits', () => {
    let activeCount = 0
    for (let i = 0; i < 200; i++) {
      const m = evaluateNightSweeperMask(i / 200)
      expect(m).toBeGreaterThanOrEqual(0)
      expect(m).toBeLessThanOrEqual(1)
      if (m > 0.2) activeCount++
    }
    expect(activeCount).toBeGreaterThan(15)
    expect(activeCount).toBeLessThan(80)

    // Bounded elongation on a sweeper tip vs zero on a non-sweeper with allowSweepers=false.
    const ext = evaluateLPSPolypExtension(1.0, 0.5, 1, 1, true)
    expect(ext).toBeLessThanOrEqual(
      CORAL_POLYP_LIMITS.MAX_SWEEPER_REACH_LOCAL + CORAL_POLYP_LIMITS.MAX_FEEDING_PUFF_LOCAL + 1e-6,
    )
    const bubblePuffOnly = evaluateLPSPolypExtension(1.0, 0.5, 1, 0, false)
    expect(bubblePuffOnly).toBe(0)
  })

  it('sanitizes WebGPU coral polyp uniforms cleanly and attaches polypClose attribute on WebGPU zoanthids', () => {
    const uniforms = createWebGPUCoralPolypUniforms()
    writeWebGPUCoralPolypUniforms(uniforms, {
      nightMotion: 5,
      nightFluoro: Number.NaN,
      feedingPuff: -2,
      feedingSway: 0.65,
      feedingBiasX: -9,
    })
    expect(uniforms.nightMotion.value).toBe(1)
    expect(uniforms.nightFluoro.value).toBe(0)
    expect(uniforms.feedingPuff.value).toBe(0)
    expect(uniforms.feedingSway.value).toBe(0.65)
    expect(uniforms.feedingBiasX.value).toBe(-1)

    // Synthetic single-polyp zoanthid source verifying WebGPU growZoanthids attaches polypClose.
    const geo = new THREE.BufferGeometry()
    const positions: number[] = []
    const uv1s: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    // Root ring (w = 0.01) & disc ring (w = 0.32) sharing phase = 0.25.
    const rings = [
      { y: 0, r: 0.012, w: 0.01 },
      { y: 0.025, r: 0.018, w: 0.32 },
    ]
    for (const ring of rings) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2
        positions.push(Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r)
        uv1s.push(ring.w, 0.25)
        colors.push(0.4, 0.7, 0.3)
      }
    }
    indices.push(0, 1, 4, 1, 5, 4)
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1s, 2))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)

    const grown = expandZoanthids(geo, true, true)
    expect(grown).toBeDefined()
    const closeAttr = grown!.getAttribute('polypClose')
    expect(closeAttr).toBeDefined()
    expect(closeAttr.itemSize).toBe(3)
    // Basal stalk vertices stay anchored (0 offset), while lashes have non-zero inward cupping offsets.
    let zeroCount = 0
    let nonzeroCount = 0
    for (let i = 0; i < closeAttr.count; i++) {
      const mag = Math.hypot(closeAttr.getX(i), closeAttr.getY(i), closeAttr.getZ(i))
      expect(Number.isFinite(mag)).toBe(true)
      if (mag === 0) zeroCount++
      else nonzeroCount++
    }
    expect(zeroCount).toBeGreaterThan(0)
    expect(nonzeroCount).toBeGreaterThan(0)
    geo.dispose()
    grown!.dispose()
  })
})
