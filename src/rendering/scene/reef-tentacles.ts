import * as THREE from 'three'
import { CoralSkin, shadeCrowns, type Crown } from './coral-skin'
import { attachStrandFlow, STRAND_SHOULDER, type FlowStrand } from './strand-flow'

type Strand = { foot: THREE.Box3; bend: THREE.Box3; tip: THREE.Box3 }

// The exporter splits rings at color seams and Draco reorders vertices. Recover
// the actual center of three sections of each strand from its MotionUV phase.
// A quantized phase can describe two distant strands. Do not bridge them.
function readStrands(source: THREE.BufferGeometry) {
  const p = source.getAttribute('position'), m = source.getAttribute('uv1')
  const strands = new Map<number, Strand>()
  const v = new THREE.Vector3()
  if (!m || !p) return []
  for (let i = 0; i < p.count; i++) {
    const w = m.getX(i), phase = m.getY(i)
    const section = w < .02 ? 'foot' : w > .965 ? 'tip' : Math.abs(w - .46) < .035 ? 'bend' : undefined
    if (!section || !phase) continue
    let strand = strands.get(phase)
    if (!strand) {
      strand = { foot: new THREE.Box3(), bend: new THREE.Box3(), tip: new THREE.Box3() }
      strands.set(phase, strand)
    }
    strand[section].expandByPoint(v.fromBufferAttribute(p, i))
  }
  return [...strands].flatMap(([seed, { foot, bend, tip }]) => {
    if (foot.isEmpty() || bend.isEmpty() || tip.isEmpty() ||
        foot.getSize(v).length() > .04 || tip.getSize(v).length() > .04 || bend.getSize(v).length() > .08) return []
    return [{ seed, root: foot.getCenter(new THREE.Vector3()), mid: bend.getCenter(new THREE.Vector3()),
      end: tip.getCenter(new THREE.Vector3()) }]
  })
}

// Distances along the tangent and radii in units of the bulb radius.
// A torch ends in a pearl. Entacmaea narrows into a small papilla above
// its swelling. Neither should stretch into a spike on a longer strand.
const SHOULDER = [[-.81, .622], [-.44, .90], [0, 1], [.44, .90], [.78, .63]]
const PEARL = [[-.81, .79], [-.44, .94], [0, 1], [.44, .90], [.78, .63], [.92, .392], [.98, .20]]
const BUBBLE = [...SHOULDER, [.93, .39], [1.02, .25], [1.16, .20], [1.22, .13]]

type Tip = FlowStrand & Crown

// Some of the shortest paths curl back so sharply that the inside of
// the tube folds over itself. Ease only those bends, leaving both ends
// in place. Use the same tangent samples at every quality setting.
function easeTightBends(path: THREE.CubicBezierCurve3) {
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let pass = 0; pass < 4; pass++) {
    path.getTangent(0, a)
    let tight = false
    for (let i = 1; i <= 10; i++) {
      path.getTangent(i / 10, b)
      if (a.dot(b) < .84) {
        tight = true
        break
      }
      a.copy(b)
    }
    if (!tight) return
    path.v1.lerp(a.lerpVectors(path.v0, path.v3, 1 / 3), .16)
    path.v2.lerp(b.lerpVectors(path.v0, path.v3, 2 / 3), .16)
  }
}

// Extend the folded, fleshy oral disc over the rock. Its outer lip sits
// behind the skirt of short tentacles and follows their lower third.
function oralDisc(skin: CoralSkin, compact = false) {
  const point = new THREE.Vector3()
  const sides = compact ? 48 : 128
  const rows = [[.055, 0, 0], [.08, .027, .12], [.148, .055, .25], [.18, .084, .39],
    [.188, .109, .49], [.157, .153, .53], [.09, .183, .57]]
  for (const [row, [radius, height, weight]] of rows.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = -i * 2 * Math.PI / sides
      const fold = Math.sin(7 * a + weight) + .46 * Math.cos(15 * a - weight)
      const r = radius * (1 + .08 * fold)
      point.set(r * Math.cos(a) + .017, height + .021 * weight * fold, .88 * r * Math.sin(a))
      skin.point(point, Math.cos(a), Math.sin(a), weight, .5)
    }
    if (row) skin.join(sides)
  }
  skin.point(point.set(.017, .192, 0), 0, 0, .57, .5)
  skin.close(sides)
}

// Sweep a continuous skin through each attachment and crown. Carry the
// cross section along the curve so the tissue never pinches at a turn.
export function growTentacles(source: THREE.BufferGeometry, torch: boolean, compact = false): THREE.BufferGeometry | undefined {
  const strands = readStrands(source)
  if (!strands.length) return
  const sides = torch ? (compact ? 6 : 10) : (compact ? 7 : 12)
  const steps = torch ? (compact ? 8 : 13) : (compact ? 6 : 8)
  const skin = new CoralSkin()
  const tips: Tip[] = []
  const axis = new THREE.Vector3(), across = new THREE.Vector3(), radial = new THREE.Vector3()
  const point = new THREE.Vector3(), center = new THREE.Vector3(), up = new THREE.Vector3()
  const path = new THREE.CubicBezierCurve3()
  const head = new THREE.Vector3(), tangent = new THREE.Vector3()
  const profile = torch ? PEARL : BUBBLE
  const shoulder = torch ? STRAND_SHOULDER.torch : STRAND_SHOULDER.bubble
  const endOffset = torch ? 1 : 1.26

  function ring(radius: number, t: number, seed: number, first = false) {
    if (Math.abs(axis.dot(up)) > .999) {
      if (Math.abs(axis.x) < .8) up.set(1, 0, 0)
      else up.set(0, 0, 1)
    }
    across.crossVectors(up, axis).normalize()
    up.crossVectors(axis, across)
    for (let side = 0; side < sides; side++) {
      const angle = side * 2 * Math.PI / sides
      const c = Math.cos(angle), s = Math.sin(angle)
      radial.copy(across).multiplyScalar(c).addScaledVector(up, s)
      point.copy(center).addScaledVector(radial, radius)
      skin.point(point, c, s, t, seed)
    }
    if (!first) skin.join(sides)
  }

  // Leave space between the inflated tips in 3D, keeping the longer ones
  // that define the silhouette. Short inner strands fill the gaps.
  strands.sort((a, b) => b.end.distanceToSquared(b.root) - a.end.distanceToSquared(a.root))
  for (const { seed, root, mid, end } of strands) {
    const phase = seed * Math.PI * 2
    const curl = Math.sin(phase * 3), wave = Math.cos(phase * 5)
    const twist = Math.sin(phase * 7), turn = Math.cos(phase * 11)
    const radius = torch ? .0061 + .0011 * turn : .0109 + .0025 * twist
    const neck = radius * (torch ? .76 + .08 * wave : .53)
    path.v0.copy(root)
    if (torch) {
      // Lift the long torch tentacles into the surge. Bent tips turn
      // back with the flow while shorter strands roll over the rim.
      const dx = end.x - .054, dz = end.z + .082
      const skirt = THREE.MathUtils.smoothstep(Math.hypot(dx, dz), .085, .326)
      head.set(dx * .68 + dz * .34 + .043 + .036 * curl, end.y * .39 + .289 + .046 * wave - .123 * skirt - .066 * dz,
        dz * .605 + .133 + .041 * Math.cos(phase * 3))
      tangent.set(2.9 * dx - .12 + .90 * twist, 1.24 - .77 * skirt + .76 * Math.sin(phase * 4),
        2.9 * dz + .39 + .59 * turn)
      path.v1.lerpVectors(root, mid, .69)
      path.v1.x += -.068 + .145 * Math.cos(phase * 2)
      path.v1.y += .132 + .057 * curl
      path.v1.z += .175 + .080 * Math.sin(phase * 2)
    } else {
      // A single folded oral disc supports a close-set canopy. Tilt the
      // outer bulbs away from its center without curling back under it.
      const distance = Math.hypot(end.x, end.z)
      const a = Math.atan2(end.z, end.x)
      const polar = Math.min(1.68, 1.64 * (distance / .328) ** 1.62 + .083 * curl)
      const lobe = .016 * Math.cos(4 * a + .42) + .012 * Math.sin(7 * a) + .014 * wave
      const skirt = THREE.MathUtils.smoothstep(polar, 1.32, 1.71)
      const r = (.222 + lobe - .018 * skirt) * Math.sin(polar)
      const x = r * Math.cos(a), z = r * Math.sin(a)
      const fold = .015 * Math.sin(18 * x + 6 * z) + .014 * Math.cos(24 * z - 7 * x)
      const y = .142 + .116 * Math.cos(polar) + fold + .021 * turn + .12 * (end.y - .2) + (.096 - .079 * skirt) * x
      head.set(1.08 * x + .09 * y, y, .94 * z)
      tangent.set(2.8 * x + .17 + .28 * twist, .96 * Math.cos(polar) + .45 + .23 * curl, 2.7 * z + .28 * turn)
      path.v1.lerpVectors(root, head, .53)
      path.v1.x += .021 * curl
      path.v1.y += -.018 + .017 * wave
      path.v1.z += .013 * Math.cos(phase * 2)
    }
    const gap = torch ? .0192 : .0193
    if (tips.some(tip => tip.center.distanceToSquared(head) < gap * gap)) continue
    const start = skin.vertexCount
    tangent.normalize()
    const length = torch ? radius : radius * (1.13 + .26 * wave)
    path.v3.copy(head).addScaledVector(tangent, -1.32 * length)
    const handle = torch ? .074 + .031 * wave : .035 + .011 * curl
    path.v2.copy(path.v3).addScaledVector(tangent, -handle)
    if (torch) {
      easeTightBends(path)
      // Rotate the bead into the eased tangent. Translate both control
      // points together so the join remains smooth at the new neck.
      tangent.subVectors(path.v3, path.v2).normalize()
      const neckShift = point.copy(head).addScaledVector(tangent, -1.32 * length).sub(path.v3)
      path.v3.add(neckShift)
      path.v2.add(neckShift)
    }

    up.set(0, 0, 1)
    center.copy(root).multiplyScalar(torch ? 1 : .61).setY(0)
    axis.set(0, 1, 0)
    ring(.011, 0, seed, true)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      path.getPoint(t, center)
      path.getTangent(t, axis)
      const column = THREE.MathUtils.lerp(torch ? .0078 : .012, neck, t) + (torch ? .00094 : .0038) * Math.sin(Math.PI * t)
      ring(column, t * shoulder, seed)
    }
    axis.copy(tangent)
    for (const [offset, width] of profile) {
      center.copy(head).addScaledVector(tangent, offset * length)
      const fraction = (offset + 1.32) / (endOffset + 1.32)
      ring(radius * width, shoulder + fraction * (1 - shoulder), seed)
    }
    point.copy(head).addScaledVector(tangent, endOffset * length)
    skin.point(point, 0, 0, 1, seed)
    skin.close(sides)
    tips.push({ center: head.clone(), root, radius, start, end: skin.vertexCount })
  }
  if (!torch) oralDisc(skin, compact)
  const surface = skin.geometry()
  shadeCrowns(surface, tips)
  attachStrandFlow(surface, tips)
  if (!torch) {
    // Store each bubble-tip tentacle's bulb center per vertex so WebGPU clownfish
    // deflection evaluates one cohesive bend vector per strand without squashing
    // cross-sections or tearing oral disc attachments (AQ-197).
    const centers = new Float32Array(surface.getAttribute('position').count * 3)
    for (const { center: tipCenter, start, end } of tips) {
      for (let i = start; i < end; i++) tipCenter.toArray(centers, 3 * i)
    }
    surface.setAttribute('strandCenter', new THREE.BufferAttribute(centers, 3))
  }
  return surface
}
