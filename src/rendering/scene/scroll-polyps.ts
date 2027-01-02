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
    const patchMask = .5 + .5 * Math.sin(43 * x + 27 * y) * Math.cos(52 * z - 18 * x)
    const seed = Math.sin(x * 383 + y * 529 + z * 293) * 754.73
    const rank = seed - Math.floor(seed)
    if (rank < .46 + .24 * patchMask && rank < (sites.get(key)?.seed ?? 1)) sites.set(key, { index: i, seed: rank })
  }
  if (!sites.size) return
  const skin = new CoralSkin(4)
  const u = new THREE.Vector3(), v = new THREE.Vector3(), axis = new THREE.Vector3()
  const base = new THREE.Vector3(), point = new THREE.Vector3()
  const pigment = new THREE.Color()
  for (const { index, seed } of sites.values()) {
    const phase = seed * 37
    const spread = .5 + .5 * Math.cos(phase * 3)
    // A shared expansion field follows adjacent folds. Recessed groups
    // stay small while nearby exposed colonies develop wider crowns.
    base.fromBufferAttribute(position, index)
    const patch = .5 + .5 * Math.sin(43 * base.x + 27 * base.y) * Math.cos(52 * base.z - 18 * base.x)
    const radius = .00225 + .00255 * spread + .00255 * patch
    const opening = .5 + .5 * Math.sin(phase * 4.3)
    const count = 12
    const hue = .68 * patch + .16 * (1 + Math.cos(phase * 2.7))
    axis.fromBufferAttribute(normal, index).normalize()
    u.set(1, 0, 0).cross(axis).normalize()
    v.crossVectors(axis, u)
    // Keep the foot buried. Narrow the wall before the lobed upper lip,
    // then dip the centre below it. Red encodes the tissue profile.
    for (let row = 0; row < 3; row++) {
      pigment.setRGB(row === 2 ? 1 : row ? .41 : .07, color.getY(index), row ? hue : color.getZ(index))
      for (let i = 0; i < count; i++) {
        const a = phase + i * 2 * Math.PI / count
        const c = Math.cos(a), s = Math.sin(a)
        const lobe = (i % 2) * (.48 + .46 * opening + .34 * patch)
        const length = row === 0 ? 1.56 : row === 1 ? .84 : .46 + .19 * opening + .50 * lobe
        const height = row === 0 ? -.14 : row === 1 ? .46 : .72 + .84 * lobe + .12 * Math.cos(a * 3 + phase)
        point.copy(base).addScaledVector(u, radius * length * c).addScaledVector(v, radius * length * s)
          .addScaledVector(axis, height * radius)
        skin.point(point, uv.getX(index) + c * length * .002, uv.getY(index) + s * length * .002, 0, 0, pigment)
      }
      if (row) skin.join(count)
    }
    point.copy(base).addScaledVector(axis, radius * .29)
    skin.point(point, uv.getX(index), uv.getY(index), 0, 0, pigment.setRGB(.27, color.getY(index), hue))
    skin.close(count)
  }
  // Keep a single draw and preserve the authored normal seams on the plates.
  const polyps = skin.geometry()
  polyps.deleteAttribute('uv1')
  const mask = polyps.getAttribute('color')
  const packed = Uint16Array.from(mask.array, n => Math.round(n * 65535))
  polyps.setAttribute('color', new THREE.Uint16BufferAttribute(packed, 4, true))
  return mergeGeometries([source, polyps]) ?? undefined
}
