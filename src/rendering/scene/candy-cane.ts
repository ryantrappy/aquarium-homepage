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
    const tilt = .34 * Math.sin(phase * 2) * delta.x + .29 * Math.cos(phase * 3) * delta.z
    // A contracting lip rises and narrows over its oral disc. Preserve
    // the skeleton below it and keep the original septa continuous.
    p.x += lip * (.006 * Math.sin(phase * 3) - delta.x * draw * .30)
    p.z += lip * (.005 * Math.cos(phase) - delta.z * draw * .21)
    p.y += lip * (tilt + .008 * Math.cos(phase * 2) + .009 * draw * (1 - growth))
    out.setXYZ(i, p.x, p.y, p.z)
  }
  result.computeVertexNormals()
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return result
}
