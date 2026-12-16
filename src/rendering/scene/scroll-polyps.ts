import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CoralSkin } from './coral-skin'

// The six whorls share a packed growth mask. Green is the cubed profile
// coordinate, so the growing lip at .28 and the underside stay bare.
// Choose unevenly spaced attachment points from the actual upper faces.
export function extendScrollPolyps(source: THREE.BufferGeometry): THREE.BufferGeometry | undefined {
  const { position, normal, color, uv } = source.attributes
  if (!source.index || !position || !normal || !uv || !(color?.array instanceof Uint16Array) || !color.normalized) return
  const sites = new Map<number, { index: number, seed: number }>()
  for (let i = 0; i < position.count; i++) {
    if (color.getY(i) < .034 || normal.getY(i) < .18) continue
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const key = Math.floor(x * 51) + 64 * Math.floor(y * 51) + 4096 * Math.floor(z * 51)
    const seed = Math.sin(x * 383 + y * 529 + z * 293) * 754.73
    const rank = seed - Math.floor(seed)
    if (rank < .57 && rank < (sites.get(key)?.seed ?? 1)) sites.set(key, { index: i, seed: rank })
  }
  if (!sites.size) return
  const skin = new CoralSkin(4)
  const u = new THREE.Vector3(), v = new THREE.Vector3(), axis = new THREE.Vector3()
  const base = new THREE.Vector3(), point = new THREE.Vector3()
  const pigment = new THREE.Color()
  for (const { index, seed } of sites.values()) {
    const phase = seed * 37
    const spread = .5 + .5 * Math.cos(phase * 3)
    const radius = .0034 + .0033 * spread
    const count = 9 + Math.floor(3 * spread)
    base.fromBufferAttribute(position, index)
    axis.fromBufferAttribute(normal, index).normalize()
    u.set(1, 0, 0).cross(axis).normalize()
    v.crossVectors(axis, u)
    // Alternate the long and short ends of the final ring. Each lobe
    // narrows to a point on its way back to the recessed oral disc.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < count * 2; i++) {
        const a = phase + i * Math.PI / count
        const c = Math.cos(a), s = Math.sin(a)
        const tip = row === 1 && i % 2 === 0
        const length = tip ? 1.11 + .23 * Math.sin(a * 5 + phase) : row ? .46 : .31
        const height = row === 0 ? -.23 : tip ? .74 + .29 * Math.cos(a * 3) : .41
        point.copy(base).addScaledVector(u, radius * length * c).addScaledVector(v, radius * length * s)
          .addScaledVector(axis, height * radius)
        // Red is unused by the original material. Store extension there
        // and sample the plate directly below each polyp for its pigment.
        pigment.setRGB(tip ? 1 : row ? .51 : .25, color.getY(index), spread)
        skin.point(point, uv.getX(index) + c * length * .002, uv.getY(index) + s * length * .002, 0, 0, pigment)
      }
      if (row) skin.join(count * 2)
    }
    point.copy(base).addScaledVector(axis, radius * .18)
    skin.point(point, uv.getX(index), uv.getY(index), 0, 0, pigment.setRGB(.31, color.getY(index), spread))
    skin.close(count * 2)
  }
  // Keep a single draw and preserve the authored normal seams on the plates.
  const polyps = skin.geometry()
  polyps.deleteAttribute('uv1')
  const mask = polyps.getAttribute('color')
  const packed = Uint16Array.from(mask.array, n => Math.round(n * 65535))
  polyps.setAttribute('color', new THREE.Uint16BufferAttribute(packed, 4, true))
  return mergeGeometries([source, polyps]) ?? undefined
}
