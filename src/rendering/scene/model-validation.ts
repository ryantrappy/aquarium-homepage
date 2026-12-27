import { Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry, type Texture } from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

export class MissingModelTexture extends Error {}

// GLTFLoader can resolve the model after an embedded image fails to decode.
// Check only slots declared by this material. Plenty of valid reef meshes
// use vertex colours or constant factors instead of textures.
function checkMaterial(model: GLTF, material: MeshBasicMaterial | MeshStandardMaterial) {
  const index = model.parser?.associations.get(material)?.materials
  if (index === undefined) return
  const def = model.parser.json.materials[index]
  const pbr = def.pbrMetallicRoughness
  function check(slot: string, declared: unknown, texture: Texture | null) {
    if (declared && !texture) {
      throw new MissingModelTexture(`Missing ${slot} texture on ${material.name || 'material ' + index}`)
    }
  }
  check('base color', pbr?.baseColorTexture, material.map)
  if (!(material instanceof MeshStandardMaterial)) return
  check('roughness', pbr?.metallicRoughnessTexture, material.roughnessMap)
  check('metalness', pbr?.metallicRoughnessTexture, material.metalnessMap)
  check('normal', def.normalTexture, material.normalMap)
  check('occlusion', def.occlusionTexture, material.aoMap)
  check('emissive', def.emissiveTexture, material.emissiveMap)
}

// Check raw positions before any skinning, sculpting or world transforms.
// Three builds the local box from the exported POSITION accessor bounds.
function checkGeometry(geometry: BufferGeometry) {
  const positions = geometry.getAttribute('position')
  if (!positions?.count || positions.itemSize !== 3) throw new Error('Missing model positions')
  const point = new Vector3()
  const bounds = geometry.boundingBox?.clone()
  // Draco quantization can round the last decoded vertex past an extreme.
  if (bounds) bounds.expandByScalar(Math.max(1, bounds.getSize(point).length()) * .001)
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i)
    if (!Number.isFinite(point.lengthSq()) || (bounds && !bounds.containsPoint(point))) {
      throw new Error(`Invalid model position at vertex ${i}`)
    }
  }
  const indices = geometry.index?.array
  if (!indices) return
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] >= positions.count) throw new Error(`Invalid model vertex index ${indices[i]}`)
  }
}

export function validateAquariumModel(model: GLTF): void {
  const checked = new Set<BufferGeometry>()
  model.scene.traverse(object => {
    if (!(object instanceof Mesh)) return
    if (!checked.has(object.geometry)) {
      checkGeometry(object.geometry)
      checked.add(object.geometry)
    }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof MeshStandardMaterial || material instanceof MeshBasicMaterial) {
        checkMaterial(model, material)
      }
    }
  })
}
