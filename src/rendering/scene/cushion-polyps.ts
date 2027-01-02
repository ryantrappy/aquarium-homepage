import * as THREE from 'three'

// A tuft ends in four triangles. The exporter split the apex along
// normal seams, so recover one extension vector for all its copies.
export function extendCushionTips(source: THREE.BufferGeometry) {
  const { position, uv1 } = source.attributes
  const index = source.index
  if (!position || !uv1 || !index) return
  const tips = new Map<string, { sum: THREE.Vector3; count: number }>()
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  function key(i: number) {
    p.fromBufferAttribute(position, i)
    return p.x + '/' + p.y + '/' + p.z
  }
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j)
      if (uv1.getX(a) < .98) continue
      const id = key(a)
      const tip = tips.get(id) ?? { sum: new THREE.Vector3(), count: 0 }
      for (const k of [1, 2]) {
        tip.sum.add(q.fromBufferAttribute(position, index.getX(i + (j + k) % 3)))
        tip.count++
      }
      tips.set(id, tip)
    }
  }
  if (!tips.size) return
  const result = source.clone()
  const out = result.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    if (uv1.getX(i) < .98) continue
    const tip = tips.get(key(i))
    if (!tip || tip.count !== 8) continue
    const phase = p.x * 294 + p.z * 317 - p.y * 195
    const patch = Math.sin(39 * p.x - 23 * p.z) * Math.cos(34 * p.y + 11 * p.x)
    const extension = THREE.MathUtils.smoothstep(patch, -.62, .44)
    const length = .0014 + extension * (.0134 + .0054 * Math.sin(phase))
    q.copy(tip.sum).multiplyScalar(-1 / tip.count).add(p).normalize()
    // Sweep silky Briareum star-polyp tufts cohesively in the reef current
    // with wavy tuft clustering so retracted patches expose the purple stolon mat.
    q.x -= .82 + .34 * patch
    q.z += .24 * Math.sin(26 * p.x + 19 * p.y)
    p.addScaledVector(q.normalize(), length)
    out.setXYZ(i, p.x, p.y, p.z)
  }
  result.computeVertexNormals()
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return result
}
