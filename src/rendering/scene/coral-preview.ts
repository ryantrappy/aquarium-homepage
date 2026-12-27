import { Box3, MathUtils, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { disposeTree } from './dispose-tree'
import { validateAquariumModel } from './model-validation'

export type CoralMeasurements = {
  vertices: number
  triangles: number
  dimensionsM: number[]
  maps: string[]
}

// Fit the rotating specimen on the shorter axis with a little room at the rim.
// A bounding sphere works at every angle, including when the viewer orbits.
export function coralViewDistance(radius: number, aspect: number, fovDegrees: number) {
  const halfAngle = Math.atan(Math.tan(MathUtils.degToRad(fovDegrees) / 2) * Math.min(1, aspect))
  return 1.08 * radius / Math.sin(halfAngle)
}

function measureCoral(model: GLTF) {
  validateAquariumModel(model)
  const box = new Box3().setFromObject(model.scene)
  const center = box.getCenter(new Vector3())
  const materials = new Set<MeshStandardMaterial>()
  const point = new Vector3()
  let vertices = 0, triangles = 0, radiusSq = 0
  model.scene.traverse(object => {
    if (!(object instanceof Mesh)) return
    const positions = object.geometry.getAttribute('position')
    vertices += positions.count
    triangles += (object.geometry.index?.count ?? positions.count) / 3
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld)
      radiusSq = Math.max(radiusSq, point.distanceToSquared(center))
    }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof MeshStandardMaterial) materials.add(material)
    }
  })
  if (!radiusSq || !Number.isFinite(radiusSq) || !Number.isInteger(triangles)) throw new Error('Invalid coral mesh')
  const maps = []
  const surfaces = [...materials]
  if (surfaces.some(material => material.map)) maps.push('Base color')
  if (surfaces.some(material => material.roughnessMap)) maps.push('Roughness')
  if (surfaces.some(material => material.normalMap)) maps.push('Normal')
  model.scene.position.sub(center)
  const measurements: CoralMeasurements = {
    vertices, triangles, maps,
    dimensionsM: box.getSize(point).toArray().map(value => Number(value.toFixed(3))),
  }
  return { measurements, radius: Math.sqrt(radiusSq), materials: surfaces }
}

// The loader may deliver its GLB after the user has closed the turntable.
// Dispose that result without mounting it or updating a newer preview.
export function createCoralPreview(group: Group) {
  let disposed = false
  return {
    receive(model: GLTF) {
      if (disposed) {
        disposeTree(model.scene)
        return
      }
      try {
        const preview = measureCoral(model)
        group.add(model.scene)
        return preview
      } catch (error) {
        disposeTree(model.scene)
        throw error
      }
    },
    dispose() {
      disposed = true
      disposeTree(group)
      group.clear()
    },
  }
}
