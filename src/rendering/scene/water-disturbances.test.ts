import { describe, expect, it } from 'vitest'
import { createFeedingController } from './feeding'
import { CALM_BASELINE_REEF_FLOW, createReefFlowController } from './wall-pump-flow'
import { networkPumpDisplay } from '../../lib/network-pump'
import {
  createWaterDisturbances, MAX_FLOOR_CAUSTIC_RATE, MAX_WATER_IMPULSES, WATER_IMPULSE_DURATION_SECONDS,
} from './water-disturbances'

describe('WebGPU water disturbances', () => {
  it('uses each pellet’s clamped entry coordinates and preserves legacy ring meshes by default', () => {
    const bounds = { min: { x: -4, y: -2.25, z: -4.6 }, max: { x: 4, y: 2.35, z: 2.8 } }
    const water = createWaterDisturbances()
    const feeding = createFeedingController(42)
    const options = { x: 8, z: -2.15, surfaceY: 2.85, pelletCount: 10, flakeCount: 8 }
    const crossings: number[] = []
    feeding.dropFood(bounds, { ...options, legacySurfaceRipples: false }, {
      maxAbsXAtDepth: () => 2,
      onPelletEntry(position, strength) {
        crossings.push(position.y)
        water.addPelletEntry(position, strength)
      },
    })

    const snapshot = feeding.getSnapshot()
    const pellets = snapshot.morsels.filter(morsel => morsel.kind === 'pellet')
    const entries = water.uniforms.entries.slice(0, water.uniforms.entryCount.value)
    expect(entries).toHaveLength(options.pelletCount)
    expect(crossings.every(y => y === options.surfaceY)).toBe(true)
    expect(entries.map(({ x, y }) => [x, y])).toEqual(pellets.map(({ position }) => [position.x, position.z]))
    expect(Math.max(...entries.map(({ x }) => x))).toBeLessThanOrEqual(2)
    expect(snapshot.ripples).toHaveLength(0)
    expect(snapshot.bubbles.length).toBeGreaterThan(0)

    const legacy = createFeedingController(42)
    legacy.dropFood(bounds, options)
    expect(legacy.getSnapshot().ripples).toHaveLength(4)
  })

  it('ages existing rings independently, prunes expired entries and bounds repeated pinches', () => {
    const water = createWaterDisturbances()
    const { entries, entryCount } = water.uniforms
    water.addPelletEntry({ x: 0, z: 1.3 }, 0.7)
    water.advance(0.5, CALM_BASELINE_REEF_FLOW)
    water.addPelletEntry({ x: 1, z: 2.4 }, 0.6)
    water.advance(WATER_IMPULSE_DURATION_SECONDS - 0.25, CALM_BASELINE_REEF_FLOW)
    expect(entryCount.value).toBe(1)
    expect(entries[0]!.toArray()).toEqual([1, 2.4, WATER_IMPULSE_DURATION_SECONDS - 0.25, 0.6])
    water.advance(0.3, CALM_BASELINE_REEF_FLOW)
    expect(entryCount.value).toBe(0)

    for (let x = 0; x < MAX_WATER_IMPULSES + 4; x++) water.addPelletEntry({ x, z: -2.15 }, 1)
    expect(entryCount.value).toBe(MAX_WATER_IMPULSES)
    expect(entries[0]!.x).toBe(4)
    expect(entries[MAX_WATER_IMPULSES - 1]!.x).toBe(MAX_WATER_IMPULSES + 3)
  })

  it('integrates a bounded flow-dependent caustic rate and eases the rear chop back to idle', () => {
    const flow = createReefFlowController()
    const water = createWaterDisturbances()
    const { time, shimmerTime, chop } = water.uniforms
    const outlet = { x: 3.4, z: -4.8 }
    const dt = 1 / 60
    const step = (count: number) => {
      for (let i = 0; i < count; i++) water.advance(dt, flow.step(dt), outlet)
    }

    step(60)
    expect(chop.value.toArray()).toEqual([outlet.x, outlet.z, 0, 0])
    expect(shimmerTime.value).toBe(time.value)
    const priorPhase = shimmerTime.value
    const source = { id: 'lan', label: 'Home LAN' }
    flow.setDisplay(networkPumpDisplay({
      enabled: true,
      selection: 'auto',
      sources: [source],
      reading: {
        ...source, sourceId: source.id, status: 'fresh', unit: 'B/s', observedAt: '2026-12-27T19:00:00Z', ageMs: 0,
        ingressBytesPerSecond: 90_000_000, egressBytesPerSecond: 85_000_000,
      },
    }, false))
    expect(shimmerTime.value).toBe(priorPhase)
    step(1)
    expect(chop.value.z).toBeGreaterThan(0)
    expect(chop.value.z).toBeLessThan(0.05)
    expect(shimmerTime.value - priorPhase).toBeGreaterThan(dt)
    expect(shimmerTime.value - priorPhase).toBeLessThan(dt * MAX_FLOOR_CAUSTIC_RATE)

    step(90)
    const drive = chop.value.z
    const phase = shimmerTime.value
    flow.setDisplay(undefined)
    expect(shimmerTime.value).toBe(phase)
    step(1)
    expect(chop.value.z).toBeLessThan(drive)
    expect(chop.value.z).toBeGreaterThan(drive * 0.9)
    step(330)
    expect(chop.value.z).toBe(0)
    const settledPhase = shimmerTime.value
    step(60)
    expect(shimmerTime.value - settledPhase).toBeCloseTo(1)
    expect(shimmerTime.value).toBeGreaterThan(time.value)
  })

  it('holds phase, ring age and chop on zero-delta redraws and clears disturbances for reduced motion', () => {
    const water = createWaterDisturbances()
    const { chop, entries, entryCount, shimmerTime, time } = water.uniforms
    water.addPelletEntry({ x: -1.37, z: -2.7 }, 0.8)
    water.advance(0.42, { throughput01: 0.75 }, { x: 2.7, z: -4.6 })
    const phase = shimmerTime.value

    water.advance(0, CALM_BASELINE_REEF_FLOW)
    expect(entries[0]!.toArray()).toEqual([-1.37, -2.7, 0.42, 0.8])
    expect(chop.value.z).toBe(0.75)
    expect(shimmerTime.value).toBe(phase)

    water.reduceMotion()
    expect(shimmerTime.value).toBe(phase)
    expect(time.value).toBe(0.42)
    expect(chop.value.z).toBe(0)
    expect(entryCount.value).toBe(0)
    water.advance(1 / 60, CALM_BASELINE_REEF_FLOW)
    expect(entryCount.value).toBe(0)
    expect(shimmerTime.value).toBeCloseTo(phase + 1 / 60)
  })
})
