import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { expect, it } from 'vitest'
import { MeshStandardNodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { modelUrls } from './fish-models'
import { preparePectoralSweep } from './webgpu-fish-fins'
import { createFishClipPlayer } from './fish-animation'
import { projectFishBodyBounds } from './fish-link-projection'
import { fishSurfaceRoots } from './fish-surface-parts'
import { prepareBlueTang } from './webgpu-blue-tang'
import { prepareYellowTang } from './webgpu-yellow-tang'
import { bindWebGPUSpeciesDisplay, prepareWebGPUMedianFinDisplay } from './webgpu-species-display'

const wrasse = 'mccoskers-flasher-wrasse'
const loader = new GLTFLoader().register(() => ({
  name: 'skipTextures',
  loadMaterial: async (index: number) => new THREE.MeshStandardMaterial({
    name: index === 0 ? 'fish_body' : 'pectoral_fin', side: THREE.DoubleSide,
  }),
}))

it.each([wrasse, 'blue-tang', 'yellow-tang', 'desjardins-sailfin-tang'])(
  'fits the %s fin fold inside its authored radius and picks the current silhouette',
  async species => {
    const bytes = readFileSync(new URL(modelUrls[species]))
    const { scene, animations: [clip] } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
    preparePectoralSweep(species, scene, clip)
    const baseline = clone(scene)
    expect(bindWebGPUSpeciesDisplay(species, baseline, 0)).toBeUndefined()
    if (species === 'blue-tang') prepareBlueTang(scene)
    if (species === 'yellow-tang') prepareYellowTang(scene)
    prepareWebGPUMedianFinDisplay(species, scene)
    const model = clone(scene)
    const display = bindWebGPUSpeciesDisplay(species, model, 0)
    expect(display).toBeDefined()
    const mesh = model.getObjectsByProperty('isSkinnedMesh', true).find(object =>
      (object as THREE.SkinnedMesh).morphTargetInfluences !== undefined) as THREE.SkinnedMesh
    const positions = mesh.geometry.getAttribute('position')
    const movement = mesh.geometry.morphAttributes.position![0]
    const weights = mesh.morphTargetInfluences!
    expect(weights).toEqual([1])
    const part = fishSurfaceRoots(mesh.geometry)
    const moving = new Set<number>()
    let dorsal = 0
    let anal = 0
    for (let i = 0; i < positions.count; i++) {
      if (positions.getY(i) > 0) dorsal = Math.max(dorsal, -movement.getY(i))
      if (positions.getY(i) < 0) anal = Math.max(anal, movement.getY(i))
      expect(movement.getX(i)).toBe(0)
      expect(movement.getZ(i)).toBeLessThanOrEqual(0)
      if (movement.getY(i)) {
        moving.add(part(i))
        expect(Math.abs(positions.getX(i))).toBeLessThan(0.014)
        expect(positions.getZ(i) + movement.getZ(i)).toBeGreaterThan(-0.64)
      }
      expect(Math.abs(positions.getY(i) + movement.getY(i))).toBeLessThanOrEqual(Math.abs(positions.getY(i)))
    }
    // One dorsal sail, plus separate pennant and anal fin on the wrasse.
    expect(moving.size).toEqual(species === wrasse ? 3 : 1)
    for (const root of moving) {
      const sheet = new THREE.Box3()
      const point = new THREE.Vector3()
      for (let i = 0; i < positions.count; i++) {
        if (part(i) === root) sheet.expandByPoint(point.fromBufferAttribute(positions, i))
      }
      expect(sheet.max.x - sheet.min.x).toBeLessThan(0.025)
      expect(sheet.min.y * sheet.max.y).toBeGreaterThan(0)
    }
    expect(dorsal).toBeGreaterThan(0.035)
    if (species === wrasse) expect(anal).toBeGreaterThan(0.02)
    else expect(anal).toBe(0)

    const player = createFishClipPlayer(model, clip)
    const local = new THREE.Vector3()
    const radius = () => {
      let measure = 0
      for (let i = 0; i < positions.count; i++) {
        mesh.getVertexPosition(i, local)
        measure = Math.max(measure, Math.hypot(local.x, local.y, Math.max(0, Math.abs(local.z) - 0.68)))
      }
      return measure
    }
    for (let frame = 0; frame < 16; frame++) {
      player.seek(frame / 16 * clip.duration)
      model.updateMatrixWorld(true)
      weights[0] = 0
      const full = radius()
      weights[0] = 1
      expect(radius()).toBeLessThanOrEqual(full + 0.0001)
    }

    player.seek(0)
    model.updateMatrixWorld(true)
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100)
    camera.position.set(4, 0, 0)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld(true)
    const measure = () => projectFishBodyBounds(model, camera, 1440, 900, local)!
    const folded = measure()
    weights[0] = 0
    const open = measure()
    expect(open.y).toBeLessThan(folded.y - 1)
    // A finite, full draw range forces exact triangle enumeration. Check
    // the fast live label path against that reference during the stroke.
    const primitives = model.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]
    for (const weight of [0, 0.5, 1]) {
      weights[0] = weight
      const fast = measure()
      for (const part of primitives) part.geometry.setDrawRange(0, part.geometry.index!.count)
      const exact = measure()
      for (const part of primitives) part.geometry.setDrawRange(0, Infinity)
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(fast[key] - exact[key])).toBeLessThan(1)
      }
    }
    weights[0] = 0

    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-1, 0, 0))
    const finTriangles: THREE.Vector3[] = []
    const index = mesh.geometry.index!
    const triangle = new THREE.Vector3()
    for (let corner = 0; corner < index.count; corner += 3) {
      const tri = [index.getX(corner), index.getX(corner + 1), index.getX(corner + 2)]
      if (!tri.every(vertex => movement.getY(vertex) < -0.02)) continue
      triangle.set(0, 0, 0)
      for (const vertex of tri) triangle.add(mesh.getVertexPosition(vertex, local))
      finTriangles.push(triangle.clone().multiplyScalar(1 / 3))
    }
    finTriangles.sort((a, b) => b.y - a.y)
    const selectedTip = finTriangles.slice(0, 64).find(tri => {
      ray.ray.origin.set(4, tri.y, tri.z)
      weights[0] = 0
      if (!ray.intersectObject(mesh).length) return false
      weights[0] = 1
      return ray.intersectObject(mesh).length === 0
    })
    expect(selectedTip).toBeDefined()
    ray.ray.origin.set(4, selectedTip!.y, selectedTip!.z)
    weights[0] = 0
    expect(ray.intersectObject(mesh).length).toBeGreaterThan(0)
    player.dispose()
  },
)

it('binds the grouper camouflage value to native pigment and emission without altering the source material', () => {
  const renderer = { library: {
    fromMaterial: () => new MeshStandardNodeMaterial(),
  } } as unknown as WebGPURenderer
  const library = createSurfaceLibrary(renderer, new THREE.CubeTexture(), new THREE.DataTexture())
  const camouflage = { value: 0.82 }
  const material = new THREE.MeshStandardMaterial({ color: '#824731' })
  library.bind(material, { fishCamouflage: camouflage })
  const node = renderer.library.fromMaterial(material) as MeshStandardNodeMaterial
  const hasLiveCamouflage = (output: Node | null) => {
    let found = false
    output?.traverse(child => {
      if ('object' in child && child.object === camouflage) found = true
    })
    return found
  }
  expect(hasLiveCamouflage(node.colorNode)).toBe(true)
  expect(hasLiveCamouflage(node.emissiveNode)).toBe(true)
  expect(material.color.getHexString()).toBe('824731')
  material.dispose()
})
