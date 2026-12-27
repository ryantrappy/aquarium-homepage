import { readFileSync } from 'node:fs'
import { BoxGeometry, Mesh, MeshStandardMaterial, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { MissingModelTexture, validateAquariumModel } from './model-validation'

// Keep the real primitive/material associations. GLTFLoader resolves a failed
// image dependency to null, even when the rest of the GLB parses successfully.
async function loadTang() {
  const bytes = readFileSync(new URL('../assets/fish/yellow-tang.glb', import.meta.url))
  const loader = new GLTFLoader().register(() => ({
    name: 'fixture',
    loadTexture: async () => new Texture(),
  }))
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '')
}

it.each(['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'] as const)(
  'detects a missing declared %s after a successful GLB parse',
  async slot => {
    const model = await loadTang()
    const mesh = model.scene.getObjectByProperty('isMesh', true) as Mesh
    const material = mesh.material as MeshStandardMaterial
    expect(material[slot]).toBeInstanceOf(Texture)
    material[slot] = null
    expect(() => validateAquariumModel(model)).toThrow(MissingModelTexture)
  },
)

it('accepts mapped and untextured meshes, including small quantization errors', async () => {
  const model = await loadTang()
  const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  model.scene.add(mesh)
  mesh.geometry.computeBoundingBox()
  const box = mesh.geometry.boundingBox!
  const before = box.clone()
  mesh.geometry.getAttribute('position').setX(0, box.max.x + .0001)
  validateAquariumModel(model)
  expect(box.equals(before)).toBe(true)
})

it.each([Number.NaN, Infinity, -120])('rejects an invalid decoded position (%s) before deformation', async value => {
  const model = await loadTang()
  const mesh = model.scene.getObjectByProperty('isMesh', true) as Mesh
  mesh.geometry.getAttribute('position').setX(0, value)
  expect(() => validateAquariumModel(model)).toThrow(/vertex 0/)
})

it('rejects an index outside the decoded position buffer', async () => {
  const model = await loadTang()
  const mesh = model.scene.getObjectByProperty('isMesh', true) as Mesh
  mesh.geometry.index!.setX(0, mesh.geometry.attributes.position.count)
  expect(() => validateAquariumModel(model)).toThrow(/vertex index/)
})
