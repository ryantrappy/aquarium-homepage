import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
// @ts-expect-error Run the offline baker directly without a declaration file.
import { colonyFaces, visibleFaces } from '../../../scripts/reef-overview.mjs'
import webglMasks from '../assets/reef-fresh/overview.json'
import nativeMasks from '../assets/reef-fresh/overview-webgpu.json'
import { createCaustics } from './caustics'
import { assembleReefFreshScene, reefFreshAssetUrls } from './reef-fresh'
import { OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import {
  WEBGPU_MAIN_RENDER_TARGET_TAG,
  installOverviewIndex,
  overviewEye,
  overviewSignature,
} from './reef-overview'

describe('conservative colony visibility bake', () => {
  // Two triangles meet along the diagonal, with separate vertices at a UV seam.
  // A small third triangle crosses that seam behind them.
  function bake(depth = 2, corner = [0, 1], tip = 0.56) {
    const projected = new Float64Array([
      0, 0, 1, 1, 0, 1, 1, 1, 1,
      0, 0, 1, ...corner, 1, 1, 1, 1,
      0.45, 0.45, depth, 0.55, 0.45, depth, 0.5, tip, depth,
    ])
    const mask = visibleFaces(projected, [0, 1, 2, 3, 4, 5, 6, 7, 8], 64)
    return mask[0]
  }

  it('joins opposite sides of a seam even with reversed winding', () => {
    expect(bake()).toBe(0b011)
  })

  it('retains near-depth ties, exposed tips and gaps at a fold', () => {
    expect(bake(1.0001)).toBe(0b111)
    expect(bake(2, [0, 1], 1.001)).toBe(0b111)
    expect(bake(2, [0.7, 0.3])).toBe(0b111)
  })

  it('never culls a moving arm or lets it hide a rigid face behind it', () => {
    const points = new Float64Array([
      0, 0, 1, 1, 0, 1, .5, 1, 1,
      .45, .3, 2, .55, .3, 2, .5, .4, 2,
    ])
    const order = new Uint16Array([0, 1, 2, 3, 4, 5])
    const motion = new THREE.Int8BufferAttribute(new Int8Array(24), 4, true)
    expect(colonyFaces(points.slice(), order, motion, 64)[0]).toBe(1)
    // Soft tip behind a static wall.
    motion.setW(5, .5)
    expect(colonyFaces(points.slice(), order, motion, 64)[0]).toBe(3)
    // The moving shoulder crosses in front of the wall.
    motion.setW(5, 0)
    motion.setW(2, -.5)
    expect(colonyFaces(points.slice(), new Uint16Array([3, 4, 5, 0, 1, 2]), motion, 64)[0]).toBe(3)
  })
})

function fixture() {
  const geometry = new THREE.PlaneGeometry()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))
  mesh.userData.shaftStaticOccluder = true
  const source = geometry.index!
  const bits = String.fromCharCode(2)
  const record = { faces: btoa(bits), signature: overviewSignature(mesh, bits) }
  const camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES)
  camera.position.copy(overviewEye)
  const scene = new THREE.Scene()
  const renderer = { domElement: { height: 1800 }, getRenderTarget: (): unknown => null }
  const args = [renderer as unknown as THREE.WebGLRenderer, scene, camera, geometry, mesh.material, new THREE.Group()] as const
  const before = () => mesh.onBeforeRender(...args)
  const after = () => mesh.onAfterRender(...args)
  return { mesh, geometry, source, record, camera, scene, renderer, before, after }
}

describe('Max overview index', () => {
  it('draws the selected faces only during a main pass and restores the original index even on interruption', () => {
    const { mesh, geometry, source, record, before, after } = fixture()
    const restore = installOverviewIndex(mesh, record)!
    expect(geometry.index).toBe(source)
    before()
    expect(geometry.index!.array).toEqual(source.array.slice(3))
    after()
    expect(geometry.index).toBe(source)
    before()
    restore()
    expect(geometry.index).toBe(source)
  })

  it('keeps the original order for reflections, depth overrides, small buffers, zoom and moved geometry', () => {
    const { mesh, geometry, source, record, camera, scene, renderer, before } = fixture()
    expect(installOverviewIndex(mesh, record)).toBeDefined()
    const expectFull = () => {
      before()
      expect(geometry.index).toBe(source)
    }
    renderer.getRenderTarget = () => ({})
    expectFull()
    renderer.getRenderTarget = () => ({ texture: { name: WEBGPU_MAIN_RENDER_TARGET_TAG } })
    before()
    expect(geometry.index!.array).toEqual(source.array.slice(3))
    mesh.onAfterRender(renderer as unknown as THREE.WebGLRenderer, scene, camera, geometry, mesh.material, new THREE.Group())
    expect(geometry.index).toBe(source)
    // WebGPU passes a converted NodeMaterial as `surface` while `mesh.material` remains the source material.
    mesh.onBeforeRender(
      renderer as unknown as THREE.WebGLRenderer,
      scene,
      camera,
      geometry,
      { isNodeMaterial: true } as unknown as THREE.Material,
      new THREE.Group(),
    )
    expect(geometry.index!.array).toEqual(source.array.slice(3))
    mesh.onAfterRender(renderer as unknown as THREE.WebGLRenderer, scene, camera, geometry, mesh.material, new THREE.Group())
    expect(geometry.index).toBe(source)
    renderer.getRenderTarget = () => null
    scene.overrideMaterial = new THREE.MeshDepthMaterial()
    expectFull()
    scene.overrideMaterial = null
    renderer.domElement.height = 600
    expectFull()
    renderer.domElement.height = 1800
    camera.position.z -= 0.01
    expectFull()
    camera.position.copy(overviewEye)
    mesh.material.transparent = true
    expectFull()
    mesh.material.transparent = false
    mesh.matrixWorld.makeTranslation(0, 1, 0)
    expectFull()
    mesh.matrixWorld.identity()
    geometry.attributes.position.needsUpdate = true
    expectFull()
  })

  it('rejects moving colonies, invalid mask data and stale geometry or placement', () => {
    const { mesh, geometry, record } = fixture()
    mesh.userData.shaftStaticOccluder = false
    expect(installOverviewIndex(mesh, record)).toBeUndefined()
    mesh.userData.shaftStaticOccluder = true
    expect(installOverviewIndex(mesh, { ...record, faces: '?' })).toBeUndefined()
    expect(installOverviewIndex(mesh, { ...record, faces: btoa(String.fromCharCode(1)) })).toBeUndefined()
    mesh.matrixWorld.makeTranslation(1, 0, 0)
    expect(installOverviewIndex(mesh, record)).toBeUndefined()
    mesh.matrixWorld.identity()
    geometry.attributes.position.setX(0, 3)
    expect(installOverviewIndex(mesh, record)).toBeUndefined()
  })
})

it.each([true, false])('matches each Max mask and assembled world transform (WebGPU %s)', async webgpu => {
  const masks = webgpu ? nativeMasks : webglMasks
  expect(Object.keys(masks)).toEqual(Object.keys(webglMasks))
  const loader = new GLTFLoader().register(parser => ({
    name: 'overview-test-skip-images',
    loadMaterial: async (index: number) => new THREE.MeshStandardMaterial({
      side: parser.json.materials[index].doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    }),
  }))
  const sources = new Map<string, THREE.Object3D>()
  const urls = reefFreshAssetUrls('max', 'public/')
  for (const id of Object.keys(masks)) {
    const bytes = readFileSync(urls.corals[id])
    sources.set(id, (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene)
  }
  const assembly = assembleReefFreshScene({
    liverockSource: new THREE.Group(), coralSources: sources, overviewFaces: masks, webgpu,
    narrow: false, caustics: createCaustics(8), paused: false, reducedMotion: false,
  })
  const { camera, renderer, scene } = fixture()
  let skipped = 0
  assembly.reefGroup.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return
    const source = mesh.geometry.index
    mesh.onBeforeRender(renderer as unknown as THREE.WebGLRenderer, scene, camera, mesh.geometry, mesh.material, new THREE.Group())
    expect(mesh.geometry.index.count, mesh.name).toBeLessThan(source.count)
    const motion = mesh.geometry.getAttribute('branchPolyp')
    if (motion) {
      const first = Math.floor(source.array.findIndex((i: number) => motion.getW(i) !== 0) / 3) * 3
      expect(first).toBeGreaterThan(0)
      const visible = mesh.geometry.index.array
      const offset = visible.length - (source.count - first)
      let lost = 0
      for (let i = first; i < source.count; i++) if (source.array[i] !== visible[offset + i - first]) lost++
      expect(lost, mesh.name).toBe(0)
    }
    skipped += (source.count - mesh.geometry.index.count) / 3
    assembly.restoreOverviewIndices?.()
    expect(mesh.geometry.index).toBe(source)
  })
  expect(skipped).toBe(webgpu ? 647871 : 651643)
  assembly.dispose()
}, 20_000) // Loads and assembles every real Max colony, including its procedural geometry.
