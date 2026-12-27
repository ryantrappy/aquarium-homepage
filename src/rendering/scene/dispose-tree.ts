import * as THREE from 'three'

export function disposeTree(root: THREE.Object3D, borrowedEnvironment?: THREE.Texture) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>()
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    geometries.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material)
      // Role materials borrow the scene's PMREM target; the scene owner releases
      // it once. Source albedo/normal/etc. textures remain asset-owned here.
      for (const value of Object.values(material)) if (value instanceof THREE.Texture && value !== borrowedEnvironment) textures.add(value)
    }
    if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose()
  })
  geometries.forEach(value => value.dispose()); materials.forEach(value => value.dispose())
  const bitmaps = new Set<ImageBitmap>()
  for (const texture of textures) {
    texture.dispose()
    // Cloned maps can share a decoded image even when their samplers differ.
    if (typeof ImageBitmap !== 'undefined' && texture.source.data instanceof ImageBitmap) bitmaps.add(texture.source.data)
  }
  bitmaps.forEach(bitmap => bitmap.close())
}
