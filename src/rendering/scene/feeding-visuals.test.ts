import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createFeedingController, FEEDING_LIMITS } from './feeding'
import { createFeedingVisuals } from './feeding-visuals'

describe('3D feeding visuals (AQ-154)', () => {
  it('starts hidden with zero draw counts, non-pickable meshes, and allocated instance colors', () => {
    const visuals = createFeedingVisuals()
    try {
      expect(visuals.group.visible).toBe(false)
      for (const mesh of [
        visuals.pelletMesh,
        visuals.flakeMesh,
        visuals.rippleMesh,
        visuals.bubbleMesh,
        visuals.crumbMesh,
      ]) {
        expect(mesh.count).toBe(0)
        expect(mesh.visible).toBe(false)
        expect(mesh.castShadow).toBe(false)
        expect(mesh.userData.shaftNonOccluder).toBe(true)
        expect(mesh.instanceColor).not.toBeNull()
        // Raycasting food meshes must never steal clicks from fish links.
        const hits: THREE.Intersection[] = []
        mesh.raycast(new THREE.Raycaster(), hits)
        expect(hits).toHaveLength(0)
      }
    } finally {
      visuals.dispose()
    }
  })

  it('populates instanced pellets, flakes, ripples, bubbles, and returns to idle zero-cost when cleared', () => {
    const visuals = createFeedingVisuals()
    const controller = createFeedingController(12)
    const bounds = { min: { x: -4, y: -2.2, z: -4 }, max: { x: 4, y: 2.3, z: 2.5 } }

    try {
      controller.dropFood(bounds, { x: 0, z: 0.7 })
      visuals.update(controller.getSnapshot())
      expect(visuals.group.visible).toBe(true)
      expect(visuals.pelletMesh.count).toBe(FEEDING_LIMITS.PINCH_PELLET_COUNT)
      expect(visuals.flakeMesh.count).toBe(FEEDING_LIMITS.PINCH_FLAKE_COUNT)
      expect(visuals.rippleMesh.count).toBeGreaterThanOrEqual(3)
      expect(visuals.bubbleMesh.count).toBeGreaterThanOrEqual(8)

      controller.clear()
      visuals.update(controller.getSnapshot())
      expect(visuals.group.visible).toBe(false)
      expect(visuals.pelletMesh.count).toBe(0)
      expect(visuals.flakeMesh.count).toBe(0)
      expect(visuals.rippleMesh.count).toBe(0)
      expect(visuals.bubbleMesh.count).toBe(0)
      expect(visuals.crumbMesh.count).toBe(0)
    } finally {
      visuals.dispose()
    }
  })
})
