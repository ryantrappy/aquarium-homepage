import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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

// Lean the crowns away from the arch and vary extension across the canopy.
// The basal fifth stays fixed at its authored attachment.
export function shapeBranchCrown(source: THREE.BufferGeometry, side: number, height: number) {
  const geometry = source.clone()
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const top = THREE.MathUtils.smoothstep(y / height, 0.20, 1)
    const lobe = Math.sin(11 * x + 6 * z + side) * Math.cos(8 * z - 1.6 * y)
    p.setXYZ(i,
      x + top * height * (side * 0.074 + lobe * 0.046),
      y + top * height * (0.105 + 0.102 * lobe - side * 0.06 * x),
      z + top * height * 0.055 * Math.sin(8 * x + 4 * y))
  }
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

// Overlapping ruffled fans share the same lit material and collision root.
// Their feet branch off inside the parent cup rather than on the sand.
export function layerMontipora(source: THREE.BufferGeometry) {
  // Merge the fans to retain one draw and a single conservative obstacle.
  const layers = [source]
  for (const [x, y, z, size, tilt, yaw, roll] of [
    [-0.096, 0.128, -0.035, 0.74, 0.12, 0.52, -0.14],
    [0.101, 0.178, -0.028, 0.61, 0.21, -0.73, 0.23],
    [-0.032, 0.265, -0.042, 0.43, 0.18, 1.54, 0.08],
  ]) {
    const transform = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, roll)),
      new THREE.Vector3(size, size, size))
    layers.push(source.clone().applyMatrix4(transform))
  }
  const result = mergeGeometries(layers)
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return result
}

// Coordinates on the raised front elevation, away from the central channel,
// host and eel mouth. Final depth is measured separately on each quality tier.
export const POLYP_SITES = [
  [-1.75, 0.69, 0.58, -0.42],
  [-1.46, 0.19, 0.66, 0.91],
  [-0.52, 0.58, 0.42, 0.1],
  [0.27, 0.69, 0.70, -0.35],
  [1.06, 0.40, 0.52, 0.77],
  [1.62, 0.30, 0.82, -0.73],
] as const

export function polypPlacements(rock: THREE.Object3D) {
  rock.updateWorldMatrix(false, true)
  return POLYP_SITES.flatMap(([x, y, size, twist], index) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1))
    const hit = ray.intersectObject(rock, true)[0]
    if (!hit?.face) return []
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
    if (normal.z < 0) normal.negate()
    // Bias outward on steep lips. The first 25% of the polyp sits inside stone.
    normal.lerp(new THREE.Vector3(0, 0.25, 0.97), 0.55).normalize()
    const root = new THREE.Group()
    root.position.copy(hit.point).addScaledVector(normal, -0.05 * size)
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)
    root.rotateY(twist)
    root.scale.set(size, 0.68 * size, size)
    root.name = 'reef_fresh_polyp_patch_' + index
    return [root]
  })
}
