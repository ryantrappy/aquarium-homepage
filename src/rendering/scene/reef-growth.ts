import * as THREE from 'three'

// The exporter encodes normalized distance and one random seed per strand.
// Keep the terminal bead rigidly attached at the torch shaft's last ring
// (0.92). Work on the assembled copy so navigation and the bake see it too.
export function shapeTentacles(source: THREE.BufferGeometry, torch: boolean): THREE.BufferGeometry {
  const geometry = source.clone()
  const pos = geometry.getAttribute('position')
  const motion = geometry.getAttribute('uv1')
  const normal = geometry.getAttribute('normal')
  const color = geometry.getAttribute('color')
  const point = new THREE.Vector3()
  const n = new THREE.Vector3()
  const capTint = torch ? new THREE.Color('#a5ffe0') : new THREE.Color('#98f7e8')
  const cap = new THREE.Color()
  const length = torch ? 0.92 : 0.94
  // The supplied double-sided tubes wind inward, but the separate torch
  // beads and basal cores wind outward. Orient the assembled copy consistently
  // so lighting, rim highlights and the probe bias agree on the exposed side.
  const index = geometry.index
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
      if (motion.getY(a) === 0 || (torch && motion.getX(a) > 0.96)) continue
      index.setX(i + 1, c)
      index.setX(i + 2, b)
    }
  }
  for (let i = 0; i < pos.count; i++) {
    const weight = motion.getX(i)
    if (weight <= 0.001 || motion.getY(i) === 0) continue
    const t = Math.min(1, weight / length)
    const phase = motion.getY(i) * 2 * Math.PI
    const bend = Math.sin(Math.PI * t)
    const curl = Math.sin(phase * 3 + 5.4 * t)
    const spread = Math.cos(phase * 7)
    const tip = THREE.MathUtils.smoothstep(weight, torch ? 0.935 : 0.86, torch ? 0.99 : 0.94)
    point.fromBufferAttribute(pos, i)
    n.fromBufferAttribute(normal, i)
    // Broader tissue low on the stem, a fine neck and rounded terminal dome.
    const swell = (0.0019 + 0.0008 * spread) * bend + (0.0026 + 0.0009 * spread) * tip
    point.addScaledVector(n, torch && weight > 0.96 ? swell : -swell)
    const sweep = torch ? 0.048 : 0.032
    point.x += sweep * t * (0.65 + 0.78 * curl + 0.54 * bend * Math.sin(phase))
    point.z += sweep * t * (0.58 * Math.cos(phase * 3 + 4.2 * t) + 0.35 * spread)
    point.y += sweep * (0.55 * bend * Math.sin(phase * 2) + t * t * (0.87 * spread + 0.23))
    pos.setXYZ(i, point.x, point.y, point.z)
    if (color && tip > 0) {
      cap.fromBufferAttribute(color, i).lerp(capTint, tip * (0.68 + 0.17 * spread))
      color.setXYZ(i, cap.r, cap.g, cap.b)
    }
    // Preserve the authored per-strand phase while coupling cap and stem motion.
    motion.setX(i, t)
  }
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
