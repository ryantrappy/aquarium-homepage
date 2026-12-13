import * as THREE from 'three'

// UV1 identifies each head and the amount of tissue above the skeleton.
// Derive an axis from its immobile foot and moving lip in either GLB tier.
export function hammerTissue(source: THREE.BufferGeometry): THREE.BufferGeometry | undefined {
  const p = source.getAttribute('position')
  const uv = source.getAttribute('uv1')
  if (!p || !uv || !source.index) return
  const heads = new Map<number, { base: THREE.Box3; lip: THREE.Box3 }>()
  const point = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const phase = uv.getY(i)
    if (!heads.has(phase)) heads.set(phase, { base: new THREE.Box3(), lip: new THREE.Box3() })
    const head = heads.get(phase)!
    if (uv.getX(i) < 0.01) head.base.expandByPoint(point.fromBufferAttribute(p, i))
    if (uv.getX(i) > 0.99) head.lip.expandByPoint(point.fromBufferAttribute(p, i))
  }
  const vertices: number[] = [], colors: number[] = [], motion: number[] = [], indices: number[] = []
  const umber = new THREE.Color('#513d30')
  const olive = new THREE.Color('#877037')
  const gold = new THREE.Color('#f9c768')
  const tip = new THREE.Color()
  const color = new THREE.Color()
  const sides = 20
  const x = new THREE.Vector3(), z = new THREE.Vector3()
  const center = new THREE.Vector3()
  // Join the round stem to a wide, curved, folded end in one continuous
  // skin. Each row gives distance, half span, thickness and edge curl.
  const rings = [
    [0, .010, .010, 0], [.22, .011, .011, 0], [.46, .010, .010, 0],
    [.66, .009, .009, 0], [.77, .011, .009, .002], [.84, .017, .009, .006],
    [.90, .022, .009, .011], [.96, .023, .0085, .015], [1, .021, .005, .012],
    [1.02, .015, .0025, .005],
  ]
  for (const [phase, { base, lip }] of heads) {
    if (base.isEmpty() || lip.isEmpty()) continue
    const foot = base.getCenter(new THREE.Vector3())
    const crown = lip.getCenter(new THREE.Vector3())
    const axis = crown.clone().sub(foot).normalize()
    const u = new THREE.Vector3(1, 0, 0).cross(axis).normalize()
    const v = new THREE.Vector3().crossVectors(axis, u)
    const radial = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const count = 23 + Math.floor(phase * 6)
    for (let j = 0; j < count; j++) {
      const a = j * 2.399963 + phase * 17
      const r = Math.sqrt((j + 0.45) / count)
      const seed = (phase + j * 0.75487766) % 1
      const scale = 0.85 + 0.23 * Math.cos(a * 5.1) + 0.15 * r
      const twist = a * 1.7 + phase
      radial.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
      tangent.copy(axis).multiplyScalar(1 - 0.56 * r).addScaledVector(radial, 0.74 * r).normalize()
      x.copy(u).multiplyScalar(Math.sin(twist)).addScaledVector(v, Math.cos(twist))
      z.crossVectors(tangent, x).normalize()
      x.crossVectors(z, tangent)
      tip.set('#94da59').lerp(gold, seed)
      const start = vertices.length / 3
      for (const [row, [t, span, thickness, curl]] of rings.entries()) {
        center.copy(foot).lerp(crown, 0.14 + (0.98 - 0.31 * r * r + seed * 0.24) * t)
          .addScaledVector(radial, r * (0.019 + 0.063 * t))
          .addScaledVector(z, 0.014 * Math.sin(Math.PI * t) * Math.sin(a * 3))
        color.copy(umber).lerp(olive, t).lerp(tip, THREE.MathUtils.smoothstep(t, 0.76, 1))
        for (let k = 0; k < sides; k++) {
          const c = Math.cos(k * 2 * Math.PI / sides), s = Math.sin(k * 2 * Math.PI / sides)
          point.copy(center).addScaledVector(x, c * span * scale)
            .addScaledVector(z, (s * thickness * (1 + 0.64 * c * c * t) + c * c * curl) * scale)
            .addScaledVector(tangent, curl * (0.34 * c * c + (seed - 0.5) * c))
          // Bend downward-facing tissue away from the foot plane without
          // flattening the terminal folds against it.
          if (point.y < 0.04) point.y = 0.04 * Math.exp(point.y / 0.04 - 1)
          vertices.push(point.x, point.y, point.z)
          colors.push(color.r, color.g, color.b)
          motion.push(Math.min(1, t), seed)
          if (row === 0) continue
          const b = start + row * sides, i = b + k, next = b + (k + 1) % sides
          indices.push(i - sides, next - sides, i, i, next - sides, next)
        }
      }
      // Close across the short dimension so the cap follows the crescent.
      const last = vertices.length / 3 - sides
      for (let k = 0; k < sides / 2; k++) {
        const l = last + k, h = last + (sides - k) % sides
        if (k) indices.push(l, last + sides - k - 1, h)
        if (k + 1 < sides / 2) indices.push(l, l + 1, last + sides - k - 1)
      }
    }
  }
  if (!indices.length) return

  // Retain the supplied pedestal and lower walls, including the original
  // contact outline. The upper cups are now covered by individual polyps.
  const remap = new Map<number, number>()
  const index = source.index
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
    if (Math.max(uv.getX(a), uv.getX(b), uv.getX(c)) > 0.48) continue
    for (const id of [a, b, c]) {
      if (!remap.has(id)) {
        remap.set(id, vertices.length / 3)
        vertices.push(p.getX(id), p.getY(id), p.getZ(id))
        motion.push(uv.getX(id), uv.getY(id))
        color.copy(umber).lerp(olive, uv.getX(id))
        colors.push(color.r, color.g, color.b)
      }
      indices.push(remap.get(id)!)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(motion, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}
