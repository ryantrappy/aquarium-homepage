import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  RIO_NEGRO_FISH_MODEL_URLS,
  RIO_NEGRO_HARDSCAPE_URLS,
  assembleRioNegroHabitat,
  createRioNegroCollisionObstacles,
  rioNegroContactFootprints,
  rioNegroFishModelScale,
  rioNegroFishRenderLength,
  type RioNegroHardscapeTemplates,
} from './rio-negro-habitat'
import { RIO_NEGRO_SPECIES } from '../../lib/rio-negro-species'

function mockTemplate(meshCount = 1): THREE.Group {
  const group = new THREE.Group()
  for (let i = 0; i < meshCount; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      new THREE.MeshStandardMaterial({ color: '#4c321c', vertexColors: true }),
    )
    mesh.name = `mock_part_${i}`
    group.add(mesh)
  }
  return group
}

describe('rio-negro-habitat', () => {
  it('registers all freshwater species and hardscape assets in freshwater/manifest.json and bundles every GLB & thumbnail on disk', () => {
    const manifestPath = path.resolve(process.cwd(), 'src/rendering/assets/freshwater/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      schema: string
      habitat: string
      assetCount: number
      assets: Array<{ id: string; kind: string; path: string; bytes: number; license: string }>
    }
    const expectedAssetCount = RIO_NEGRO_SPECIES.length + Object.keys(RIO_NEGRO_HARDSCAPE_URLS).length
    expect(manifest.schema).toBe('freshwater-asset-manifest-v1')
    expect(manifest.habitat).toBe('rio-negro')
    expect(manifest.assetCount).toBe(expectedAssetCount)
    expect(manifest.assets).toHaveLength(expectedAssetCount)
    const manifestIds = new Set(manifest.assets.map((asset) => asset.id))
    for (const asset of manifest.assets) {
      expect(asset.license).toBe('original')
      const fullPath = path.resolve(process.cwd(), asset.path)
      expect(fs.existsSync(fullPath)).toBe(true)
      expect(fs.statSync(fullPath).size).toBe(asset.bytes)
    }
    for (const sp of RIO_NEGRO_SPECIES) {
      expect(manifestIds.has(sp.id)).toBe(true)
      expect(RIO_NEGRO_FISH_MODEL_URLS[sp.id]).toBeTruthy()
      const thumbPath = path.resolve(process.cwd(), 'public', sp.thumbnail.replace(/^\//, ''))
      expect(fs.existsSync(thumbPath)).toBe(true)
      expect(rioNegroFishRenderLength(sp.id)).toBeGreaterThan(0.2)
      expect(rioNegroFishModelScale(sp.id)).toBeGreaterThan(0.1)
    }
    expect(Object.keys(RIO_NEGRO_HARDSCAPE_URLS).length).toBeGreaterThanOrEqual(4)
  })

  it('assembles roots, galhada, curtain, and instanced leaf litter with vertexColors disabled and clean disposal', () => {
    const templates: RioNegroHardscapeTemplates = {
      buttressLeft: mockTemplate(1),
      galhadaRight: mockTemplate(1),
      surfaceCurtain: mockTemplate(1),
      leafLitterKit: mockTemplate(5),
    }

    const desktop = assembleRioNegroHabitat(templates, false)
    expect(desktop.leafInstanceCount).toBeGreaterThan(100)
    expect(desktop.obstacles).toEqual(createRioNegroCollisionObstacles(false))
    expect(desktop.footprints).toEqual(rioNegroContactFootprints(false))

    desktop.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      const mats = Array.isArray(node.material) ? node.material : [node.material]
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          expect(mat.vertexColors).toBe(false)
        }
      }
    })

    // Subtle riverine drift sway freezes cleanly when paused or reduced-motion
    desktop.update(2.5, true, false)
    expect(Math.abs(desktop.surfaceCurtain.rotation.z)).toBe(0)
    desktop.update(2.5, false, true)
    expect(Math.abs(desktop.surfaceCurtain.rotation.z)).toBe(0)
    desktop.update(2.5, false, false)
    expect(Math.abs(desktop.surfaceCurtain.rotation.z)).toBeGreaterThan(0)

    expect(() => desktop.dispose()).not.toThrow()
    // Repeated dispose must be idempotent
    expect(() => desktop.dispose()).not.toThrow()

    const mobile = assembleRioNegroHabitat(templates, true)
    expect(mobile.leafInstanceCount).toBeGreaterThan(50)
    expect(mobile.leafInstanceCount).toBeLessThan(desktop.leafInstanceCount)
    mobile.dispose()
  })
})
