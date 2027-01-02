import * as THREE from 'three'

// The terminal ring and cap share a growth mask but are split at UV seams.
// Fit each mouth in space, using the blue mask to disambiguate touching cups.
export function openCandyCanes(source: THREE.BufferGeometry) {
  const { position, color } = source.attributes
  if (!position || !color || color.itemSize < 4) return
  const mouths: { center: THREE.Vector3; seed: number; count: number }[] = []
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    if (color.getY(i) < .97) continue
    p.fromBufferAttribute(position, i)
    const seed = color.getZ(i)
    const mouth = mouths.find(m => m.seed === seed && m.center.distanceToSquared(p) < .012 ** 2)
    if (mouth) mouth.center.lerp(p, 1 / ++mouth.count)
    else mouths.push({ center: p.clone(), seed, count: 1 })
  }
  if (!mouths.length) return
  const result = source.clone()
  const out = result.getAttribute('position')
  const delta = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const growth = color.getY(i)
    const lip = THREE.MathUtils.smoothstep(growth, .05, .20)
    if (!lip) continue
    p.fromBufferAttribute(position, i)
    let nearest, distance = .075 ** 2
    for (const mouth of mouths) {
      if (mouth.seed !== color.getZ(i)) continue
      const d = mouth.center.distanceToSquared(p)
      if (d < distance) { nearest = mouth; distance = d }
    }
    if (!nearest) continue
    const { center, seed } = nearest
    const phase = seed * 31 + center.x * 43 + center.z * 37
    const draw = THREE.MathUtils.smoothstep(Math.sin(phase), -.25, .93)
    delta.subVectors(p, center)
    const ang = Math.atan2(delta.z, delta.x)
    const puff = .14 * Math.sin(3 * ang + phase * 4.3) + .085 * Math.cos(5 * ang - phase * 6.1)
    const swell = (1 - growth) * (.13 + .11 * Math.cos(phase * 1.7) + puff)
    const tilt = .42 * Math.sin(phase * 2) * delta.x + .36 * Math.cos(phase * 3) * delta.z
    // Swell each fleshy Caulastrea head unevenly into a plump cushion while
    // keeping every supporting skeleton branch below lip completely fixed.
    p.x += lip * (.0075 * Math.sin(phase * 3) + delta.x * (swell - draw * .24))
    p.z += lip * (.0065 * Math.cos(phase) + delta.z * (swell - draw * .18))
    p.y += lip * (tilt + .0095 * Math.cos(phase * 2) + (.0115 * draw + .0045 * puff) * (1 - growth))
    out.setXYZ(i, p.x, p.y, p.z)
  }
  result.computeVertexNormals()
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return result
}
