import * as THREE from 'three'
import { CoralSkin } from './coral-skin'

// Read each rosette in its own polar UVs. The decimator leaves small gaps
// across colour seams in Standard, so build a continuous surface through
// measured sections instead of separating the seams further when inflating.
const SECTORS = 36, SIDES = 144
const TAU = Math.PI * 2
const RADII = [.035, .095, .14, .175, .21, .25, .29, .33, .37, .41, .438, .459, .468, .476, .481, .484]
const smooth = THREE.MathUtils.smoothstep

// The oral collar and its feeders must rise together. Extruding along the
// individual normals of a thin tentacle pulls its two sides apart. Store
// each head's measured axis and maximum travel in one normalized four-byte
// attribute. Include the extended pose in the bounds before ordinary sway.
export const ACAN_REACH = .022

function bindGrowth(surface: THREE.BufferGeometry, axes: Map<number, THREE.Vector3>) {
  const { position, uv1, color } = surface.attributes
  const growth = new THREE.Int8BufferAttribute(new Int8Array(4 * position.count), 4, true)
  const end = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const w = uv1.getX(i)
    if (!w) continue
    const axis = axes.get(uv1.getY(i))!
    // On a feeder, B sets individual reach. The same value is shared
    // around each ring. On the disc, alpha is one and B remains the bead.
    const reach = .38 * smooth(w, .12, .91) + (.18 + .44 * color.getZ(i)) * (1 - color.getW(i))
    growth.setXYZW(i, axis.x, axis.y, axis.z, reach)
    end.fromBufferAttribute(growth, i).multiplyScalar(growth.getW(i) * ACAN_REACH)
    end.x += position.getX(i)
    end.y += position.getY(i)
    end.z += position.getZ(i)
    surface.boundingBox!.expandByPoint(end)
    surface.boundingSphere!.expandByPoint(end)
  }
  surface.setAttribute('acanGrowth', growth)
  return surface
}

function section() {
  return { points: Array.from({ length: SECTORS }, () => new THREE.Vector3()), weights: new Float32Array(SECTORS),
    color: new THREE.Color(0, 0, 0), motion: 0, count: 0 }
}

export function inflateAcan(source: THREE.BufferGeometry, compact = false): THREE.BufferGeometry | undefined {
  const sides = compact ? 72 : SIDES
  const stepMult = compact ? 2 : 3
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
  const axes = new Map<number, THREE.Vector3>()
  // On the WebGPU tissue, R holds the source contact shading, G/B the
  // exact rib and bead displacements, and A the feeding tentacle mask.
  // The stationary skeleton keeps its original RGB.
  const fold = new THREE.Color()
  const contact = (c: THREE.Color) => .2126 * c.r + .7152 * c.g + .0722 * c.b
  const foot = new THREE.Vector3(), cross = new THREE.Vector3(), radial = new THREE.Vector3()
  skin.pedestal(source)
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
    axes.set(phase, up)
    const collar: THREE.Vector3[] = []
    const curves = rows.map(row => new THREE.CatmullRomCurve3(row.points, true, 'catmullrom'))
    const loft = new THREE.CatmullRomCurve3([], false, 'catmullrom')
    const wall = Array.from({ length: sides }, (_, k) => curves.map(curve => curve.getPoint(k / sides)))
    // Different states of inflation stretch the oral disc and press
    // neighbouring lobes together. Bring the outline back to its measured
    // width at the embedded perimeter, leaving the skeleton untouched.
    const inflation = .5 + .5 * Math.sin(phase * 53)
    const oval = .065 + .108 * inflation
    const septa = 14 + 2 * Math.round(4 * inflation)
    const throat = .47 + .23 * Math.sin(phase * 38)
    const shift = rows[0].points[0].clone().sub(origin).projectOnPlane(up).multiplyScalar(.93 * Math.sin(phase * 24))
    const steps = (rows.length - 1) * stepMult
    for (let i = steps; i >= 0; i--) {
      const a = Math.min(Math.floor(i / stepMult), rows.length - 2), b = a + 1, t = i / stepMult - a
      const r = THREE.MathUtils.lerp(RADII[a], RADII[b], t)
      const motion = THREE.MathUtils.lerp(rows[a].motion, rows[b].motion, t)
      fold.r = contact(pigment.copy(rows[a].color).lerp(rows[b].color, t))
      const open = 1 - smooth(r, .105, .35)
      const roll = smooth(r, .356, .48)
      for (let k = 0; k < sides; k++) {
        const angle = k * TAU / sides
        loft.points = wall[k]
        loft.getPoint(i / steps, point)
        outward.subVectors(point, origin).projectOnPlane(up)
        // The throat is narrower across one axis and pinched where the
        // neighbouring lobes press into the rim. Fade out at the fixed foot.
        const pinch = Math.cos(2 * angle + 33 * phase) * .21 + .105 * Math.sin(3 * angle - phase * 17)
        point.addScaledVector(rise, throat * open + .06 * (1 - smooth(r, .035, .093))).addScaledVector(shift, open)
        const shoulder = smooth(r, .055, .23) * (1 - smooth(r, .39, .484))
        const squeeze = oval * Math.cos(2 * angle - phase * 19) + .063 * Math.sin(3 * angle + phase * 41)
        point.addScaledVector(outward, .69 * (1 - smooth(r, .084, .36)) - pinch * open + squeeze * shoulder)
        // Taut tissue bridges each septum. Small vesicles follow the roll
        // from the top onto the overhanging wall.
        const warp = Math.sin(4 * angle - phase * 23 - 6 * r) - .43 * Math.cos(7 * angle + phase * 23 - 10 * r)
        const ridge = septa * angle - phase * 23 + 1.11 * warp
        const bead = Math.sin(137 * r + Math.sin(ridge * .5) + phase * 23)
        const envelope = smooth(r, .10, .31) * (1 - smooth(r, .464, .484))
        const crest = Math.cos(ridge)
        const fullness = .0076 * Math.sin(3 * angle - 14 * phase + r * 6) + .0048 * Math.cos(5 * angle + phase * 36)
        const pleat = .0019 - .0006 * inflation + .0007 * Math.sin(angle * 5 + phase * 57)
        const depth = (pleat * crest + .0034 * Math.max(bead, 0) ** 2
          + .86 * fullness + .0108 + .0084 * inflation) * envelope
        point.addScaledVector(up, (1 - roll) * depth).addScaledVector(outward.normalize(), roll * depth)
        if (i === 3 * stepMult) collar.push(point.clone())
        fold.g = .5 + .5 * crest
        fold.b = .5 + .5 * bead
        skin.point(point, .5 + r * Math.cos(angle), .5 - r * Math.sin(angle), i === steps ? 0 : motion, phase, fold)
      }
      if (i < steps) skin.join(sides)
    }
    point.copy(origin).addScaledVector(rise, throat + .018).add(shift)
    skin.point(point, .5, .5, rows[0].motion, phase, fold.setRGB(contact(rows[0].color), .5, .5))
    skin.close(sides)

    // Partly extended feeding tentacles emerge just inside the folded
    // wall. Sink the root into the fold and share the head's pulse.
    fold.setRGB(contact(rows[3].color), .5, .5)
    for (let k = 0; k < 18; k++) {
      const seed = k * 2.83 + phase * 17
      fold.b = .5 + .5 * Math.sin(seed * .59)
      const j = THREE.MathUtils.euclideanModulo(Math.round((k + phase + .26 * Math.sin(seed)) * sides / 18), sides)
      const angle = j * TAU / sides
      const u = .5 + .175 * Math.cos(angle), v = .5 - .175 * Math.sin(angle)
      foot.copy(collar[j])
      radial.subVectors(foot, origin).projectOnPlane(up).normalize()
      cross.crossVectors(up, radial)
      const length = .0058 + .0030 * Math.cos(seed)
      const width = .0027 + .00042 * Math.sin(seed * 1.3)
      const curl = .0040 + .0020 * Math.sin(seed)
      for (const [t, scale] of [[-.85, 1.62], [.28, 1.12], [.76, .93], [.94, .55]]) {
        for (let q = 0; q < tentacleFacets; q++) {
          const a = TAU * q / tentacleFacets
          point.copy(foot).addScaledVector(up, t * length)
            .addScaledVector(radial, Math.cos(a) * width * scale - Math.max(0, t) * curl)
            .addScaledVector(cross, Math.sin(a) * width * scale)
          skin.point(point, u + .008 * scale * Math.cos(a), v - .008 * scale * Math.sin(a),
            rows[3].motion, phase, fold, 1 - smooth(t, 0, 1))
        }
        if (t > 0) skin.join(tentacleFacets)
      }
      point.copy(foot).addScaledVector(up, length + .0004).addScaledVector(radial, -curl)
      skin.point(point, u, v, rows[3].motion, phase, fold, 0)
      skin.close(tentacleFacets)
    }
  }
  return bindGrowth(skin.geometry(), axes)
}
