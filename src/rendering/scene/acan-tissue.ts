import * as THREE from 'three'
import { CoralSkin } from './coral-skin'

// Read each rosette in its own polar UVs. The decimator leaves small gaps
// across colour seams in Standard, so build a continuous surface through
// measured sections instead of separating the seams further when inflating.
const SECTORS = 36, SIDES = 144
const TAU = Math.PI * 2
const RADII = [.035, .095, .14, .175, .21, .25, .29, .33, .37, .41, .438, .459, .468, .476, .481, .484]
const smooth = THREE.MathUtils.smoothstep

function section() {
  return { points: Array.from({ length: SECTORS }, () => new THREE.Vector3()), weights: new Float32Array(SECTORS),
    color: new THREE.Color(0, 0, 0), motion: 0, count: 0 }
}

export function inflateAcan(source: THREE.BufferGeometry, compact = false): THREE.BufferGeometry | undefined {
  const sides = compact ? 72 : SIDES
  const stepMult = compact ? 2 : 3
  const tentacleStride = compact ? 4 : 8
  const tentacleFacets = compact ? 5 : 7
  const { position, uv, uv1, color } = source.attributes
  if (!position || !uv || !uv1 || !color || !source.index) return
  const heads = new Map<number, ReturnType<typeof section>[]>()
  const point = new THREE.Vector3(), pigment = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const phase = uv1.getY(i), weight = uv1.getX(i)
    const x = uv.getX(i) - .5, y = .5 - uv.getY(i), radius = Math.hypot(x, y)
    if (!Number.isFinite(radius + weight + phase)) return
    if (radius < .012 || radius > .486 || (weight < .001 && radius < .483)) continue
    if (!heads.has(phase)) heads.set(phase, RADII.map(section))
    let row = 0
    while (row < RADII.length - 1 && radius * 2 > RADII[row] + RADII[row + 1]) row++
    const sample = heads.get(phase)![row]
    const u = (1 + Math.atan2(y, x) / TAU) * SECTORS
    point.fromBufferAttribute(position, i)
    for (let k = Math.floor(u); k <= Math.floor(u) + 1; k++) {
      const amount = 1 - Math.abs(u - k)
      sample.points[k % SECTORS].addScaledVector(point, amount)
      sample.weights[k % SECTORS] += amount
    }
    sample.count++
    sample.color.add(pigment.fromBufferAttribute(color, i))
    sample.motion += weight
  }
  if (!heads.size || [...heads.values()].some(rows => rows.some(row => !row.count))) return
  const skin = new CoralSkin(4)
  const foot = new THREE.Vector3(), cross = new THREE.Vector3(), radial = new THREE.Vector3()
  // Tuck the immobile corallum pedestal slightly inward and downward with
  // darkened limestone tones so no flat purple saucer rim peeks beneath the
  // overhanging fleshy polyp skirts.
  {
    const index = source.index!
    const pedIds = new Map<number, number>()
    const pedCenter = new THREE.Vector3()
    let pedCount = 0
    for (let i = 0; i < position.count; i++) {
      if (uv1.getX(i) > .001) continue
      pedCenter.add(point.fromBufferAttribute(position, i))
      pedCount++
    }
    if (pedCount > 0) pedCenter.divideScalar(pedCount)
    const pedColor = new THREE.Color(.08, .058, .062)
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
      if (Math.max(uv1.getX(a), uv1.getX(b), uv1.getX(c)) > .001) continue
      for (const id of [a, b, c]) {
        if (!pedIds.has(id)) {
          pedIds.set(id, skin.vertexCount)
          point.fromBufferAttribute(position, id)
          const dx = point.x - pedCenter.x
          const dz = point.z - pedCenter.z
          const dist = Math.hypot(dx, dz)
          const tuck = smooth(dist, .05, .24)
          point.x = pedCenter.x + dx * (1 - .14 * tuck)
          point.z = pedCenter.z + dz * (1 - .14 * tuck)
          point.y = Math.max(0, point.y - .015 * tuck)
          pigment.fromBufferAttribute(color, id).lerp(pedColor, .78)
          skin.point(point, uv.getX(id), uv.getY(id), 0, uv1.getY(id), pigment)
        }
        skin.pushIndex(pedIds.get(id)!)
      }
    }
  }
  for (const [phase, rows] of heads) {
    const centers = rows.map(row => {
      const center = new THREE.Vector3()
      for (const [i, p] of row.points.entries()) {
        if (row.weights[i] > 0) center.add(p.divideScalar(row.weights[i]))
      }
      // A missing sample in one sector is safely interpolated around the
      // circle. Every ring uses the same angular origin, even after Draco.
      for (const [i, p] of row.points.entries()) {
        if (row.weights[i] > 0) continue
        let left = 1, right = 1
        while (!row.weights[(i + SECTORS - left) % SECTORS]) left++
        while (!row.weights[(i + right) % SECTORS]) right++
        p.lerpVectors(row.points[(i + SECTORS - left) % SECTORS], row.points[(i + right) % SECTORS], left / (left + right))
        center.add(p)
      }
      row.color.multiplyScalar(1 / row.count)
      row.motion = Math.min(1, row.motion / row.count)
      return center.divideScalar(SECTORS)
    })
    const origin = centers[0]
    const rise = centers[8].clone().sub(origin)
    const up = rise.clone().normalize(), outward = new THREE.Vector3()
    const curves = rows.map(row => new THREE.CatmullRomCurve3(row.points, true, 'catmullrom'))
    const loft = new THREE.CatmullRomCurve3([], false, 'catmullrom')
    const wall = Array.from({ length: sides }, (_, k) => curves.map(curve => curve.getPoint(k / sides)))
    const steps = (rows.length - 1) * stepMult
    const seedPhase = phase * 23
    // Subtle per-head inflation variance so adjacent polyps look organically varied.
    const headPuff = .93 + .15 * Math.sin(phase * 19.3 + 1.1)
    for (let i = steps; i >= 0; i--) {
      const a = Math.min(Math.floor(i / stepMult), rows.length - 2), b = a + 1, t = i / stepMult - a
      const r = THREE.MathUtils.lerp(RADII[a], RADII[b], t)
      const motion = THREE.MathUtils.lerp(rows[a].motion, rows[b].motion, t)
      pigment.copy(rows[a].color).lerp(rows[b].color, t)
      const open = 1 - smooth(r, .10, .34)
      const roll = smooth(r, .345, .48)
      // Plush water-filled donut cushion peaking across the mid-outer crown,
      // gently recessed into the oral cup, and draped down along the outer skirt.
      const cushion = smooth(r, .11, .28) * (1 - smooth(r, .41, .484))
      const mouthSink = 1 - smooth(r, .035, .145)
      const skirtDrape = smooth(r, .39, .484)
      for (let k = 0; k < sides; k++) {
        const angle = k * TAU / sides
        loft.points = wall[k]
        loft.getPoint(i / steps, point)
        outward.subVectors(point, origin).projectOnPlane(up)
        const rimWave = .052 * Math.sin(5 * angle + seedPhase * .48) + .034 * Math.cos(8 * angle - seedPhase * .31)
        point.addScaledVector(rise, .54 * open + .05 * mouthSink + .135 * cushion * headPuff - .16 * skirtDrape)
        point.addScaledVector(outward, .66 * (1 - smooth(r, .084, .36)) + (.075 * cushion + rimWave * smooth(r, .18, .44)) * headPuff)
        // Shared plush septa field (exact parity with WGSL septa() via atan2(-disc.y, disc.x)):
        // 13 broad, unequal fleshy pillow lobes with fine secondary creases and beaded papillae.
        const warp = .85 * Math.sin(3 * angle + seedPhase + 4.5 * r) + .42 * Math.cos(5 * angle - seedPhase * .7 + 7.5 * r)
        const lobePhase = 13 * angle + seedPhase + 1.05 * warp
        const pillow = .5 + .5 * Math.cos(lobePhase)
        const plush = Math.pow(pillow, .58)
        const subFold = .5 + .5 * Math.cos(26 * angle + seedPhase * 1.4 - 1.3 * warp + 8 * r)
        const papilla = .5 + .5 * Math.sin(92 * r + 1.45 * Math.sin(lobePhase * .5) + seedPhase + 2.2 * Math.sin(3 * angle - seedPhase))
        const sectorSwell = .5 + .5 * Math.sin(4 * angle - seedPhase * 1.3 + 3 * r)
        const envelope = smooth(r, .085, .25) * (1 - smooth(r, .456, .484))
        const depth = (
          .0056 * (plush - .46)
          + .0014 * (subFold - .5) * plush
          + .0016 * (papilla - .5) * (.35 + .65 * plush)
          + .0021 * (sectorSwell - .5)
        ) * envelope * headPuff
        point.addScaledVector(up, (1 - roll) * depth).addScaledVector(outward.normalize(), roll * depth)
        skin.point(point, .5 + r * Math.cos(angle), .5 - r * Math.sin(angle), i === steps ? 0 : motion, phase, pigment)
      }
      if (i < steps) skin.join(sides)
    }
    point.copy(origin).addScaledVector(rise, .565)
    skin.point(point, .5, .5, rows[0].motion, phase, rows[0].color)
    skin.close(sides)

    // Soft, stubby translucent feeder tentacles nestled just inside the folded
    // oral collar — gently curved inward and varied in length so they blend
    // organically instead of reading as stiff radial pins.
    for (let k = 0; k < sides; k += tentacleStride) {
      const j = (k + Math.round(phase * 17) + Math.round(2 * Math.sin(k * 6.5))) % sides
      const angle = j * TAU / sides
      const u = .5 + .168 * Math.cos(angle), v = .5 - .168 * Math.sin(angle)
      foot.lerpVectors(wall[j][3], wall[j][4], .24 + .26 * Math.cos(phase * 18 + k * .68))
      radial.subVectors(foot, origin).projectOnPlane(up)
      foot.addScaledVector(rise, .445).addScaledVector(radial, .56)
      radial.normalize()
      cross.crossVectors(up, radial)
      const length = .0076 + .0048 * Math.cos(j * 2.83 + phase * 17)
      const width = .00245 + .00055 * Math.sin(j * 1.3)
      const swayLean = .0014 * Math.sin(j * 1.7 + phase * 13)
      for (const [t, scale] of [[-.48, 1.42], [.30, 1.02], [.72, .82], [.95, .54]]) {
        for (let q = 0; q < tentacleFacets; q++) {
          const a = TAU * q / tentacleFacets
          point.copy(foot).addScaledVector(up, t * length)
            .addScaledVector(radial, Math.cos(a) * width * scale - t * t * .0038)
            .addScaledVector(cross, Math.sin(a) * width * scale + t * swayLean)
          skin.point(point, u + .007 * scale * Math.cos(a), v - .007 * scale * Math.sin(a),
            rows[3].motion, phase, rows[3].color, 1 - smooth(t, -.52, 1))
        }
        if (t > 0) skin.join(tentacleFacets)
      }
      point.copy(foot).addScaledVector(up, length + .0003).addScaledVector(radial, -.0038).addScaledVector(cross, swayLean)
      skin.point(point, u, v, rows[3].motion, phase, rows[3].color, 0)
      skin.close(tentacleFacets)
    }
  }
  return skin.geometry()
}
