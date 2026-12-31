import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, KHRDracoMeshCompression } from '@gltf-transform/extensions'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { it, expect } from 'vitest'
import { overviewHalfWidthAtDepth } from './camera-zoom'
import { createCaustics } from './caustics'
import { createFishSpeciesDisplay, reefFreshGrouperShadeAnchors, sampleGrouperLedgeShade } from './fish-species-display'
import { createSwimmingFish, stepSwimmingFish } from './motion'
import { assembleReefFreshScene, createReefFreshHabitatAnchors, reefFreshAssetUrls, REEF_FRESH_ISLAND_ID } from './reef-fresh'
import { createReefMeshNavigation, MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET } from './reef-mesh-navigation'
import { KEY_LIGHT_POSITION } from './underwater-optics'

const lightTarget = { x: 0, y: -2, z: -1.55 }

// Use each live WebGPU pack, including the compressed Standard branches.
// Ignore materials. Only the actual geometry and scene transforms affect this test.
async function loadReef(quality: 'standard' | 'max') {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const urls = reefFreshAssetUrls(quality, pathToFileURL(resolve('public')).href, true)
  const draco = createRequire(import.meta.url)('draco3dgltf') as { createDecoderModule(): Promise<unknown> }
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() })
  async function load(url: string) {
    const path = fileURLToPath(url)
    let bytes: Uint8Array
    if (quality === 'standard') {
      const document = await io.read(path)
      document.getRoot().listExtensionsUsed().find(e => e instanceof KHRDracoMeshCompression)?.dispose()
      bytes = await io.writeBinary(document)
    } else bytes = readFileSync(path)
    return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene
  }
  const coralSources = new Map<string, THREE.Object3D>()
  for (const [id, url] of Object.entries(urls.corals)) coralSources.set(id, await load(url))
  return { coralSources, liverockSource: await load(urls.liverock) }
}

it.each(['standard', 'max'] as const)('lets an unprompted grouper reach both shaded rests on the %s reef', async quality => {
  const sources = await loadReef(quality)
  const caustics = createCaustics(16)
  const reef = assembleReefFreshScene({
    ...sources, narrow: false, webgpu: true, quality, caustics, paused: false, reducedMotion: false,
  })
  try {
    const island = { reef: reef.reefGroup, islandId: REEF_FRESH_ISLAND_ID, mountedCorals: reef.mountedCorals }
    const nav = await createReefMeshNavigation([island])
    if (nav.status !== 'ready') throw new Error('Reef clearance fixture is unavailable')
    const meshNavigation = nav.meshNavigation
    function stage(aspect: number) {
      const width = overviewHalfWidthAtDepth(aspect, -1.35)
      const bounds = { min: { x: -width, y: -2.25, z: -4.6 }, max: { x: width, y: 2.35, z: 2.8 } }
      const maxAbsXAtDepth = (z: number) => Math.min(width, overviewHalfWidthAtDepth(aspect, z))
      const anchors = createReefFreshHabitatAnchors([island], bounds, maxAbsXAtDepth,
        meshNavigation.queryCapsule!, false, meshNavigation.queryCapsuleForSpecies)
      return { bounds, obstacles: [], anchors, meshNavigation, maxAbsXAtDepth }
    }
    const habitat = stage(1440 / 900)
    const berths = reefFreshGrouperShadeAnchors(habitat, KEY_LIGHT_POSITION, lightTarget)
    expect(berths.map(b => b.id)).toEqual(['reef-fresh-grouper-arch', 'reef-fresh-grouper-right'])
    // The 402×874 phone uses a rotated landscape stage.
    expect(reefFreshGrouperShadeAnchors(stage(874 / 402), KEY_LIGHT_POSITION, lightTarget)).toEqual(berths)
    habitat.anchors.push(...berths)
    const starts = [{ x: 0.32, y: -1.17, z: 0.78 }, { x: 3.84, y: -1.17, z: 0.36 }]
    for (const [index, start] of starts.entries()) {
      const grouper = createSwimmingFish('demo-flagtail-grouper', 'flagtail-grouper', start, undefined, undefined, {
        collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M,
      })
      const display = createFishSpeciesDisplay('flagtail-grouper', 0)!
      const elapsed = 1 / 60
      const input = {
        motion: grouper, nearby: [], elapsed, stopped: false, interrupted: false, speedNorm: 0, sunset: 0,
        hasOpenWater: () => false,
        hasShadedLedge: () => sampleGrouperLedgeShade(grouper.position, habitat, KEY_LIGHT_POSITION, lightTarget),
      }
      expect(input.hasShadedLedge()).toBe(false)
      let frame = 0
      while (frame++ < 2100 && display.camouflage.value < 0.4) {
        const previous = { ...grouper.position }
        stepSwimmingFish(grouper, habitat, elapsed)
        expect(meshNavigation.queryCapsule!(previous, grouper.position, MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')
        display.step(input)
      }
      expect(grouper.behavior.state).toBe('idle')
      const { position } = berths[index]
      expect(Math.hypot(
        grouper.position.x - position.x, grouper.position.y - position.y, grouper.position.z - position.z,
      )).toBeLessThan(0.20)
      expect(input.hasShadedLedge()).toBe(true)
      expect(display.camouflage.value).toBeGreaterThanOrEqual(0.4)
    }
  } finally {
    reef.dispose()
    caustics.dispose()
  }
}, 45_000)
