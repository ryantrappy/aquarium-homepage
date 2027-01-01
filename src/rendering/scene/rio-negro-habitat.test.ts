import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  RIO_NEGRO_FISH_MODEL_URLS,
  RIO_NEGRO_HARDSCAPE_URLS,
  RIO_NEGRO_HUMIC_MOTE_COUNTS,
  assembleRioNegroHabitat,
  createRioNegroCollisionObstacles,
  evaluateHumicMoteTransform,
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
    expect(Object.keys(RIO_NEGRO_HARDSCAPE_URLS).length).toBeGreaterThanOrEqual(8)
    expect(manifestIds.has('rn-background-forest')).toBe(true)
    expect(manifestIds.has('rn-floating-frogbit')).toBe(true)
    expect(manifestIds.has('rn-igapo-branches')).toBe(true)
    expect(manifestIds.has('rn-submerged-plants')).toBe(true)
    expect(manifestIds.has('alenquer-discus')).toBe(true)
  })

  it('assembles roots, galhada, curtain, distant forest silhouettes, flooded-forest branches, submerged plants, floating frogbit, 6-mesh hojarasca floor, and humic motes with clean disposal', () => {
    const frogbitTemplate = new THREE.Group()
    const padMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: '#4c7224', vertexColors: true }))
    padMesh.name = 'frogbit_rosette_pads'
    const rootMesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.02), new THREE.MeshStandardMaterial({ color: '#9c865e', vertexColors: true }))
    rootMesh.name = 'frogbit_trailing_roots'
    frogbitTemplate.add(padMesh, rootMesh)

    const branchesTemplate = new THREE.Group()
    const verticalMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.0, 0.1), new THREE.MeshStandardMaterial({ color: '#4c321c', vertexColors: true }))
    verticalMesh.name = 'rn_igapo_vertical_branches'
    const fallenMesh = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: '#4c321c', vertexColors: true }))
    fallenMesh.name = 'rn_fallen_sand_branch'
    branchesTemplate.add(verticalMesh, fallenMesh)

    const plantsTemplate = new THREE.Group()
    for (const pName of ['plant_chain_sword_tuft', 'plant_amazon_sword_rosette', 'plant_vallisneria_ribbon']) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.15), new THREE.MeshStandardMaterial({ color: '#3b6d22', vertexColors: true }))
      m.name = pName
      plantsTemplate.add(m)
    }

    const templates: RioNegroHardscapeTemplates = {
      buttressLeft: mockTemplate(1),
      galhadaRight: mockTemplate(1),
      surfaceCurtain: mockTemplate(1),
      leafLitterKit: mockTemplate(6),
      backgroundForest: mockTemplate(1),
      floatingFrogbit: frogbitTemplate,
      igapoBranches: branchesTemplate,
      submergedPlants: plantsTemplate,
    }

    const desktop = assembleRioNegroHabitat(templates, false)
    expect(desktop.leafInstanceCount).toBeGreaterThan(100)
    expect(desktop.humicMoteCount).toBe(RIO_NEGRO_HUMIC_MOTE_COUNTS.desktop)
    expect(desktop.floatingFrogbitCount).toBe(7)
    expect(desktop.floatingFrogbitGroup).toBeDefined()
    expect(desktop.group.getObjectByName('RioNegroFloatingFrogbit')).toBeDefined()
    expect(desktop.igapoBranchesGroup).toBeDefined()
    expect(desktop.igapoBranchCount).toBe(5)
    expect(desktop.group.getObjectByName('RioNegroIgapoBranches')).toBeDefined()
    expect(desktop.submergedPlantsGroup).toBeDefined()
    expect(desktop.submergedPlantCount).toBe(21)
    expect(desktop.group.getObjectByName('RioNegroSubmergedPlants')).toBeDefined()
    expect(desktop.snaggedLeafCount).toBe(30)
    expect(desktop.snaggedLeafBatches).toHaveLength(3)
    expect(desktop.humicDetritusPatchCount).toBeGreaterThanOrEqual(4)
    expect(desktop.group.getObjectByName('RioNegroHumicDetritus')).toBeDefined()
    expect(desktop.humicMoteBatch).toBeDefined()
    expect(desktop.group.getObjectByName('RioNegroBotanicalPods')).toBeDefined()
    expect(desktop.group.getObjectByName('RioNegroRiverPebbles')).toBeDefined()
    expect(desktop.group.getObjectByName('RioNegroHumicMotes')).toBeDefined()
    expect(desktop.obstacles).toEqual(createRioNegroCollisionObstacles(false))
    expect(desktop.footprints).toEqual(rioNegroContactFootprints(false))
    expect(desktop.backgroundForest).not.toBeNull()

    desktop.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      const mats = Array.isArray(node.material) ? node.material : [node.material]
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          expect(mat.vertexColors).toBe(false)
          expect(mat.envMapIntensity).toBeLessThanOrEqual(0.25)
        }
      }
    })

    // Background flooded-forest trunks, hanging roots, and humic motes must not block fish picking
    const raycaster = new THREE.Raycaster()
    const hits: THREE.Intersection[] = []
    desktop.backgroundForest?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      expect(node.castShadow).toBe(false)
      expect(node.receiveShadow).toBe(false)
      node.raycast(raycaster, hits)
    })
    desktop.surfaceCurtain.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.raycast(raycaster, hits)
    })
    desktop.floatingFrogbitGroup?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      expect(node.castShadow).toBe(false)
      expect(node.receiveShadow).toBe(false)
      expect(node.userData.shaftNonOccluder).toBe(true)
      node.raycast(raycaster, hits)
    })
    desktop.igapoBranchesGroup?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.raycast(raycaster, hits)
    })
    desktop.submergedPlantsGroup?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      expect(node.castShadow).toBe(false)
      expect(node.receiveShadow).toBe(true)
      expect(node.userData.shaftNonOccluder).toBe(true)
      node.raycast(raycaster, hits)
    })
    desktop.humicDetritusGroup?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      expect(node.castShadow).toBe(false)
      expect(node.receiveShadow).toBe(true)
      node.raycast(raycaster, hits)
    })
    for (const snagBatch of desktop.snaggedLeafBatches ?? []) {
      expect(snagBatch.castShadow).toBe(false)
      snagBatch.raycast(raycaster, hits)
    }
    expect(desktop.humicMoteBatch!.castShadow).toBe(false)
    expect(desktop.humicMoteBatch!.receiveShadow).toBe(false)
    expect(desktop.humicMoteBatch!.userData.shaftNonOccluder).toBe(true)
    desktop.humicMoteBatch!.raycast(raycaster, hits)
    expect(hits).toHaveLength(0)

    // Subtle riverine drift sway, submerged plants, and humic motes freeze cleanly when paused or reduced-motion
    const firstPlant = desktop.submergedPlantsGroup!.children[0]!
    const plantRotZBefore = firstPlant.rotation.z
    const moteMatBefore = new THREE.Matrix4()
    const moteMatAfterPause = new THREE.Matrix4()
    const moteMatAfterRun = new THREE.Matrix4()
    desktop.humicMoteBatch!.getMatrixAt(0, moteMatBefore)

    desktop.update(2.5, true, false)
    expect(Math.abs(desktop.surfaceCurtain.rotation.z)).toBe(0)
    expect(firstPlant.rotation.z).toBe(plantRotZBefore)
    desktop.humicMoteBatch!.getMatrixAt(0, moteMatAfterPause)
    expect(moteMatAfterPause.equals(moteMatBefore)).toBe(true)

    desktop.update(2.5, false, true)
    expect(Math.abs(desktop.surfaceCurtain.rotation.z)).toBe(0)
    expect(firstPlant.rotation.z).toBe(plantRotZBefore)

    desktop.update(2.5, false, false)
    expect(Math.abs(desktop.surfaceCurtain.rotation.z)).toBeGreaterThan(0)
    expect(firstPlant.rotation.z).not.toBe(plantRotZBefore)
    desktop.humicMoteBatch!.getMatrixAt(0, moteMatAfterRun)
    expect(moteMatAfterRun.equals(moteMatBefore)).toBe(false)

    // Humic mote helper wraps cleanly and tapers smoothly at tank boundaries
    const moteEdge = evaluateHumicMoteTransform(
      { baseX: 4.8, baseY: 0, baseZ: -1, radius: 0.01, driftSpeed: 0.05, bobPhase: 0, bobAmp: 0.05, spinSpeed: 0.2 },
      0.5,
      4.85,
    )
    expect(Math.abs(moteEdge.x)).toBeLessThanOrEqual(4.85)
    expect(moteEdge.scaleX).toBeGreaterThanOrEqual(0)

    expect(() => desktop.dispose()).not.toThrow()
    // Repeated dispose must be idempotent
    expect(() => desktop.dispose()).not.toThrow()

    const mobile = assembleRioNegroHabitat(templates, true)
    expect(mobile.leafInstanceCount).toBeGreaterThan(50)
    expect(mobile.leafInstanceCount).toBeLessThan(desktop.leafInstanceCount)
    expect(mobile.humicMoteCount).toBe(RIO_NEGRO_HUMIC_MOTE_COUNTS.narrow)
    expect(mobile.floatingFrogbitCount).toBe(4)
    expect(mobile.igapoBranchCount).toBe(3)
    expect(mobile.submergedPlantCount).toBe(10)
    expect(mobile.backgroundForest).not.toBeNull()
    mobile.dispose()
  })

  it('classifies named botanical meshes regardless of alphabetical GLB export order', () => {
    const kit = new THREE.Group()
    const names = [
      'botanical_pod_cluster',
      'leaf_catappa_amber',
      'leaf_lanceolate_tan',
      'leaf_mahogany_curl',
      'leaf_peat_aged',
      'river_pebble_cluster',
    ]
    names.forEach((name, idx) => {
      const geo = new THREE.BoxGeometry(0.1 + idx * 0.05, 0.1, 0.1)
      geo.userData.templateName = name
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#4c321c' }))
      mesh.name = name
      kit.add(mesh)
    })
    const assembly = assembleRioNegroHabitat(
      {
        buttressLeft: mockTemplate(1),
        galhadaRight: mockTemplate(1),
        surfaceCurtain: mockTemplate(1),
        leafLitterKit: kit,
      },
      false,
    )
    // Surface canopy leaves must select leaf_catappa_amber rather than alphabetical index 0 (botanical_pod_cluster)
    expect(assembly.surfaceLeafBatch?.geometry.userData.templateName).toBe('leaf_catappa_amber')
    expect(assembly.group.getObjectByName('RioNegroBotanicalPods')).toBeDefined()
    expect(assembly.group.getObjectByName('RioNegroRiverPebbles')).toBeDefined()
    assembly.dispose()
  })
})
