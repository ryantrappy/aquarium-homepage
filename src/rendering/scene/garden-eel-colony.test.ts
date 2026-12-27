import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { FLAGTAIL_GROUPER_ID, SPOTTED_GARDEN_EEL_ID } from '../../lib/fish'
import { reefFreshContactFootprints } from './reef-fresh'
import {
  applyGardenEelProceduralOverlay,
  createGardenEelBurrowCollar,
  createGardenEelState,
  evaluateGardenEelPose,
  GARDEN_EEL_BURROW_SPACING_M,
  GARDEN_EEL_MIN_COLONY_SIZE,
  isBurrowClearOfFootprints,
  resolveGardenEelBurrowSites,
  resolveGardenEelColonyCompanions,
  stepGardenEelColony,
  triggerGardenEelStartle,
} from './garden-eel-colony'

const WIDE_BOUNDS = { min: { x: -4.6, y: -2.8, z: -2.4 }, max: { x: 4.6, y: 2.2, z: 1.25 } }
const NARROW_BOUNDS = { min: { x: -2.2, y: -2.8, z: -2.4 }, max: { x: 2.2, y: 2.2, z: 1.25 } }

describe('Spotted garden eel sand-burrow colony (AQ-170)', () => {
  it('places foreground burrows strictly on open aragonite sand clear of rock and clam footprints', () => {
    for (const [narrow, bounds] of [[false, WIDE_BOUNDS], [true, NARROW_BOUNDS]] as const) {
      const footprints = reefFreshContactFootprints(narrow)
      const sites = resolveGardenEelBurrowSites(6, narrow, footprints, bounds)
      expect(sites.length).toBeGreaterThanOrEqual(4)
      for (const site of sites) {
        expect(isBurrowClearOfFootprints(site.x, site.z, footprints)).toBe(true)
        expect(site.x).toBeGreaterThan(bounds.min.x)
        expect(site.x).toBeLessThan(bounds.max.x)
        expect(site.z).toBeLessThan(1.05)
        expect(Number.isFinite(site.sandY)).toBe(true)
      }
      for (let i = 0; i < sites.length; i++) {
        for (let j = i + 1; j < sites.length; j++) {
          expect(Math.hypot(sites[i]!.x - sites[j]!.x, sites[i]!.z - sites[j]!.z))
            .toBeGreaterThanOrEqual(GARDEN_EEL_BURROW_SPACING_M - 1e-4)
        }
      }
    }
  })

  it('spawns colony companions up to minimum colony size when 1-2 services select spotted-garden-eel', () => {
    expect(resolveGardenEelColonyCompanions([])).toEqual([])
    const oneService = [{ id: 'svc-eel-1', name: 'Burrow', url: 'https://example.com', fishId: SPOTTED_GARDEN_EEL_ID, isExample: false }]
    expect(resolveGardenEelColonyCompanions(oneService)).toHaveLength(GARDEN_EEL_MIN_COLONY_SIZE - 1)
    const threeServices = [1, 2, 3].map(i => ({ id: `svc-${i}`, name: `Eel ${i}`, url: '', fishId: SPOTTED_GARDEN_EEL_ID, isExample: false }))
    expect(resolveGardenEelColonyCompanions(threeServices)).toEqual([])
  })

  it('retracts tail-first on large fish, predator, pointer, and glass-tap startle, then cautiously re-emerges', () => {
    const footprints = reefFreshContactFootprints(false)
    const [site] = resolveGardenEelBurrowSites(1, false, footprints, WIDE_BOUNDS)
    const state = createGardenEelState('svc-eel-1', site!)
    const initialPose = evaluateGardenEelPose(state)
    expect(state.emergence).toBe(1)

    // Approach by a large tang triggers smooth downward tail-first burrow retraction
    for (let i = 0; i < 30; i++) {
      stepGardenEelColony([state], {
        dtSeconds: 1 / 30,
        paused: false,
        reducedMotion: false,
        swimmers: [{ id: 'tang', speciesId: 'blue-tang', position: { x: site!.x, y: site!.sandY + 0.5, z: site!.z }, speed: 0.4 }],
      })
    }
    expect(state.emergence).toBeLessThan(0.15)
    const retractedPose = evaluateGardenEelPose(state)
    expect(retractedPose.rootPosition.y).toBeLessThan(initialPose.rootPosition.y - 0.35)
    // Burrow x/z anchor never drifts (tail-first retraction, never free-swimming!)
    expect(retractedPose.rootPosition.x).toBe(site!.x)
    expect(retractedPose.rootPosition.z).toBe(site!.z)

    // Once threat clears, eel waits out alarm hold then gradually re-emerges
    for (let i = 0; i < 240; i++) {
      stepGardenEelColony([state], { dtSeconds: 1 / 30, paused: false, reducedMotion: false, swimmers: [] })
    }
    expect(state.emergence).toBeGreaterThan(0.85)

    // Predator proximity retracts promptly
    stepGardenEelColony([state], {
      dtSeconds: 0.25,
      paused: false,
      reducedMotion: false,
      swimmers: [{ id: 'pred', speciesId: FLAGTAIL_GROUPER_ID, position: { x: site!.x + 0.8, y: site!.sandY + 0.5, z: site!.z }, speed: 0.3 }],
    })
    expect(state.alarmSeconds).toBeGreaterThan(2.0)
    expect(state.emergence).toBeLessThan(0.5)

    // Glass-tap startle triggers wave retraction
    state.emergence = 1
    state.alarmSeconds = 0
    const startled = triggerGardenEelStartle([state], { x: site!.x, y: site!.sandY + 0.3, z: site!.z + 0.4 })
    expect(startled).toBe(1)
    expect(state.alarmSeconds).toBeGreaterThan(2.0)
  })

  it('performs periodic plankton-picking strikes and freezes cleanly on Pause or prefers-reduced-motion', () => {
    const footprints = reefFreshContactFootprints(false)
    const [site] = resolveGardenEelBurrowSites(1, false, footprints, WIDE_BOUNDS)
    const state = createGardenEelState('svc-eel-strike', site!)
    state.nextStrikeSeconds = 0.05

    let peakStrike = 0
    for (let i = 0; i < 40; i++) {
      stepGardenEelColony([state], { dtSeconds: 1 / 30, paused: false, reducedMotion: false, swimmers: [], flowIntensity: 0.7 })
      peakStrike = Math.max(peakStrike, state.strikeIntensity)
    }
    expect(peakStrike).toBeGreaterThan(0.6)

    const frozenSnapshot = { ...state }
    stepGardenEelColony([state], { dtSeconds: 0.5, paused: true, reducedMotion: false, swimmers: [] })
    expect(state.swayPhase).toBe(frozenSnapshot.swayPhase)
    expect(state.emergence).toBe(frozenSnapshot.emergence)

    stepGardenEelColony([state], { dtSeconds: 0.5, paused: false, reducedMotion: true, swimmers: [] })
    expect(state.swayPhase).toBe(frozenSnapshot.swayPhase)
    expect(state.emergence).toBe(frozenSnapshot.emergence)
  })

  it('applies skeletal overlay safely and creates a grounded burrow sand collar mesh', () => {
    const footprints = reefFreshContactFootprints(false)
    const [site] = resolveGardenEelBurrowSites(1, false, footprints, WIDE_BOUNDS)
    const state = createGardenEelState('svc-eel-rig', site!)
    state.strikeIntensity = 0.8

    const root = new THREE.Group()
    for (const name of ['burrow_3', 'burrow_4', 'burrow_5', 'neck', 'head', 'jaw']) {
      const b = new THREE.Bone()
      b.name = name
      root.add(b)
    }
    applyGardenEelProceduralOverlay(root, state)
    const jaw = root.getObjectByName('jaw') as THREE.Bone
    expect(Math.abs(jaw.quaternion.x)).toBeGreaterThan(0.05)

    const collar = createGardenEelBurrowCollar(site!)
    expect(collar.position.x).toBeCloseTo(site!.x, 5)
    expect(collar.position.z).toBeCloseTo(site!.z, 5)
    collar.geometry.dispose()
    if (collar.material instanceof THREE.Material) collar.material.dispose()
  })
})
