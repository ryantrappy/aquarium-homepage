import {
  createMountedCoralFallbackObstacles,
  createReefMeshNavigation,
  MESH_NAVIGATION_COLLISION_RADIUS_M,
  MESH_NAVIGATION_MOVEMENT_BUDGET,
} from './reef-mesh-navigation'
import { polypPlacements, POLYP_SITES } from './reef-growth'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import { buildMeshCollider, queryMeshCapsule, type MeshTriangle } from '../../simulation/mesh-collision'
import { findMeshRoute } from '../../simulation/mesh-navigation'
import { querySweptBodyCapsule } from '../../simulation/swept-body-capsule'
import { mountedAnemoneHosts, isHostAnemoneCoralAsset } from './anemone-host'
import { createCaustics } from './caustics'
import { evaluateAragoniteSandWorldY } from './aragonite-sand'
import { TRIDACNA_CLAM_CORAL_ID } from './clam-reaction'
import { createSwimmingFish, stepSwimmingFish } from './motion'
import { resolveReefFreshMorayResidence, SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M } from './moray-residence'
import { measuredCoralShaderMargin } from './reef-assembly'
import branchPack from '../assets/reef-fresh/branches-webgpu/manifest.json'
import {
  REEF_FRESH_CORAL_ENTRIES,
  REEF_FRESH_CORAL_URLS,
  REEF_FRESH_HOST_ANEMONE_ID,
  REEF_FRESH_ISLAND_ID,
  REEF_FRESH_LIVEROCK_URL,
  REEF_FRESH_MANIFEST,
  REEF_FRESH_RUBBLE_URL,
  REEF_FRESH_WIDE_LAYOUT,
  TERRACE_COLONIES,
  applyReefFreshCoralMotion,
  applyReefFreshVisualGrading,
  assembleReefFreshScene,
  createReefFreshHabitatAnchors,
  reefFreshAssetUrls,
  reefFreshContactFootprints,
  reefFreshLocalToWorld,
  reefFreshSwayMarginM,
  reefFreshTerraceY,
  resolveReefFreshQuality,
} from './reef-fresh'

const ASSETS_ROOT = path.resolve(process.cwd(), 'src/rendering/assets/reef-fresh')
const MEDIUM_ASSETS_ROOT = path.resolve(process.cwd(), 'public/reef-fresh-medium')
const HQ_ASSETS_ROOT = path.resolve(process.cwd(), 'public/reef-fresh-hq')

function readGlbWorldTriangles(glbPath: string, scale: number, origin: { x: number; y: number; z: number }): MeshTriangle[] {
  const buf = fs.readFileSync(glbPath)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as {
    accessors: Array<{ bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }>
    bufferViews: Array<{ byteOffset?: number; byteLength: number }>
    meshes: Array<{ primitives: Array<{ attributes: { POSITION: number }; indices?: number }> }>
  }
  const binHeaderOffset = 20 + jsonLen
  const binStart = binHeaderOffset + 8

  const triangles: MeshTriangle[] = []
  for (const mesh of json.meshes) {
    for (const prim of mesh.primitives) {
      const posAcc = json.accessors[prim.attributes.POSITION]!
      const posView = json.bufferViews[posAcc.bufferView]!
      const posOffset = binStart + (posView.byteOffset ?? 0) + (posAcc.byteOffset ?? 0)
      const vertex = (idx: number) => {
        const o = posOffset + idx * 12
        return {
          x: origin.x + buf.readFloatLE(o) * scale,
          y: origin.y + reefFreshTerraceY(buf.readFloatLE(o), buf.readFloatLE(o + 4)) * scale,
          z: origin.z + buf.readFloatLE(o + 8) * scale,
        }
      }
      if (prim.indices !== undefined) {
        const idxAcc = json.accessors[prim.indices]!
        const idxView = json.bufferViews[idxAcc.bufferView]!
        const idxOffset = binStart + (idxView.byteOffset ?? 0) + (idxAcc.byteOffset ?? 0)
        const stride = idxAcc.componentType === 5123 ? 2 : 4
        const readIndex = (i: number) =>
          stride === 2 ? buf.readUInt16LE(idxOffset + i * 2) : buf.readUInt32LE(idxOffset + i * 4)
        for (let i = 0; i + 2 < idxAcc.count; i += 3) {
          triangles.push({ a: vertex(readIndex(i)), b: vertex(readIndex(i + 1)), c: vertex(readIndex(i + 2)) })
        }
      } else {
        for (let i = 0; i + 2 < posAcc.count; i += 3) {
          triangles.push({ a: vertex(i), b: vertex(i + 1), c: vertex(i + 2) })
        }
      }
    }
  }
  return triangles
}

describe('reef-fresh web-runtime assets and integration', () => {
  it('ships all 19 corals, watertight live rock, and rubble matching manifest.json', () => {
    expect(REEF_FRESH_CORAL_ENTRIES).toHaveLength(19)
    expect(Object.keys(REEF_FRESH_CORAL_URLS)).toHaveLength(23)

    const rockPath = path.join(ASSETS_ROOT, REEF_FRESH_MANIFEST.liverock.path)
    const rubblePath = path.join(ASSETS_ROOT, REEF_FRESH_MANIFEST.rubble.path)
    expect(fs.statSync(rockPath).size).toBe(REEF_FRESH_MANIFEST.liverock.bytes)
    expect(fs.statSync(rubblePath).size).toBe(REEF_FRESH_MANIFEST.rubble.bytes)

    let movableCount = 0
    for (const entry of REEF_FRESH_CORAL_ENTRIES) {
      const coralPath = path.join(ASSETS_ROOT, entry.glb_path)
      expect(fs.statSync(coralPath).size).toBe(entry.bytes)
      expect(REEF_FRESH_CORAL_URLS[entry.id]).toBeTruthy()
      if (entry.motion.enabled) {
        movableCount++
        expect(entry.attributes).toContain('TEXCOORD_1')
        expect(reefFreshSwayMarginM(entry.motion)).toBeGreaterThan(0)
      } else {
        expect(reefFreshSwayMarginM(entry.motion)).toBe(0)
      }
    }
    expect(movableCount).toBe(11)
  })

  it('passes real buildMeshCollider and clears the snowflake moray head corridor with a closed rear wall', () => {
    const rockPath = path.join(ASSETS_ROOT, REEF_FRESH_MANIFEST.liverock.path)
    const triangles = readGlbWorldTriangles(rockPath, REEF_FRESH_WIDE_LAYOUT.scale, REEF_FRESH_WIDE_LAYOUT.origin)
    const built = buildMeshCollider({
      id: `${REEF_FRESH_ISLAND_ID}-rock`,
      sourceSha256: REEF_FRESH_MANIFEST.liverock.sha256,
      units: 'meter',
      upAxis: '+Y',
      coordinateSpace: 'world',
      triangles,
    })

    expect(built.status).toBe('ready')
    if (built.status !== 'ready') return
    expect(built.diagnostics.components).toBe(1)
    expect(built.diagnostics.boundaryEdges).toBe(0)
    expect(built.diagnostics.nonManifoldEdges).toBe(0)
    expect(built.diagnostics.nonManifoldVertices).toBe(0)
    expect(built.diagnostics.inconsistentEdges).toBe(0)
    expect(built.diagnostics.duplicateFaces).toBe(0)
    expect(built.diagnostics.degenerateFaces).toBe(0)

    const residence = resolveReefFreshMorayResidence(false, new Set([REEF_FRESH_ISLAND_ID]))
    expect(residence).toBeDefined()
    expect(resolveReefFreshMorayResidence(true, new Set([REEF_FRESH_ISLAND_ID]))).toBeUndefined()
    if (!residence) return

    const headCheck = queryMeshCapsule(built.collider, {
      start: residence.headAxisStart,
      end: residence.headAxisEnd,
      radiusM: SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M,
    })
    expect(headCheck.status).toBe('clear')

    // A capsule running straight backward behind the eel's cut rear must hit the closed blind cave back wall
    const rearWallEnd = reefFreshLocalToWorld({ x: 2.10, y: 0.19, z: -0.64 }, false)
    const backWallCheck = queryMeshCapsule(built.collider, {
      start: residence.forebodyAxisStart,
      end: rearWallEnd,
      radiusM: 0.04,
    })
    expect(backWallCheck.status).toBe('blocked')
  })

  it('leaves the bottom and cave intact and gives the left crest more height than the arch', () => {
    expect(reefFreshTerraceY(-1.25, 0)).toBe(0)
    expect(reefFreshTerraceY(1.90, 0.185)).toBe(0.185)
    expect(reefFreshTerraceY(-1.25, 0.69)).toBeGreaterThan(reefFreshTerraceY(1.22, 0.47))
    expect(reefFreshTerraceY(0, 0.40)).toBeGreaterThan(0.54)
  })

  it('keeps rock detail and branch highlights attached to the mesh across shader compilation', () => {
    for (const kind of ['rock', 'coral'] as const) {
      const material = new THREE.MeshStandardMaterial()
      applyReefFreshVisualGrading(material, { kind, branchHeight: kind === 'coral' ? 0.62 : undefined })
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0]
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
      expect(shader.vertexShader).toContain('vRfLocal = position')
      expect(shader.uniforms.uRfBranchHeight.value).toBe(kind === 'rock' ? 0 : 0.62)
      expect(shader.fragmentShader.includes('reefStoneNoise')).toBe(kind === 'rock')
      expect(shader.fragmentShader.includes('vRfLocal.y / uRfBranchHeight')).toBe(kind === 'coral')
      material.dispose()
    }
  })

  it('uses the packed relief data on rock and keeps a separate procedural fallback', () => {
    const keys = new Set<string>()
    for (const stoneMap of [undefined, new THREE.Texture()]) {
      const mat = new THREE.MeshStandardMaterial()
      applyReefFreshVisualGrading(mat, { kind: 'rock', stoneMap })
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof mat.onBeforeCompile>[0]
      mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
      expect(shader.uniforms.uRfStone?.value).toBe(stoneMap)
      expect(shader.fragmentShader.includes('\n#define RF_STONE_MAP')).toBe(!!stoneMap)
      expect(shader.fragmentShader).toContain('dFdx(stoneHeight)')
      expect(shader.fragmentShader).toContain('float stoneValue = dot(diffuseColor.rgb')
      expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(carbonate, coralline, crust)')
      expect(shader.fragmentShader).toMatch(/reflectedLight.indirectDiffuse \+= diffuseColor.rgb[^;]+;\s*#include <lights_fragment_end>/)
      keys.add(mat.customProgramCacheKey())
      mat.dispose()
      stoneMap?.dispose()
    }
    expect(keys.size).toBe(2)
  })

  it('isolates the mineral palette from coral fluorescence', () => {
    const mat = new THREE.MeshStandardMaterial()
    applyReefFreshVisualGrading(mat, { kind: 'coral', fluorescence: 0.2 })
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof mat.onBeforeCompile>[0]
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
    expect(shader.fragmentShader).not.toContain('stoneValue')
    expect(shader.fragmentShader).toContain('uRfFluorescence * rfFluoMask')
    mat.dispose()
  })

  it('records GPU sway bounds and mounts Coral_14 as a clownfish host anemone', () => {
    expect(isHostAnemoneCoralAsset(REEF_FRESH_HOST_ANEMONE_ID)).toBe(true)

    const rockSource = new THREE.Group()
    const rockMesh = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.2, 1.3), new THREE.MeshStandardMaterial())
    rockSource.add(rockMesh)

    const coralSources = new Map<string, THREE.Object3D>()
    for (const entry of REEF_FRESH_CORAL_ENTRIES) {
      const group = new THREE.Group()
      const geom = new THREE.BoxGeometry(0.4, 0.3, 0.4)
      if (entry.motion.enabled) {
        const count = geom.getAttribute('position').count
        geom.setAttribute('uv1', new THREE.Float32BufferAttribute(new Float32Array(count * 2).fill(0.5), 2))
      }
      group.add(new THREE.Mesh(geom, new THREE.MeshStandardMaterial()))
      coralSources.set(entry.id, group)
    }

    for (const { id } of TERRACE_COLONIES) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true }))
      coralSources.set(id, mesh)
    }
    const caustics = createCaustics(32)
    const assembled = assembleReefFreshScene({
      liverockSource: rockSource,
      coralSources,
      narrow: false,
      caustics,
      paused: false,
      reducedMotion: false,
    })

    const terrace = assembled.reefGroup.getObjectByName('reef_fresh_live_rock') as THREE.Mesh
    expect(terrace.geometry).not.toBe(rockMesh.geometry)
    expect(terrace.geometry.boundingBox!.max.y).toBeGreaterThan(0.5)
    expect(rockMesh.geometry.getAttribute('position').getY(0)).toBeCloseTo(0.6)
    const parents = assembled.mountedCorals.filter(m => m.socketName === m.coralAssetId)
    expect(parents).toHaveLength(23)
    const satellites = assembled.mountedCorals.filter(m => m.socketName.startsWith('reef_fresh_polyp_patch_'))
    expect(satellites).toHaveLength(POLYP_SITES.length)
    const plate = parents.find(m => m.socketName.includes('montipora'))!
    const fans = plate.root.children[0].children[0] as THREE.Mesh
    expect(fans.geometry.index!.count).toBe(4 * 36)
    const fallback = createMountedCoralFallbackObstacles(assembled.mountedCorals, REEF_FRESH_ISLAND_ID)
    expect(fallback.status).toBe('ready')
    if (fallback.status === 'ready') expect(fallback.obstacles.length + 1).toBeLessThanOrEqual(32)
    const triangles = readGlbWorldTriangles(path.join(ASSETS_ROOT, REEF_FRESH_MANIFEST.liverock.path),
      1, { x: 0, y: 0, z: 0 })
    const rock = new THREE.BufferGeometry()
    rock.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flatMap(({ a, b, c }) =>
      [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]), 3))
    const surface = new THREE.Mesh(rock, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    const patches = polypPlacements(surface)
    expect(patches).toHaveLength(POLYP_SITES.length)
    for (const patch of patches) {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(patch.quaternion)
      const ray = new THREE.Raycaster(patch.position.clone().addScaledVector(up, 0.1), up.negate())
      const [hit] = ray.intersectObject(surface)
      expect(hit?.distance, patch.name).toBeCloseTo(0.1 - patch.scale.x * 0.05, 3)
    }
    for (const mount of parents) {
      if (mount.coralAssetId.includes('tridacna')) continue // shell rests on sand
      const { x, y, z } = mount.root.position
      const colony = TERRACE_COLONIES.find(c => c.id === mount.coralAssetId)
      if (colony) {
        const [px, py, pz] = colony.reef_local_pivot_three
        expect(y).toBeCloseTo(reefFreshTerraceY(px, py))
        const mesh = mount.root.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
        expect(mesh.material.vertexColors).toBe(false)
        expect(mesh.material.userData.coralRawMasks.role).toBe('coral-rigid')
        expect(mesh.userData.reefFreshTightBounds).toBe(true)
        // Wall colonies anchor from the front. The Acropora grows from above.
        const axis = colony.tilt > 0.5 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
        const pivot = new THREE.Vector3(px, y, pz)
        const ray = new THREE.Raycaster(pivot.clone().add(axis), axis.clone().negate())
        const [hit] = ray.intersectObject(surface)
        const burial = 1 - hit!.distance
        expect(burial, colony.id).toBeGreaterThanOrEqual(0)
        expect(burial, colony.id).toBeLessThan(0.045)
        continue
      }
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0))
      const [hit] = ray.intersectObject(surface)
      expect(hit?.point.y, mount.coralAssetId).toBeGreaterThanOrEqual(y)
      expect(hit!.point.y - y, mount.coralAssetId).toBeLessThan(0.16)
    }
    surface.material.dispose()
    rock.dispose()
    const anemone = assembled.mountedCorals.find(c => c.coralAssetId === REEF_FRESH_HOST_ANEMONE_ID)
    expect(anemone).toBeDefined()
    const hosts = mountedAnemoneHosts(assembled.mountedCorals, REEF_FRESH_ISLAND_ID)
    expect(hosts).toHaveLength(1)
    expect(hosts[0]!.anchor).toBe('hostAnemone')
    expect(hosts[0]!.compatibleSpecies).toEqual(['ocellaris-clownfish'])

    // Verify sway margin is visible to measuredCoralShaderMargin
    const torch = assembled.mountedCorals.find(c => c.coralAssetId === 'coral_04_torch_euphyllia_left')!
    let torchMargin: number | undefined
    torch.root.traverse(node => {
      if (node instanceof THREE.Mesh) torchMargin = measuredCoralShaderMargin(node.geometry)
    })
    expect(torchMargin).toBeGreaterThan(0.05)

    // Verify update runs safely across playing, paused, and reducedMotion states
    assembled.update(1.5, false, false)
    assembled.update(2.5, true, false)
    assembled.update(3.5, false, true)

    // Verify applyReefFreshCoralMotion returns undefined for static coral
    const staticGeom = new THREE.BoxGeometry(0.2, 0.2, 0.2)
    const staticMesh = new THREE.Mesh(staticGeom, new THREE.MeshStandardMaterial())
    expect(applyReefFreshCoralMotion(staticMesh, { type: 'static', enabled: false })).toBeUndefined()
    expect(measuredCoralShaderMargin(staticGeom)).toBe(0)

    assembled.dispose()
    caustics.dispose()
  })

  it('substitutes only the five reduced Standard WebGPU branches and tracks each source and derivative', () => {
    const native = reefFreshAssetUrls('standard', '/', true)
    const original = reefFreshAssetUrls('standard', '/', false)
    const changed = Object.keys(native.corals).filter(id => native.corals[id] !== original.corals[id])
    expect(original.corals).toBe(REEF_FRESH_CORAL_URLS)
    expect(changed).toEqual(branchPack.assets.map(asset => asset.id))
    expect(changed).toHaveLength(5)
    expect(reefFreshAssetUrls('medium', '/sub/', true)).toEqual(reefFreshAssetUrls('medium', '/sub/'))
    expect(reefFreshAssetUrls('max', '/sub/', true)).toEqual(reefFreshAssetUrls('max', '/sub/'))
    for (const asset of branchPack.assets) {
      const bytes = fs.readFileSync(new URL(native.corals[asset.id]))
      expect(native.corals[asset.id]).toContain('branches-webgpu/' + asset.path)
      expect(bytes.length).toBe(asset.bytes)
      expect(bytes.length).toBeLessThan(fs.statSync(new URL(original.corals[asset.id])).size)
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256)
      expect(createHash('sha256').update(fs.readFileSync(asset.source)).digest('hex')).toBe(asset.sourceSha256)
    }
  })

  it('resolves ?reefQuality=medium|high|max URLs cleanly and passes real watertight/eel-cave checks on 4K medium & max live rock', () => {
    expect(resolveReefFreshQuality('')).toBe('standard')
    expect(resolveReefFreshQuality('?reefQuality=standard')).toBe('standard')
    expect(resolveReefFreshQuality('?reefQuality=medium')).toBe('medium')
    expect(resolveReefFreshQuality('?reefQuality=HIGH')).toBe('medium')
    expect(resolveReefFreshQuality('?reefQuality=max')).toBe('max')
    expect(resolveReefFreshQuality('?foo=1&reefQuality=MAX')).toBe('max')

    const stdUrls = reefFreshAssetUrls('standard', '/')
    expect(stdUrls.liverock).toBe(REEF_FRESH_LIVEROCK_URL)
    expect(stdUrls.rubble).toBe(REEF_FRESH_RUBBLE_URL)
    expect(Object.keys(stdUrls.corals)).toHaveLength(23)

    const medUrls = reefFreshAssetUrls('medium', '/sub/')
    expect(medUrls.liverock).toBe('/sub/reef-fresh-medium/reef-fresh-liverock-medium.glb')
    expect(medUrls.rubble).toBe('/sub/reef-fresh-medium/reef-fresh-rubble-medium.glb')
    // Decimated corals upgrade to reef-fresh-medium; already-100% corals reuse standard URL directly!
    expect(medUrls.corals.coral_17_tridacna_clam_rightfront).toBe('/sub/reef-fresh-medium/corals/Coral_17_Tridacna_Clam_RightFront.glb')
    expect(medUrls.corals.coral_03_montipora_plate_left).toBe(REEF_FRESH_CORAL_URLS.coral_03_montipora_plate_left)

    const medManifest = JSON.parse(fs.readFileSync(path.join(MEDIUM_ASSETS_ROOT, 'manifest.json'), 'utf8')) as {
      liverock: { path: string; bytes: number; sha256: string; texture_res: number; image_format: string }
      rubble: { path: string; bytes: number }
      upgraded_corals: Array<{ id: string; glb_path: string; bytes: number; attributes: string[] }>
      reused_standard_coral_ids: string[]
    }
    expect(medManifest.liverock.texture_res).toBe(4096)
    expect(medManifest.liverock.image_format).toBe('WEBP')
    expect(medManifest.upgraded_corals).toHaveLength(10)
    expect(medManifest.reused_standard_coral_ids).toHaveLength(9)
    const medRockPath = path.join(MEDIUM_ASSETS_ROOT, medManifest.liverock.path)
    expect(fs.statSync(medRockPath).size).toBe(medManifest.liverock.bytes)
    expect(fs.statSync(path.join(MEDIUM_ASSETS_ROOT, medManifest.rubble.path)).size).toBe(medManifest.rubble.bytes)
    for (const coral of medManifest.upgraded_corals) {
      expect(fs.statSync(path.join(MEDIUM_ASSETS_ROOT, coral.glb_path)).size).toBe(coral.bytes)
    }
    const medTriangles = readGlbWorldTriangles(medRockPath, REEF_FRESH_WIDE_LAYOUT.scale, REEF_FRESH_WIDE_LAYOUT.origin)
    const medBuilt = buildMeshCollider({
      id: `${REEF_FRESH_ISLAND_ID}-medium-rock`,
      sourceSha256: medManifest.liverock.sha256,
      units: 'meter',
      upAxis: '+Y',
      coordinateSpace: 'world',
      triangles: medTriangles,
    })
    expect(medBuilt.status).toBe('ready')
    if (medBuilt.status === 'ready') {
      expect(medBuilt.diagnostics.components).toBe(1)
      expect(medBuilt.diagnostics.boundaryEdges).toBe(0)
      expect(medBuilt.diagnostics.nonManifoldVertices).toBe(0)
    }

    const hqUrls = reefFreshAssetUrls('max', '/sub/')
    for (const { id, web, master } of TERRACE_COLONIES) {
      expect(stdUrls.corals[id]).toBe(web)
      expect(medUrls.corals[id]).toBe(web)
      expect(hqUrls.corals[id]).toBe(master)
      expect(master).not.toBe(web)
      const readMesh = (dir: string) => {
        const bytes = fs.readFileSync(path.join(dir, id + '.glb'))
        const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
        const primitive = gltf.meshes[0].primitives[0]
        expect(primitive.attributes.COLOR_0).toBeDefined()
        expect(gltf.materials[0].normalTexture).toBeDefined()
        return gltf.accessors[primitive.indices].count
      }
      expect(readMesh(path.join(ASSETS_ROOT, 'corals'))).toBe(readMesh(path.join(ASSETS_ROOT, '../corals/custom-colonies')))
    }
    expect(hqUrls.liverock).toBe('/sub/reef-fresh-hq/reef-fresh-liverock-hq.glb')
    expect(hqUrls.rubble).toBe('/sub/reef-fresh-hq/reef-fresh-rubble-hq.glb')
    expect(hqUrls.corals.coral_17_tridacna_clam_rightfront).toBe('/sub/reef-fresh-hq/corals/Coral_17_Tridacna_Clam_RightFront.glb')

    const hqManifest = JSON.parse(fs.readFileSync(path.join(HQ_ASSETS_ROOT, 'manifest.json'), 'utf8')) as {
      liverock: { path: string; bytes: number; sha256: string; texture_res: number }
      rubble: { path: string; bytes: number }
      corals: Array<{ id: string; glb_path: string; bytes: number; attributes: string[] }>
    }
    expect(hqManifest.liverock.texture_res).toBe(4096)
    expect(hqManifest.corals).toHaveLength(19)

    const hqRockPath = path.join(HQ_ASSETS_ROOT, hqManifest.liverock.path)
    const hqRubblePath = path.join(HQ_ASSETS_ROOT, hqManifest.rubble.path)
    expect(fs.statSync(hqRockPath).size).toBe(hqManifest.liverock.bytes)
    expect(fs.statSync(hqRubblePath).size).toBe(hqManifest.rubble.bytes)
    for (const coral of hqManifest.corals) {
      expect(fs.statSync(path.join(HQ_ASSETS_ROOT, coral.glb_path)).size).toBe(coral.bytes)
    }

    const hqTriangles = readGlbWorldTriangles(hqRockPath, REEF_FRESH_WIDE_LAYOUT.scale, REEF_FRESH_WIDE_LAYOUT.origin)
    const built = buildMeshCollider({
      id: `${REEF_FRESH_ISLAND_ID}-hq-rock`,
      sourceSha256: hqManifest.liverock.sha256,
      units: 'meter',
      upAxis: '+Y',
      coordinateSpace: 'world',
      triangles: hqTriangles,
    })
    expect(built.status).toBe('ready')
    if (built.status !== 'ready') return
    expect(built.diagnostics.components).toBe(1)
    expect(built.diagnostics.boundaryEdges).toBe(0)
    expect(built.diagnostics.nonManifoldEdges).toBe(0)
    expect(built.diagnostics.nonManifoldVertices).toBe(0)
    expect(built.diagnostics.inconsistentEdges).toBe(0)
    expect(built.diagnostics.duplicateFaces).toBe(0)
    expect(built.diagnostics.degenerateFaces).toBe(0)

    const residence = resolveReefFreshMorayResidence(false, new Set([REEF_FRESH_ISLAND_ID]))
    expect(residence).toBeDefined()
    if (!residence) return
    expect(queryMeshCapsule(built.collider, {
      start: residence.headAxisStart,
      end: residence.headAxisEnd,
      radiusM: SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M,
    }).status).toBe('clear')
    const rearWallEnd = reefFreshLocalToWorld({ x: 2.10, y: 0.19, z: -0.64 }, false)
    expect(queryMeshCapsule(built.collider, {
      start: residence.forebodyAxisStart,
      end: rearWallEnd,
      radiusM: 0.04,
    }).status).toBe('blocked')
  }, 20_000)

  it('keeps the open native clam ahead of the arch with its pivot buried in the same sand mound', async () => {
    const loader = new GLTFLoader().register(() => ({
      name: 'geometryOnly', loadMaterial: async () => new THREE.MeshStandardMaterial(),
    }))
    const load = async (url: string) => {
      const bytes = fs.readFileSync(url)
      return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene
    }
    const urls = reefFreshAssetUrls('max', path.resolve('public'), true)
    const liverockSource = await load(urls.liverock)
    const clam = await load(urls.corals[TRIDACNA_CLAM_CORAL_ID])
    const caustics = createCaustics(8)
    for (const webgpu of [false, true]) {
      const reef = assembleReefFreshScene({
        liverockSource, coralSources: new Map([[TRIDACNA_CLAM_CORAL_ID, clam]]),
        narrow: false, webgpu, caustics, paused: true, reducedMotion: false,
      })
      try {
        const root = reef.mountedCorals[0].root
        const foot = root.getWorldPosition(new THREE.Vector3())
        const footprints = reefFreshContactFootprints(false, webgpu)
        const y = evaluateAragoniteSandWorldY(foot.x, foot.z, false, footprints)
        expect((y - foot.y) / REEF_FRESH_WIDE_LAYOUT.scale).toBeCloseTo(.091, 5)
        expect(Math.abs(foot.z - footprints[2].z)).toBeLessThan(.012)
        if (!webgpu) {
          expect(root.position.z).toBeCloseTo(.5643, 5)
          continue
        }
        const box = new THREE.Box3().setFromObject(root, true)
        const rock = reef.reefGroup.getObjectByName('reef_fresh_live_rock') as THREE.Mesh
        const vertices = rock.geometry.getAttribute('position')
        const point = new THREE.Vector3()
        let front = -Infinity
        for (let i = 0; i < vertices.count; i++) {
          point.fromBufferAttribute(vertices, i).applyMatrix4(rock.matrixWorld)
          if (point.x < box.min.x || point.x > box.max.x || point.y > box.max.y) continue
          front = Math.max(front, point.z)
        }
        expect(Number.isFinite(front)).toBe(true)
        expect(box.min.z - front).toBeGreaterThan(.01)
      } finally {
        reef.dispose()
      }
    }
    caustics.dispose()
  })

  it('pins assembled Reef Fresh rock and coral collision, arch clearance, front/behind lanes, animated routes, and species-aware occlusion (AQ-58)', async () => {
    const originalSelf = (globalThis as { self?: unknown }).self
    if (typeof originalSelf === 'undefined') (globalThis as { self: typeof globalThis }).self = globalThis
    const originalImageLoad = THREE.ImageLoader.prototype.load
    const originalBitmapLoad = THREE.ImageBitmapLoader.prototype.load
    THREE.ImageLoader.prototype.load = function (_url, onLoad) {
      const image = { width: 1, height: 1 } as unknown as HTMLImageElement
      queueMicrotask(() => onLoad?.(image))
      return image
    }
    THREE.ImageBitmapLoader.prototype.load = function (_url, onLoad) {
      const bitmap = { width: 1, height: 1, close() {} } as unknown as ImageBitmap
      queueMicrotask(() => onLoad?.(bitmap))
      return new THREE.Texture(bitmap as unknown as HTMLImageElement)
    }

    const loader = new GLTFLoader().register(() => ({
      name: 'AQ58_REEF_FRESH_SKIP_MAT',
      loadMaterial: async () => new THREE.MeshStandardMaterial(),
    }))
    const loadGlbScene = async (glbPath: string) => {
      const bytes = fs.readFileSync(glbPath)
      const ab = new ArrayBuffer(bytes.byteLength)
      new Uint8Array(ab).set(bytes)
      return (await loader.parseAsync(ab, '')).scene
    }

    const caustics = createCaustics(16)
    try {
      const rockPath = path.join(ASSETS_ROOT, REEF_FRESH_MANIFEST.liverock.path)
      const liverockSource = await loadGlbScene(rockPath)
      const customRoot = path.resolve(process.cwd(), 'src/rendering/assets/corals/custom-colonies')
      const coralSources = new Map<string, THREE.Object3D>()
      for (const entry of REEF_FRESH_CORAL_ENTRIES) {
        coralSources.set(entry.id, await loadGlbScene(path.join(HQ_ASSETS_ROOT, entry.glb_path)))
      }
      for (const tc of TERRACE_COLONIES) {
        coralSources.set(tc.id, await loadGlbScene(path.join(customRoot, `${tc.id}.glb`)))
      }

      const assembled = assembleReefFreshScene({
        liverockSource,
        coralSources,
        narrow: false,
        caustics,
        paused: false,
        reducedMotion: false,
      })
      try {
        const nav = await createReefMeshNavigation([{
          reef: assembled.reefGroup,
          islandId: REEF_FRESH_ISLAND_ID,
          mountedCorals: assembled.mountedCorals,
        }])
        expect(nav.status).toBe('ready')
        if (nav.status !== 'ready') return
        expect(nav.diagnostics.islands[0]).toMatchObject({
          islandId: REEF_FRESH_ISLAND_ID,
          rockTriangles: 31_988,
          rockVertices: 15_962,
          rockComponents: 1,
          boundaryEdges: 0,
          nonManifoldEdges: 0,
          nonManifoldVertices: 0,
          inconsistentEdges: 0,
          duplicateFaces: 0,
          degenerateFaces: 0,
          coralMeshBoxes: 30,
        })

        const query = nav.meshNavigation.queryCapsule!
        const budget = () => ({ ...MESH_NAVIGATION_MOVEMENT_BUDGET })
        const bounds = { min: { x: -5.4, y: -2.25, z: -4.6 }, max: { x: 5.4, y: 2.35, z: 2.8 } }

        // Solid rock interiors & arch roof block conservatively
        const rightPierSolid = reefFreshLocalToWorld({ x: 1.25, y: 0.25, z: 0.0 }, false)
        expect(query(rightPierSolid, rightPierSolid, 0.01, budget())).toMatchObject({ status: 'blocked', reason: 'inside-solid' })

        // Measured in-water arch passage clears 0.40 m radius while arch roof right above is blocked
        const archStart = { x: -0.05, y: -1.84, z: -3.70 }
        const archEnd = { x: -0.05, y: -1.84, z: 0.70 }
        expect(query(archStart, archEnd, 0.40, budget()).status).toBe('clear')
        expect(query({ x: -0.05, y: -1.385, z: -3.70 }, { x: -0.05, y: -1.385, z: 0.70 }, 0.04, budget()))
          .toMatchObject({ status: 'blocked', reason: 'surface-contact' })

        // Planner routes directly through the open arch
        const directArch = findMeshRoute({
          start: archStart,
          target: archEnd,
          waterBounds: bounds,
          fishClearanceRadius: MESH_NAVIGATION_COLLISION_RADIUS_M,
          spacingM: 0.35,
          queryCapsule: query,
          budget: { ...nav.meshNavigation.budget },
        })
        expect(directArch.status).toBe('route')

        // Swept animated body capsules from the current 17-swimmer runtime envelope packet
        const envelopes = JSON.parse(fs.readFileSync(
          path.resolve(process.cwd(), 'docs/asset-evidence/aq193/runtime-fish-envelopes.json'),
          'utf8',
        )) as {
          measurements: Array<{
            id: string
            status: string
            capsuleHalfAxisM: number
            clipRadiusM: number
            flexMarginM: number
            authoredFaceMarginM: number
            combinedRadiusM: number
          }>
        }
        expect(envelopes.measurements).toHaveLength(17)
        expect(envelopes.measurements.every(m => m.status === 'bounded')).toBe(true)

        const archClipFlexClear: string[] = []
        let frontCombinedClear = 0
        let behindClipFlexClear = 0
        for (const m of envelopes.measurements) {
          const cf = m.clipRadiusM + m.flexMarginM + m.authoredFaceMarginM
          const ha = m.capsuleHalfAxisM
          const archSweep = querySweptBodyCapsule(
            query,
            { tail: { x: archStart.x, y: archStart.y, z: archStart.z - ha }, nose: { x: archStart.x, y: archStart.y, z: archStart.z + ha } },
            { tail: { x: archEnd.x, y: archEnd.y, z: archEnd.z - ha }, nose: { x: archEnd.x, y: archEnd.y, z: archEnd.z + ha } },
            cf,
            budget(),
          )
          if (archSweep.status === 'clear') archClipFlexClear.push(m.id)
          const frontSweep = querySweptBodyCapsule(
            query,
            { tail: { x: -2.0 - ha, y: 0.2, z: 1.65 }, nose: { x: -2.0 + ha, y: 0.2, z: 1.65 } },
            { tail: { x: 2.0 - ha, y: 0.2, z: 1.65 }, nose: { x: 2.0 + ha, y: 0.2, z: 1.65 } },
            m.combinedRadiusM,
            budget(),
          )
          if (frontSweep.status === 'clear') frontCombinedClear++
          const behindSweep = querySweptBodyCapsule(
            query,
            { tail: { x: -2.0 - ha, y: 0.2, z: -4.05 }, nose: { x: -2.0 + ha, y: 0.2, z: -4.05 } },
            { tail: { x: 2.0 - ha, y: 0.2, z: -4.05 }, nose: { x: 2.0 + ha, y: 0.2, z: -4.05 } },
            cf,
            budget(),
          )
          if (behindSweep.status === 'clear') behindClipFlexClear++
        }
        expect(archClipFlexClear).toHaveLength(12)
        expect(archClipFlexClear).toEqual(expect.arrayContaining([
          'ocellaris-clownfish', 'royal-gramma', 'banggai-cardinalfish', 'mandarin-dragonet',
          'blue-green-chromis', 'firefish', 'yellow-watchman-goby', 'tailspot-blenny',
          'six-line-wrasse', 'mccoskers-flasher-wrasse', 'lyretail-anthias', 'flame-angelfish',
        ]))
        expect(frontCombinedClear).toBe(17)
        expect(behindClipFlexClear).toBeGreaterThanOrEqual(16)

        // Drive real animated stepSwimmingFish transit through arch, in front of reef, and behind reef with 0 collisions
        const habitat = { bounds, obstacles: [], anchors: [], meshNavigation: nav.meshNavigation }
        const swimmer = createSwimmingFish('aq58-arch-gramma', 'royal-gramma', { ...archStart }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M, initialYaw: 0 })
        swimmer.behavior = { ...swimmer.behavior, state: 'swim', stateElapsedSeconds: 0, stateDurationSeconds: 120 }
        swimmer.routeGeneration = swimmer.behavior.navigationGeneration
        swimmer.route = [{ ...archStart }, { ...archEnd }, { x: 2.2, y: -0.8, z: 1.65 }]
        swimmer.waypoint = 1
        swimmer.targetWait = 0
        let crossedArchMid = false
        let reachedFront = false
        for (let step = 0; step < 900; step++) {
          const prev = { ...swimmer.position }
          stepSwimmingFish(swimmer, habitat, 1 / 30)
          expect(query(prev, swimmer.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status).toBe('clear')
          if (prev.z < -1.55 && swimmer.position.z >= -1.55) crossedArchMid = true
          if (swimmer.position.z > 0.65) { reachedFront = true; break }
        }
        expect(crossedArchMid).toBe(true)
        expect(reachedFront).toBe(true)

        // Behind-reef animated swim stays clear behind rockBox.min.z (-3.35)
        const rearSwimmer = createSwimmingFish('aq58-rear-chromis', 'blue-green-chromis', { x: -2.0, y: 0.1, z: -4.0 }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M, initialYaw: Math.PI / 2 })
        rearSwimmer.behavior = { ...rearSwimmer.behavior, state: 'swim', stateElapsedSeconds: 0, stateDurationSeconds: 120 }
        rearSwimmer.routeGeneration = rearSwimmer.behavior.navigationGeneration
        rearSwimmer.route = [{ x: -2.0, y: 0.1, z: -4.0 }, { x: 2.0, y: 0.1, z: -4.0 }]
        rearSwimmer.waypoint = 1
        rearSwimmer.targetWait = 0
        for (let step = 0; step < 600; step++) {
          const prev = { ...rearSwimmer.position }
          stepSwimmingFish(rearSwimmer, habitat, 1 / 30)
          expect(query(prev, rearSwimmer.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status).toBe('clear')
          if (rearSwimmer.position.x > 1.5) break
        }
        expect(rearSwimmer.position.x).toBeGreaterThan(0.5)

        // Camera-to-target hairline occlusion: solid rock blocks, arch opening & moray head & hosting clownfish clear
        const cam = { x: 0, y: 0.08, z: 11.4 }
        const leftPierSolid = reefFreshLocalToWorld({ x: -1.25, y: 0.25, z: 0.0 }, false)
        expect(query(cam, { x: leftPierSolid.x, y: leftPierSolid.y, z: -3.8 }, 0.002, { maxNodeVisits: 2048, maxTriangleTests: 4096 }).status).toBe('blocked')
        expect(query(cam, { x: archStart.x, y: archStart.y, z: -3.8 }, 0.002, { maxNodeVisits: 2048, maxTriangleTests: 4096 }).status).toBe('clear')

        const moray = resolveReefFreshMorayResidence(false, new Set([REEF_FRESH_ISLAND_ID]))!
        const morayDist = Math.hypot(cam.x - moray.headPosition.x, cam.y - moray.headPosition.y, cam.z - moray.headPosition.z)
        const morayT = (morayDist - 0.08) / morayDist
        const morayRayEnd = {
          x: cam.x + (moray.headPosition.x - cam.x) * morayT,
          y: cam.y + (moray.headPosition.y - cam.y) * morayT,
          z: cam.z + (moray.headPosition.z - cam.z) * morayT,
        }
        expect(query(cam, morayRayEnd, 0.002, { maxNodeVisits: 2048, maxTriangleTests: 4096 }).status).toBe('clear')

        const [host] = mountedAnemoneHosts(assembled.mountedCorals, REEF_FRESH_ISLAND_ID)
        expect(host).toBeDefined()
        const hostDist = Math.hypot(cam.x - host!.position.x, cam.y - host!.position.y, cam.z - host!.position.z)
        const hostT = (hostDist - 0.08) / hostDist
        const hostRayEnd = {
          x: cam.x + (host!.position.x - cam.x) * hostT,
          y: cam.y + (host!.position.y - cam.y) * hostT,
          z: cam.z + (host!.position.z - cam.z) * hostT,
        }
        expect(query(cam, hostRayEnd, 0.002, { maxNodeVisits: 2048, maxTriangleTests: 4096 })).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })
        expect(nav.meshNavigation.queryCapsuleForSpecies!['ocellaris-clownfish']!(cam, hostRayEnd, 0.002, { maxNodeVisits: 2048, maxTriangleTests: 4096 }).status).toBe('clear')

        // AQ-82 AC #2–#5: verify mounted Reef Fresh anchors, permeable branching SPS shelter zones,
        // and NaN-free / solid-rock-free active interactions across both 1440x900 (wide) and 402x874 (narrow) viewports.
        const wideAnchors = [
          ...mountedAnemoneHosts(assembled.mountedCorals, REEF_FRESH_ISLAND_ID),
          ...createReefFreshHabitatAnchors(
            [{ reef: assembled.reefGroup, islandId: REEF_FRESH_ISLAND_ID, mountedCorals: assembled.mountedCorals }],
            bounds,
            undefined,
            query,
            false,
            nav.meshNavigation.queryCapsuleForSpecies,
          ),
        ]
        const wideAnchorTypes = new Set(wideAnchors.map(a => a.anchor))
        expect(wideAnchorTypes.has('hostAnemone')).toBe(true)
        expect(wideAnchorTypes.has('branchingCoralShelter')).toBe(true)
        expect(wideAnchorTypes.has('branchingCoralRefuge')).toBe(true)
        expect(wideAnchorTypes.has('rockPerch')).toBe(true)
        expect(wideAnchorTypes.has('grazingSurface')).toBe(true)
        expect(wideAnchorTypes.has('foragingPatch')).toBe(true)
        expect(wideAnchorTypes.has('sandBurrowEntrance')).toBe(true)

        // Verify at least one mounted branching Acropora refuge sits inside the permeable upper canopy
        // (blocked for default queryCapsule as coral-envelope, clear for branching-SPS shelter species).
        const branchRefuges = wideAnchors.filter(a => a.anchor === 'branchingCoralRefuge')
        expect(branchRefuges.length).toBeGreaterThanOrEqual(4)
        const chromisQuery = nav.meshNavigation.queryCapsuleForSpecies!['blue-green-chromis']!
        const permeableBranchAnchor = branchRefuges.find(a =>
          query(a.position, a.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status === 'blocked'
          && chromisQuery(a.position, a.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status === 'clear',
        )
        expect(permeableBranchAnchor).toBeDefined()

        // AQ-240: every `coralOutcrop` anchor must remain clear under the solid default query so
        // larger reef fish (e.g. Yellow Tang) never route inside branching Acropora crowns.
        const coralOutcrops = wideAnchors.filter(a => a.anchor === 'coralOutcrop')
        expect(coralOutcrops.length).toBeGreaterThan(0)
        for (const outcrop of coralOutcrops) {
          expect(query(outcrop.position, outcrop.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status).toBe('clear')
        }

        // Exercise stepSwimmingFish active anchor interactions (anemone nesting, branching-coral sheltering,
        // rock-ledge perching, and coral-base grazing) at wide (1440x900) with zero NaN and zero solid-rock penetration.
        const wideHabitat = { bounds, obstacles: [], anchors: wideAnchors, meshNavigation: nav.meshNavigation }
        const clown = createSwimmingFish('aq82-clown', 'ocellaris-clownfish', { x: host!.position.x, y: host!.position.y + 0.08, z: host!.position.z + 0.25 }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M })
        clown.behavior = { ...clown.behavior, state: 'swim', targetAnchor: 'hostAnemone', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
        const chromis = createSwimmingFish('aq82-chromis', 'blue-green-chromis', { x: permeableBranchAnchor!.position.x, y: permeableBranchAnchor!.position.y, z: permeableBranchAnchor!.position.z + 0.22 }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M })
        chromis.behavior = { ...chromis.behavior, state: 'retreat', targetAnchor: 'branchingCoralRefuge', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
        const perchAnchor = wideAnchors.find(a => a.anchor === 'rockPerch')!
        const blenny = createSwimmingFish('aq82-blenny', 'tailspot-blenny', { x: perchAnchor.position.x, y: perchAnchor.position.y, z: perchAnchor.position.z + 0.15 }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M })
        blenny.behavior = { ...blenny.behavior, state: 'idle', targetAnchor: 'rockPerch', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
        blenny.routeGeneration = blenny.behavior.navigationGeneration
        const grazeAnchor = wideAnchors.find(a => a.anchor === 'grazingSurface')!
        const tang = createSwimmingFish('aq82-tang', 'yellow-tang', { x: grazeAnchor.position.x, y: grazeAnchor.position.y, z: grazeAnchor.position.z + 0.18 }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M })
        tang.behavior = { ...tang.behavior, state: 'forage', targetAnchor: 'grazingSurface', stateElapsedSeconds: 0, stateDurationSeconds: 60 }
        tang.routeGeneration = tang.behavior.navigationGeneration

        for (const actor of [clown, chromis, blenny, tang]) {
          const speciesQ = nav.meshNavigation.queryCapsuleForSpecies![actor.speciesId] ?? query
          for (let step = 0; step < 90; step++) {
            const prev = { ...actor.position }
            stepSwimmingFish(actor, wideHabitat, 1 / 30)
            expect([actor.position.x, actor.position.y, actor.position.z, actor.yaw, actor.pitch, actor.bank, actor.speed].every(Number.isFinite)).toBe(true)
            expect(speciesQ(prev, actor.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status).toBe('clear')
          }
        }
        expect(blenny.pitch).toBeGreaterThan(0.02)
        expect(tang.pitch).toBeLessThan(-0.05)

        // Verify narrow (402x874) Reef Fresh assembly also derives safe anchors and runs NaN-free / collision-free
        const narrowAssembled = assembleReefFreshScene({
          liverockSource,
          coralSources,
          narrow: true,
          caustics,
          paused: false,
          reducedMotion: false,
        })
        try {
          const narrowNav = await createReefMeshNavigation([{
            reef: narrowAssembled.reefGroup,
            islandId: REEF_FRESH_ISLAND_ID,
            mountedCorals: narrowAssembled.mountedCorals,
          }])
          expect(narrowNav.status).toBe('ready')
          if (narrowNav.status === 'ready') {
            const narrowBounds = { min: { x: -2.15, y: -2.25, z: -4.6 }, max: { x: 2.15, y: 2.35, z: 1.15 } }
            const narrowQ = narrowNav.meshNavigation.queryCapsule!
            const narrowAnchors = [
              ...mountedAnemoneHosts(narrowAssembled.mountedCorals, REEF_FRESH_ISLAND_ID),
              ...createReefFreshHabitatAnchors(
                [{ reef: narrowAssembled.reefGroup, islandId: REEF_FRESH_ISLAND_ID, mountedCorals: narrowAssembled.mountedCorals }],
                narrowBounds,
                undefined,
                narrowQ,
                true,
                narrowNav.meshNavigation.queryCapsuleForSpecies,
              ),
            ]
            expect(narrowAnchors.length).toBeGreaterThanOrEqual(4)
            const narrowHabitat = { bounds: narrowBounds, obstacles: [], anchors: narrowAnchors, meshNavigation: narrowNav.meshNavigation }
            const narrowChromis = createSwimmingFish('aq82-narrow-chromis', 'blue-green-chromis', { x: 0.0, y: 0.4, z: 0.5 }, MESH_NAVIGATION_COLLISION_RADIUS_M, undefined, { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M })
            const narrowSpeciesQ = narrowNav.meshNavigation.queryCapsuleForSpecies!['blue-green-chromis']!
            for (let step = 0; step < 60; step++) {
              const prev = { ...narrowChromis.position }
              stepSwimmingFish(narrowChromis, narrowHabitat, 1 / 30)
              expect([narrowChromis.position.x, narrowChromis.position.y, narrowChromis.position.z, narrowChromis.yaw, narrowChromis.pitch].every(Number.isFinite)).toBe(true)
              expect(narrowSpeciesQ(prev, narrowChromis.position, MESH_NAVIGATION_COLLISION_RADIUS_M, budget()).status).toBe('clear')
            }
          }
        } finally {
          narrowAssembled.dispose()
        }
      } finally {
        assembled.dispose()
      }
    } finally {
      caustics.dispose()
      THREE.ImageLoader.prototype.load = originalImageLoad
      THREE.ImageBitmapLoader.prototype.load = originalBitmapLoad
      if (typeof originalSelf === 'undefined') delete (globalThis as { self?: unknown }).self
    }
  }, 60_000)
})
