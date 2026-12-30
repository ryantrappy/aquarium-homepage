import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { getFoodOptionsForHabitat, REEF_FOOD_OPTIONS, RIO_NEGRO_FOOD_OPTIONS } from '../../lib/reef-foods'
import { createFeedingController, FEEDING_LIMITS, getSpeciesFeedingProfile } from './feeding'
import { createFeedingVisuals } from './feeding-visuals'
import { reefFoodPreference } from './reef-food-physics'
import {
  assembleRioNegroHabitat,
  evaluateSurfaceCanopyLeafTransform,
  RIO_NEGRO_SURFACE_LEAF_COUNTS,
  RIO_NEGRO_SURFACE_LEAF_Y,
} from './rio-negro-habitat'

function makeMockHardscapeTemplates() {
  const mkGroup = (name: string) => {
    const g = new THREE.Group()
    g.name = name
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.05, 0.14),
      new THREE.MeshStandardMaterial({ color: '#7a4420' }),
    )
    g.add(m)
    return g
  }
  return {
    buttressLeft: mkGroup('buttress'),
    galhadaRight: mkGroup('galhada'),
    surfaceCurtain: mkGroup('curtain'),
    leafLitterKit: mkGroup('leaves'),
  }
}

describe('Rio Negro drifting surface canopy leaves & habitat-aware freshwater feeding (AQ-220)', () => {
  it('drifts GPU-instanced surface canopy leaves along the waterline, freezes on pause/reduced motion, and disposes cleanly', () => {
    const desktop = assembleRioNegroHabitat(makeMockHardscapeTemplates(), false)
    const narrow = assembleRioNegroHabitat(makeMockHardscapeTemplates(), true)
    try {
      expect(desktop.surfaceLeafCount).toBe(RIO_NEGRO_SURFACE_LEAF_COUNTS.desktop)
      expect(narrow.surfaceLeafCount).toBe(RIO_NEGRO_SURFACE_LEAF_COUNTS.narrow)
      expect(desktop.surfaceLeafBatch).toBeDefined()
      expect(desktop.surfaceLeafBatch!.name).toBe('RioNegroSurfaceCanopyLeaves')
      expect(desktop.surfaceLeafBatch!.castShadow).toBe(false)
      expect(desktop.surfaceLeafBatch!.userData.shaftNonOccluder).toBe(true)

      // Never intercepts fish raycast picking
      const hits: THREE.Intersection[] = []
      desktop.surfaceLeafBatch!.raycast(new THREE.Raycaster(), hits)
      expect(hits).toHaveLength(0)

      const m0 = new THREE.Matrix4()
      const m1 = new THREE.Matrix4()
      const mPaused = new THREE.Matrix4()
      desktop.surfaceLeafBatch!.getMatrixAt(0, m0)

      desktop.update(4.0, false, false)
      desktop.surfaceLeafBatch!.getMatrixAt(0, m1)
      expect(m1.elements[12]).not.toBeCloseTo(m0.elements[12]!, 3)

      // Pause and reduced motion freeze surface leaf drift cleanly
      desktop.update(9.0, true, false)
      desktop.surfaceLeafBatch!.getMatrixAt(0, mPaused)
      expect(mPaused.elements).toEqual(m1.elements)

      desktop.update(14.0, false, true)
      desktop.surfaceLeafBatch!.getMatrixAt(0, mPaused)
      expect(mPaused.elements).toEqual(m1.elements)

      // Wrapping helper keeps leaves smoothly bounded near RIO_NEGRO_SURFACE_LEAF_Y
      const seed = {
        baseX: 4.8,
        baseZ: -2.4,
        scale: 1.0,
        driftSpeed: 0.08,
        baseYaw: 0.4,
        spinSpeed: 0.05,
        bobPhase: 0.2,
        bobAmp: 0.01,
        tiltX: 0,
        tiltZ: 0,
      }
      const wrapped = evaluateSurfaceCanopyLeafTransform(seed, 40, 5.45)
      expect(Math.abs(wrapped.x)).toBeLessThanOrEqual(5.45)
      expect(Math.abs(wrapped.y - RIO_NEGRO_SURFACE_LEAF_Y)).toBeLessThanOrEqual(0.02)
    } finally {
      desktop.dispose()
      narrow.dispose()
    }
  })

  it('drops sinking crimson bloodworms & golden surface flakes in Rio Negro mode while preserving Reef mix unchanged', () => {
    const bounds = { min: { x: -4.5, y: -2.25, z: -4.6 }, max: { x: 4.5, y: 2.35, z: 2.8 } }
    const visuals = createFeedingVisuals()
    const reefFeed = createFeedingController(77)
    const rnFeed = createFeedingController(77)

    try {
      // Reef mix stays strictly pellets + reef flakes (0 bloodworms)
      reefFeed.dropFood(bounds, { habitatPreset: 'reef', x: 0, z: 0.4 })
      visuals.update(reefFeed.getSnapshot())
      expect(visuals.pelletMesh.count).toBe(FEEDING_LIMITS.PINCH_PELLET_COUNT)
      expect(visuals.flakeMesh.count).toBe(FEEDING_LIMITS.PINCH_FLAKE_COUNT)
      expect(visuals.bloodwormMesh.count).toBe(0)

      // Rio Negro mix drops crimson bloodworms + golden canopy surface flakes
      const splashes: number[] = []
      rnFeed.dropFood(bounds, { habitatPreset: 'rio-negro', x: 0, z: -2.1 }, {
        onPelletEntry: (_pos, strength) => splashes.push(strength),
      })
      const snap = rnFeed.getSnapshot()
      expect(snap.morsels.filter(m => m.kind === 'bloodworm')).toHaveLength(FEEDING_LIMITS.PINCH_PELLET_COUNT)
      expect(snap.morsels.filter(m => m.kind === 'flake')).toHaveLength(FEEDING_LIMITS.PINCH_FLAKE_COUNT)
      expect(splashes).toHaveLength(FEEDING_LIMITS.PINCH_PELLET_COUNT)

      visuals.update(snap)
      expect(visuals.group.visible).toBe(true)
      expect(visuals.bloodwormMesh.count).toBe(FEEDING_LIMITS.PINCH_PELLET_COUNT)
      expect(visuals.bloodwormMesh.visible).toBe(true)
      expect(visuals.flakeMesh.count).toBe(FEEDING_LIMITS.PINCH_FLAKE_COUNT)

      // Bloodworm mesh never intercepts fish clicks
      const hits: THREE.Intersection[] = []
      visuals.bloodwormMesh.raycast(new THREE.Raycaster(), hits)
      expect(hits).toHaveLength(0)

      // Clearing returns visuals to zero-cost idle state
      rnFeed.clear()
      visuals.update(rnFeed.getSnapshot())
      expect(visuals.group.visible).toBe(false)
      expect(visuals.bloodwormMesh.count).toBe(0)
      expect(visuals.bloodwormMesh.visible).toBe(false)
    } finally {
      visuals.dispose()
    }
  })

  it('exposes habitat-aware food labels and authentic Rio Negro species feeding preferences', () => {
    expect(getFoodOptionsForHabitat('reef')).toBe(REEF_FOOD_OPTIONS)
    expect(getFoodOptionsForHabitat('rio-negro')).toBe(RIO_NEGRO_FOOD_OPTIONS)
    expect(RIO_NEGRO_FOOD_OPTIONS.map(o => o.label)).toEqual([
      'Blackwater mix',
      'Surface flakes',
      'Botanical wafers',
      'Micro-daphnia',
    ])

    expect(getSpeciesFeedingProfile('marbled-hatchetfish').preferKind).toBe('flake')
    expect(getSpeciesFeedingProfile('cardinal-tetra').preferKind).toBe('bloodworm')
    expect(getSpeciesFeedingProfile('heckel-discus').preferKind).toBe('bloodworm')
    expect(getSpeciesFeedingProfile('adolfos-cory').mode).toBe('demersal')
    expect(reefFoodPreference('cardinal-tetra', 'plankton')).toBe(1)
    expect(reefFoodPreference('adolfos-cory', 'wafer')).toBe(1)
  })
})
