import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CoralSkin } from './coral-skin'

// Operate on the merged WebGPU copy. Ripple both sides of a split bevel
// together. The same spatial field must meet across the authored UV seams.
export function finishMontipora(plates: THREE.BufferGeometry) {
  const { position, normal, uv, plateMargin } = plates.attributes
  // The rosette stream matches the static plate layout only. Retain
  // replacement meshes with other attributes (e.g. a second UV set).
  if (!plates.index || !position || !normal || !uv || !plateMargin ||
      Object.keys(plates.attributes).length !== 4 ||
      [position, normal, uv, plateMargin].some(a => !(a.array instanceof Float32Array))) return plates
  const skin = new CoralSkin()
  const occupied = new Set<number>()
  const base = new THREE.Vector3(), axis = new THREE.Vector3(), point = new THREE.Vector3()
  const u = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    base.fromBufferAttribute(position, i)
    const { x, y, z } = base
    if (y < .16) continue
    const wave = Math.sin(83 * x + 57 * z + 31 * y) + .48 * Math.cos(115 * z - 149 * x)
    const rim = plateMargin.getX(i)
    base.y += (.0016 + .0034 * Math.min(1, 2 * rim)) * wave
    position.setY(i, base.y)
    if (rim || normal.getY(i) < .52) continue
    const key = Math.floor(x * 54) + 128 * Math.floor(y * 54) + 16384 * Math.floor(z * 54)
    if (occupied.has(key)) continue
    occupied.add(key)
    axis.fromBufferAttribute(normal, i).normalize()
    u.set(1, 0, 0).cross(axis).normalize()
    v.crossVectors(axis, u)
    const radius = .00325 + .00105 * Math.sin(key * 11)
    // A lush fluted polyp rosette with alternating extended and withdrawn tips.
    // Negative margin values distinguish its tissue from the pale growth bevel.
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 10; k++) {
        const a = k * Math.PI / 5 + wave
        const tip = row && k % 2
        const spread = radius * (tip ? 1.28 : row ? .62 : .94)
        const height = row ? (tip ? 1.18 + .32 * Math.sin(a * 3) : .50) : -.42
        point.copy(base).addScaledVector(axis, height * radius)
          .addScaledVector(u, spread * Math.cos(a)).addScaledVector(v, spread * Math.sin(a))
        skin.point(point, uv.getX(i), uv.getY(i), tip ? -1 : row ? -.45 : 0, 0)
      }
    }
    skin.join(10)
    skin.point(point.copy(base).addScaledVector(axis, .19 * radius), uv.getX(i), uv.getY(i), -.12, 0)
    skin.close(10)
  }
  plates.computeBoundingBox()
  plates.computeBoundingSphere()
  if (!skin.vertexCount) return plates
  const polyps = skin.geometry()
  const profile = polyps.getAttribute('uv1')
  polyps.setAttribute('plateMargin', new THREE.Float32BufferAttribute(
    Float32Array.from({ length: profile.count }, (_, i) => profile.getX(i)), 1))
  polyps.deleteAttribute('uv1')
  const merged = mergeGeometries([plates, polyps])
  if (!merged) return plates
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
