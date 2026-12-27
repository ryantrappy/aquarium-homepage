import { readFileSync } from 'node:fs'
import { Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { afterEach, expect, it, vi } from 'vitest'
import { coralViewDistance, createCoralPreview } from './coral-preview'
import { MissingModelTexture } from './model-validation'

afterEach(() => vi.unstubAllGlobals())

async function loadSpecimen() {
  const data = readFileSync(new URL('../../../public/test-assets/procedural-coral-rock.glb', import.meta.url))
  const loader = new GLTFLoader().register(() => ({
    name: 'fixture',
    loadTexture: async () => new Texture(),
  }))
  const model = await loader.parseAsync(Uint8Array.from(data).buffer, '')
  const mesh = model.scene.getObjectByProperty('isMesh', true) as Mesh
  return { model, mesh, material: mesh.material as MeshStandardMaterial }
}

it('measures the exported triangles, texture bindings and dimensions of the coral GLB', async () => {
  const { model, mesh } = await loadSpecimen()
  const group = new Group()
  const studio = createCoralPreview(group)
  const { measurements, radius } = studio.receive(model)!
  expect(measurements).toEqual({
    vertices: 15902,
    triangles: 30720,
    dimensionsM: [2.014, 2.071, 2.085],
    maps: ['Base color', 'Roughness', 'Normal'],
  })
  // Every point of the rotating specimen lies inside the fitted sphere.
  group.updateMatrixWorld()
  const pos = mesh.geometry.getAttribute('position')
  const point = new Vector3()
  let furthest = 0
  for (let i = 0; i < pos.count; i++) {
    furthest = Math.max(furthest, point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).length())
  }
  expect(furthest).toBeCloseTo(radius, 6)
  for (const aspect of [0.8, 1.25]) {
    const camera = new PerspectiveCamera(42, aspect, 0.05, 50)
    camera.position.z = coralViewDistance(radius, aspect, camera.fov)
    camera.updateMatrixWorld()
    const tangentZ = radius ** 2 / camera.position.z
    const tangentXY = Math.sqrt(radius ** 2 - tangentZ ** 2)
    const edge = new Vector3(tangentXY, 0, tangentZ).project(camera).x
    const top = new Vector3(0, tangentXY, tangentZ).project(camera).y
    expect(Math.max(edge, top)).toBeLessThan(1)
    expect(Math.max(edge, top)).toBeGreaterThan(0.9)
  }
  studio.dispose()
})

it.each(['mounted', 'late', 'invalid'])('releases the %s specimen and closes shared images once', async phase => {
  const { model, mesh, material } = await loadSpecimen()
  const group = new Group()
  const studio = createCoralPreview(group)
  class Bitmap { close = vi.fn() }
  vi.stubGlobal('ImageBitmap', Bitmap)
  const image = new Bitmap()
  material.map!.source.data = image
  material.roughnessMap!.source.data = image
  const releases = [mesh.geometry, material, material.map!, material.roughnessMap!].map(resource => vi.spyOn(resource, 'dispose'))
  if (phase === 'invalid') {
    material.normalMap = null
    expect(() => studio.receive(model)).toThrow(MissingModelTexture)
  } else if (phase === 'late') {
    studio.dispose()
    expect(studio.receive(model)).toBeUndefined()
  } else {
    studio.receive(model)
    expect(group.children).toContain(model.scene)
    expect(image.close).not.toHaveBeenCalled()
  }
  studio.dispose()
  expect(group.children).toHaveLength(0)
  for (const dispose of releases) expect(dispose).toHaveBeenCalledTimes(1)
  expect(image.close).toHaveBeenCalledTimes(1)
})
