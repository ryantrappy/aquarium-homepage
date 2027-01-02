import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { markBranchGrowth } from './branch-growth'
import { CoralSkin } from './coral-skin'

const rigidIndexCounts = new WeakMap<THREE.BufferGeometry, number>()

// Individual arms are narrower than a texel in the tank's shadow map.
// Keep the rigid cups as casters, with the full colony for the camera,
// reflections and picking. The caller also restores interrupted passes.
export function installBranchShadowRange(mesh: THREE.Mesh) {
  const geometry = mesh.geometry
  const count = rigidIndexCounts.get(geometry)
  if (!count || mesh.onBeforeShadow !== THREE.Mesh.prototype.onBeforeShadow
    || mesh.onAfterShadow !== THREE.Mesh.prototype.onAfterShadow) return
  let active = false
  const restore = () => {
    if (active) geometry.setDrawRange(0, Infinity)
    active = false
  }
  mesh.onBeforeShadow = () => {
    if (mesh.geometry !== geometry || geometry.drawRange.start || geometry.drawRange.count !== Infinity) return
    geometry.setDrawRange(0, count)
    active = true
  }
  mesh.onAfterShadow = restore
  return restore
}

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
  const stalks: number[] = []
  const oral = new THREE.Vector3(), rim = new THREE.Vector3()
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
    // Extend the whole aperture as a unit. The tucked side of a joint
    // stays short, while exposed radial tubes project clear of the stem.
    const tube = length * (.13 + .12 * THREE.MathUtils.smoothstep(base.y, .035, .19))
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
      point.addScaledVector(radial, .031 + .14 * warm).addScaledVector(axis, rise + tube)
      p.setXYZ(k, point.x, point.y, point.z)
      point.fromBufferAttribute(p, inner).addScaledVector(axis, rise * .86 + tube).addScaledVector(radial, .087)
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
    // Spread extension across the canopy. Most open cups show the long
    // whorl only, with the short arms still recessed below the lip.
    const extension = Math.sin(phase * 5)
    // Prefer arms that can break the outline in the front-on tank view.
    if (extension > .62 + .32 * Math.abs(axis.z) && base.y > .035) {
      oral.divideScalar(6)
      rim.set(0, 0, 0)
      for (const foot of ring) rim.add(point.fromBufferAttribute(p, lip[foot]))
      rim.divideScalar(6)
      axis.subVectors(rim, oral)
      const depth = axis.length()
      if (depth < 1e-5) continue
      axis.divideScalar(depth)
      let radius = 0, low = Infinity, high = -Infinity
      for (const foot of ring) {
        point.fromBufferAttribute(p, inside[lip[foot]])
        radius += point.sub(oral).projectOnPlane(axis).length()
        const h = point.fromBufferAttribute(p, lip[foot]).sub(oral).dot(axis)
        low = Math.min(low, h)
        high = Math.max(high, h)
      }
      // A sharply folded cup can cut through the arms as they spread.
      // Allow one stalk radius between the low rim and the mouth, and
      // room for the upper arms to spread even at daylight extension.
      radius = Math.min(radius / 6, .29 * length)
      if (low > .25 * radius && high < 1.67 * radius) {
        feedingTips(buds, stalks, oral, axis, radius, depth, phase, extension > .995 ? 12 : 6)
      }
    }
  }
  // Only the skeleton determines terminal growth, even when a polyp
  // projects beyond the end of a branch.
  markBranchGrowth(geometry, cups)
  if (buds.vertexCount) {
    const tips = buds.geometry()
    tips.deleteAttribute('uv')
    tips.deleteAttribute('uv1')
    const tissue = new Uint8Array(buds.vertexCount * 4)
    for (let i = 3; i < tissue.length; i += 4) tissue[i] = 255
    tips.setAttribute('branchTissue', new THREE.BufferAttribute(tissue, 4, true))
    geometry = mergeArms(geometry, tips, stalks) ?? geometry
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

function mergeArms(source: THREE.BufferGeometry, tips: THREE.BufferGeometry, stalks: number[]) {
  const combined = mergeGeometries([source, tips])
  if (!combined) return
  // A fixed base, a flexing middle and a rounded end. The sign of the
  // timing byte distinguishes the middle from the end.
  const motion = new THREE.BufferAttribute(new Int8Array(combined.attributes.position.count * 4), 4, true)
  for (let i = 0, first = source.attributes.position.count; i < stalks.length; i += 4, first += 10) {
    for (let j = 3; j < 10; j++) {
      motion.setXYZW(first + j, stalks[i], stalks[i + 1], stalks[i + 2], stalks[i + 3] * (j < 6 ? -1 : 1))
    }
  }
  rigidIndexCounts.set(combined, source.index!.count)
  return combined.setAttribute('branchPolyp', motion)
}

// Citrine uses the terrace growth mask instead of separate hexagonal
// cups. At v=.96 the rim makes one turn from its seed to seed+1 in U.
// Follow those edges, ignoring the duplicate vertex at the UV seam.
export function extendCitrine(source: THREE.BufferGeometry) {
  const { position, normal, color, uv } = source.attributes
  if (!source.index || !position || !normal || !uv || color?.itemSize !== 4
    || !(color.array instanceof Uint16Array) || !color.normalized) return
  const next = new Int32Array(position.count).fill(-1)
  const faces = source.index.array
  for (let i = 0; i < faces.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = faces[i + k], b = faces[i + (k + 1) % 3]
      if (color.getY(a) < .87 || color.getY(b) < .87 || !(uv.getX(a) < uv.getX(b))) continue
      next[a] = b
    }
  }
  const buds = new CoralSkin(), stalks: number[] = []
  const rim = new THREE.Vector3(), axis = new THREE.Vector3(), p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    if (next[i] < 0 || Math.abs(uv.getX(i) - color.getZ(i)) > .001) continue
    rim.setScalar(0)
    axis.setScalar(0)
    let j = i, count = 0
    while (next[j] >= 0) {
      rim.add(p.fromBufferAttribute(position, j))
      axis.add(p.fromBufferAttribute(normal, j))
      count++
      j = next[j]
    }
    if (count < 8 || Math.abs(uv.getX(j) - uv.getX(i) - 1) > .001) continue
    rim.divideScalar(count)
    axis.normalize()
    const phase = 370 * rim.x + 570 * rim.y - 240 * rim.z
    if (rim.y < .063 || Math.cos(phase) < -.24 || axis.y <= 0) continue
    const radius = Math.min(.0029, p.fromBufferAttribute(position, i).distanceTo(rim) * .92)
    const depth = radius * .86
    feedingTips(buds, stalks, rim.addScaledVector(axis, -depth), axis, radius, depth, phase, 6)
  }
  if (!buds.vertexCount) return
  const tips = buds.geometry()
  tips.deleteAttribute('uv1')
  // Red is unused on the supplied stems. It tracks how far each arm
  // projects from the lip. Green still carries the growth field.
  const pigment = tips.getAttribute('color')
  const mask = new THREE.Uint16BufferAttribute(new Uint16Array(4 * pigment.count), 4, true)
  for (let i = 0; i < pigment.count; i++) {
    mask.setXYZW(i, i % 10 < 3 ? 0 : pigment.getX(i), .885, pigment.getY(i), 1)
  }
  tips.setAttribute('color', mask)
  return mergeArms(source, tips, stalks)
}

// Local metres per unit of signed normalized reach in the vertex shader.
export const BRANCH_POLYP_REACH = .024

// The two alternating whorls fan outward from inside the
// mouth, leaving an open centre. The pigment lightens through the tip.
function feedingTips(skin: CoralSkin, stalks: number[], mouth: THREE.Vector3, axis: THREE.Vector3,
  radius: number, depth: number, phase: number, arms: 6 | 12) {
  if (radius < 1e-5) return
  const u = new THREE.Vector3().setComponent(Math.abs(axis.y) < .9 ? 1 : 0, 1).projectOnPlane(axis).normalize()
  const v = new THREE.Vector3().crossVectors(axis, u)
  const point = new THREE.Vector3(), root = new THREE.Vector3(), radial = new THREE.Vector3()
  const travel = new THREE.Vector3(), tangent = new THREE.Vector3(), cross = new THREE.Vector3()
  const pigment = new THREE.Color()
  const opening = 1.49 + .24 * Math.sin(phase * 2.7)
  const hue = .5 + .5 * Math.cos(phase * 1.37)
  for (let i = 0; i < arms; i++) {
    const outer = arms === 12 ? i % 2 : 0
    const t = phase + 2 * Math.PI / arms * i + .052 * Math.sin(phase + i * 2.3)
    radial.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t))
    tangent.crossVectors(axis, radial)
    root.copy(mouth).addScaledVector(radial, radius * (outer ? .58 : .34)).addScaledVector(axis, -.15 * radius)
    const reach = opening * (3.22 - .61 * outer + .61 * Math.cos(phase + i * 1.71))
    const flare = 1.58 + outer * 1.09 + .51 * Math.sin(phase + i * 3.92)
    travel.copy(axis).multiplyScalar(reach).addScaledVector(radial, flare).multiplyScalar(radius)
    const timing = .51 + .47 * Math.sin(phase * .71 + .28 * Math.sin(t))
    point.copy(travel).divideScalar(BRANCH_POLYP_REACH).clampScalar(-1, 1)
    stalks.push(point.x, point.y, point.z, timing)
    const collar = depth + .32 * radius
    cross.crossVectors(tangent, travel).normalize().lerp(radial, .32).normalize()
    for (let row = 0; row < 3; row++) {
      const width = radius * (row === 2 ? .235 : .249)
      if (row === 2) pigment.setRGB(.79 + .17 * hue, .83 - .28 * hue, .39 + .06 * hue)
      else if (row === 1) pigment.setRGB(.46 + .19 * hue, .43 - .11 * hue, .24)
      else pigment.setRGB(.26, .115, .078)
      for (let side = 0; side < 3; side++) {
        const angle = side * 2 * Math.PI / 3
        point.copy(root).addScaledVector(axis, row ? collar : 0).addScaledVector(travel, row === 2 ? 1 : 0)
          .addScaledVector(cross, width * Math.cos(angle)).addScaledVector(tangent, width * Math.sin(angle))
        // Stay inside the cup until the arm clears the lip, then curl
        // outward. Vary the bend slightly around the same oral disc.
        if (row === 1) point.addScaledVector(radial, .13 * flare * radius)
          .addScaledVector(tangent, .09 * radius * Math.cos(2 * t + phase))
        skin.point(point, 0, 0, 0, 0, pigment)
      }
      if (row) skin.join(3)
    }
    point.copy(root).addScaledVector(axis, collar).addScaledVector(travel, 1.09)
    skin.point(point, 0, 0, 0, 0, pigment)
    skin.close(3)
  }
}
