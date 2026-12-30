import { describe, expect, it } from 'vitest'
import type { RioNegroSandSiftActor } from './rio-negro-behaviors'
import {
  clampRioNegroServicePreferredPosition,
  evaluateRioNegroCompanionPreferredPosition,
  evaluateRioNegroWorldYRange,
  stepRioNegroSwimmerStrata,
  type RioNegroStratumSwimmer,
} from './rio-negro-runtime'

const SAMPLE_BOUNDS = {
  min: { x: -5.2, y: -2.4, z: -4.2 },
  max: { x: 5.2, y: 2.6, z: 2.2 },
} as const

describe('rio-negro-runtime', () => {
  it('maps surface, midwater, and benthic Rio Negro species into ordered vertical world-Y strata', () => {
    const surface = evaluateRioNegroWorldYRange('marbled-hatchetfish', SAMPLE_BOUNDS, 0.14)
    const midwater = evaluateRioNegroWorldYRange('heckel-discus', SAMPLE_BOUNDS, 0.22)
    const benthic = evaluateRioNegroWorldYRange('adolfos-cory', SAMPLE_BOUNDS, 0.14)

    expect(surface).toBeDefined()
    expect(midwater).toBeDefined()
    expect(benthic).toBeDefined()
    expect(surface![0]).toBeGreaterThan(benthic![1])
    expect(surface![1]).toBeLessThanOrEqual(SAMPLE_BOUNDS.max.y - 0.14)
    expect(benthic![0]).toBeGreaterThanOrEqual(SAMPLE_BOUNDS.min.y + 0.14)
    expect(midwater![0]).toBeLessThan(midwater![1])

    // Degenerate clearance exceeding water span fails closed with undefined
    expect(evaluateRioNegroWorldYRange('heckel-discus', SAMPLE_BOUNDS, 4.0)).toBeUndefined()
  })

  it('computes deterministic companion spawn coordinates respecting stratum depth and z bands', () => {
    const benthicRange = evaluateRioNegroWorldYRange('cupid-eartheater', SAMPLE_BOUNDS, 0.16)
    const { position: benthicPos, yawJitter } = evaluateRioNegroCompanionPreferredPosition({
      speciesId: 'cupid-eartheater',
      seedHash: 0x12345678,
      sectorBias: -0.4,
      bounds: SAMPLE_BOUNDS,
      worldYRange: benthicRange,
    })
    expect(benthicPos.y).toBeGreaterThanOrEqual(benthicRange![0])
    expect(benthicPos.y).toBeLessThanOrEqual(benthicRange![1])
    expect(benthicPos.z).toBeGreaterThanOrEqual(-1.25)
    expect(benthicPos.z).toBeLessThanOrEqual(0.45)
    expect(Math.abs(yawJitter)).toBeLessThanOrEqual(Math.PI * 0.5)

    const { position: grazerPos } = evaluateRioNegroCompanionPreferredPosition({
      speciesId: 'starlight-bristlenose',
      seedHash: 0x9abcdef0,
      sectorBias: 0.2,
      bounds: SAMPLE_BOUNDS,
      worldYRange: evaluateRioNegroWorldYRange('starlight-bristlenose', SAMPLE_BOUNDS, 0.14),
    })
    expect(grazerPos.z).toBeGreaterThanOrEqual(-1.85)
    expect(grazerPos.z).toBeLessThanOrEqual(-0.65)
  })

  it('clamps service fish preferred positions into their ecological depth band and blackwater corridor', () => {
    const clamped = clampRioNegroServicePreferredPosition(
      { x: 1.2, y: 2.5, z: -3.9 },
      [-2.1, -0.8],
    )
    expect(clamped).toEqual({ x: 1.2, y: -0.8, z: -2.2 })
    expect(clampRioNegroServicePreferredPosition(undefined, [-2.1, -0.8])).toBeUndefined()
    expect(clampRioNegroServicePreferredPosition({ x: 0, y: 1, z: 0 }, undefined)).toEqual({ x: 0, y: 1, z: 0 })
  })

  it('eases out-of-stratum swimmers and clamps future waypoints while preserving stopped fish and building actor snapshots', () => {
    const activeSwimmer: RioNegroStratumSwimmer = {
      service: { id: 'svc-cory' },
      presentationSpeciesId: 'adolfos-cory',
      motion: {
        position: { x: 0.2, y: 1.8, z: -0.4 },
        yaw: 0.4,
        speed: 0.5,
        clearance: 0.14,
        route: [
          { x: 0.0, y: 1.5, z: -0.4 }, // already passed (waypoint = 1)
          { x: 0.8, y: 2.1, z: -0.2 }, // future out-of-band waypoint
        ],
        waypoint: 1,
      },
    }
    const stoppedSwimmer: RioNegroStratumSwimmer = {
      service: { id: 'svc-hatchet' },
      presentationSpeciesId: 'marbled-hatchetfish',
      motion: {
        position: { x: -1.0, y: -1.8, z: -0.5 },
        yaw: 0,
        speed: 0,
        clearance: 0.14,
        route: [{ x: -1.0, y: -1.8, z: -0.5 }],
        waypoint: 0,
      },
    }
    const nonRnSwimmer: RioNegroStratumSwimmer = {
      service: { id: 'svc-reef' },
      motion: {
        position: { x: 0, y: 0, z: 0 },
        yaw: 0,
        speed: 0.2,
        clearance: 0.2,
        route: [],
        waypoint: 0,
      },
    }

    const actors: RioNegroSandSiftActor[] = []
    stepRioNegroSwimmerStrata(
      [activeSwimmer, stoppedSwimmer, nonRnSwimmer],
      [false, true, false],
      {
        bounds: SAMPLE_BOUNDS,
        dtSeconds: 0.1,
        narrow: false,
        contactFootprints: [],
        getRenderLength: () => 0.45,
      },
      actors,
    )

    const coryRange = evaluateRioNegroWorldYRange('adolfos-cory', SAMPLE_BOUNDS, 0.14)!
    // Active benthic fish gently eases downward toward its stratum, and its future waypoint clamps cleanly
    expect(activeSwimmer.motion.position.y).toBeLessThan(1.8)
    expect(activeSwimmer.motion.route[0]!.y).toBe(1.5)
    expect(activeSwimmer.motion.route[1]!.y).toBeCloseTo(coryRange[1], 5)

    // Stopped/focused fish is never displaced
    expect(stoppedSwimmer.motion.position.y).toBe(-1.8)

    // Only Rio Negro swimmers are recorded into actorsOut with valid sand heights
    expect(actors).toHaveLength(2)
    expect(actors[0]).toMatchObject({
      id: 'svc-cory',
      speciesId: 'adolfos-cory',
      renderLength: 0.45,
    })
    expect(Number.isFinite(actors[0]!.sandY)).toBe(true)
    expect(actors[1]).toMatchObject({
      id: 'svc-hatchet',
      speciesId: 'marbled-hatchetfish',
    })
  })
})
