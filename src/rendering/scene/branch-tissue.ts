import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { markBranchGrowth } from './branch-growth'
import { CoralSkin } from './coral-skin'

// The same piece of living tissue is split at every face-colour change in
// the branch exports. Join exact positions only, averaging the pigmentation
// and shading normals. Keep the original triangle order and the source GLB.
export function joinBranchSeams(source: THREE.BufferGeometry) {
  const { position: p, color, normal } = source.attributes
  const index = source.index
  if (!index || !p || !color || !normal || color.itemSize !== 3 ||
      Object.keys(source.attributes).length !== 3 || source.groups.length ||
      Object.keys(source.morphAttributes).length) return

  // The largest colony has over 350k corners. Use a compact table with
  // linear probing so this pass doesn't allocate a string per corner.
  const mask = THREE.MathUtils.ceilPowerOfTwo(2 * p.count) - 1
  const table = new Int32Array(mask + 1).fill(-1)
  const remap = new Uint32Array(p.count)
  let count = 0
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    let key = (Math.imul(x * 1e6, 73856093) ^ Math.imul(y * 1e6, 19349663) ^ Math.imul(z * 1e6, 83492791)) & mask
    while (table[key] >= 0) {
      const j = table[key]
      if (x === p.getX(j) && y === p.getY(j) && z === p.getZ(j)) break
      key = (key + 1) & mask
    }
    if (table[key] < 0) {
      table[key] = i
      remap[i] = count++
    } else remap[i] = remap[table[key]]
  }
  const positions = new THREE.BufferAttribute(new Float32Array(3 * count), 3)
  const normals = new THREE.BufferAttribute(new Float32Array(3 * count), 3)
  const colours = new THREE.BufferAttribute(new Float32Array(3 * count), 3)
  const weights = new Uint32Array(count)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const j = remap[i]
    weights[j]++
    positions.setXYZ(j, p.getX(i), p.getY(i), p.getZ(i))
    normals.setXYZ(j, normals.getX(j) + normal.getX(i), normals.getY(j) + normal.getY(i), normals.getZ(j) + normal.getZ(i))
    colours.setXYZ(j, colours.getX(j) + color.getX(i), colours.getY(j) + color.getY(i), colours.getZ(j) + color.getZ(i))
  }
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(normals, i).normalize()
    normals.setXYZ(i, v.x, v.y, v.z)
    v.fromBufferAttribute(colours, i).divideScalar(weights[i])
    colours.setXYZ(i, v.x, v.y, v.z)
  }
  const indices = count < 65535 ? new Uint16Array(index.count) : new Uint32Array(index.count)
  let used = 0
  for (let i = 0; i < index.count; i += 3) {
    const a = remap[index.getX(i)], b = remap[index.getX(i + 1)], c = remap[index.getX(i + 2)]
    if (a === b || a === c || b === c) continue // collapsed on the compressed tier
    indices[used++] = a
    indices[used++] = b
    indices[used++] = c
  }
  return new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(indices.subarray(0, used), 1))
    .setAttribute('position', positions).setAttribute('color', colours).setAttribute('normal', normals)
}

// A radial cup has six sides. Its open base has three incident triangles
// per vertex. Follow the directed basal edges and the two rings above them.
// Decimation can break this topology. Leave any incomplete cup alone.
export function shapeRadialCups(geometry: THREE.BufferGeometry) {
  const { position: p, color, normal } = geometry.attributes
  const faces = geometry.index!.array
  const cups = new Uint8Array(p.count)
  const degree = new Uint16Array(p.count)
  for (let i = 0; i < faces.length; i++) degree[faces[i]]++
  const next = new Int32Array(p.count).fill(-1)
  const lip = new Int32Array(p.count).fill(-1)
  const inside = new Int32Array(p.count).fill(-1)
  function edge(a: number, b: number, c: number) {
    if (degree[a] === 3 && degree[b] === 3 && degree[c] === 6) {
      next[a] = b
      lip[b] = c
    }
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i], b = faces[i + 1], c = faces[i + 2]
    edge(a, b, c)
    edge(b, c, a)
    edge(c, a, b)
  }
  // An oriented edge on the outside of the rim also identifies its
  // opposite inner corner. The reversed edge belongs to the stalk.
  const pair = new Int32Array(p.count).fill(-1)
  for (let i = 0; i < p.count; i++) if (lip[i] >= 0 && next[i] >= 0) pair[lip[i]] = lip[next[i]]
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i], b = faces[i + 1], c = faces[i + 2]
    if (pair[a] === b) inside[b] = c
    if (pair[b] === c) inside[c] = a
    if (pair[c] === a) inside[a] = b
  }
  const base = new THREE.Vector3(), center = new THREE.Vector3(), axis = new THREE.Vector3()
  const point = new THREE.Vector3(), radial = new THREE.Vector3(), n = new THREE.Vector3()
  const ring = new Uint32Array(6)
  const buds = new CoralSkin()
  const oral = new THREE.Vector3()
  for (let start = 0; start < p.count; start++) {
    if (next[start] < 0) continue
    let j = start, size = 0
    base.set(0, 0, 0)
    center.set(0, 0, 0)
    while (size < 6 && j >= 0 && lip[j] >= 0 && inside[lip[j]] >= 0) {
      ring[size++] = j
      base.add(point.fromBufferAttribute(p, j))
      center.add(point.fromBufferAttribute(p, lip[j]))
      const prev = j
      j = next[j]
      next[prev] = -1
    }
    if (size !== 6 || j !== start) continue
    base.divideScalar(6)
    center.divideScalar(6)
    axis.subVectors(center, base)
    const length = axis.length()
    if (length < 1e-6) continue
    axis.divideScalar(length)
    const phase = 611 * base.x + 283 * base.y - 439 * base.z
    const growth = Math.sin(phase), warm = Math.cos(2.3 * phase)
    oral.set(0, 0, 0)
    for (const foot of ring) {
      const k = lip[foot]
      const inner = inside[k]
      cups[k] = 1
      cups[inner] = 2
      // Blend the exposed wall into the twig from the buried edge.
      n.fromBufferAttribute(normal, foot).addScaledVector(axis, .72).normalize()
      normal.setXYZ(foot, n.x, n.y, n.z)
      point.fromBufferAttribute(p, k)
      radial.subVectors(point, center)
      // Cant adjacent cups to different sides of the twig, retaining
      // enough wall height even on the inside of a tight bend.
      const slope = radial.y + .68 * Math.sin(phase * 3) * radial.x
      const rise = length * (.10 * growth - .236) - .17 * slope
      point.addScaledVector(radial, -.045 + .16 * warm).addScaledVector(axis, rise)
      p.setXYZ(k, point.x, point.y, point.z)
      point.fromBufferAttribute(p, inner).addScaledVector(axis, rise * .86).addScaledVector(radial, .087)
      oral.add(point)
      p.setXYZ(inner, point.x, point.y, point.z)
      // The outer wall rolls towards the light. A dark inner wall with
      // occasional cream flecks reads as a polyp recessed under that lip.
      radial.normalize()
      n.fromBufferAttribute(normal, k).addScaledVector(axis, .47).addScaledVector(radial, .23).normalize()
      normal.setXYZ(k, n.x, n.y, n.z)
      const light = (.093 + .081 * warm) * (1 - .85 * radial.y - .47 * Math.sin(phase * 3) * radial.x)
      color.setXYZ(k, color.getX(k) + 1.42 * light, color.getY(k) + .67 * light, color.getZ(k) + .46 * light)
      const fleck = .28 * THREE.MathUtils.smoothstep(growth, -.4, .6) *
        THREE.MathUtils.smoothstep(radial.x * Math.cos(phase) + radial.z * Math.sin(phase), .5, .97)
      color.setXYZ(inner, .54 * color.getX(inner) + fleck, .44 * color.getY(inner) + .74 * fleck, .42 * color.getZ(inner) + .54 * fleck)
    }
    if (Math.sin(phase * 5) > .26) feedingTips(buds, oral.divideScalar(6), axis, length, phase)
  }
  if (buds.vertexCount) {
    const tips = buds.geometry()
    tips.deleteAttribute('uv')
    tips.deleteAttribute('uv1')
    geometry = mergeGeometries([geometry, tips]) ?? geometry
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return markBranchGrowth(geometry, cups)
}

// One or two partially extended pale tentacles emerge from the actual
// oral disc on some branches. The surrounding polyps remain retracted.
function feedingTips(skin: CoralSkin, mouth: THREE.Vector3, axis: THREE.Vector3, length: number, phase: number) {
  const u = new THREE.Vector3(Math.cos(phase), .18, Math.sin(phase)).projectOnPlane(axis).normalize()
  const v = new THREE.Vector3().crossVectors(axis, u)
  const point = new THREE.Vector3()
  const pigment = new THREE.Color()
  const count = Math.cos(phase * 3) > .81 ? 2 : 1
  for (let i = 0; i < count; i++) {
    const reach = (.409 + .132 * Math.sin(phase * 7)) * (1 - .26 * i)
    const lean = i ? -.26 : .19
    for (let row = 0; row < 2; row++) {
      const radius = row ? .089 : .138
      const height = row ? reach : -.12
      if (row) pigment.setRGB(.93, .71, .51)
      else pigment.setRGB(.31, .108, .071)
      for (let side = 0; side < 3; side++) {
        const t = side * 2 * Math.PI / 3
        point.copy(mouth).addScaledVector(axis, height * length)
          .addScaledVector(u, length * (radius * Math.cos(t) + lean * (row ? 1 : .24)))
          .addScaledVector(v, length * radius * Math.sin(t))
        skin.point(point, 0, 0, 0, 0, pigment)
      }
    }
    skin.join(3)
    point.copy(mouth).addScaledVector(axis, length * (reach + .07)).addScaledVector(u, length * lean)
    skin.point(point, 0, 0, 0, 0, pigment)
    skin.close(3)
  }
}
