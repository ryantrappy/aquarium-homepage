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
const PEARL = [[-.81, .79], [-.44, .94], [0, 1], [.44, .90], [.78, .63], [.92, .392], [.98, .20]]
const BUBBLE = [[-.92, .72], [-.56, .92], [-.18, 1.07], [.16, 1.12], [.54, .98],
  [.78, .77], [.94, .53], [1.07, .33], [1.17, .21]]

type Tip = FlowStrand & Crown

// Some of the shortest paths curl back so sharply that the inside of
// the tube folds over itself. Ease only those bends, leaving both ends
// in place. Use the same tangent samples at every quality setting.
function easeTightBends(path: THREE.CubicBezierCurve3, minDot: number) {
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let pass = 0; pass < 4; pass++) {
    path.getTangent(0, a)
    let tight = false
    for (let i = 1; i <= 10; i++) {
      path.getTangent(i / 10, b)
      if (a.dot(b) < minDot) {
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

// More rings where the curve turns, fewer on straight runs. Use one
// cumulative table so both LODs follow the same bends and endpoints.
function bendSamples(path: THREE.CubicBezierCurve3, table: Float32Array, samples: Float32Array) {
  const previous = path.getPoint(0), axis = path.getTangent(0)
  const point = new THREE.Vector3(), tangent = new THREE.Vector3()
  for (let i = 1; i < table.length; i++) {
    const t = i / (table.length - 1)
    path.getPoint(t, point)
    path.getTangent(t, tangent)
    table[i] = table[i - 1] + previous.distanceTo(point) + .055 * axis.distanceTo(tangent)
    previous.copy(point)
    axis.copy(tangent)
  }
  let next = 1
  const end = table.length - 1
  for (let i = 1; i < samples.length - 1; i++) {
    const target = table[end] * i / (samples.length - 1)
    while (next < end && table[next] < target) next++
    const t = THREE.MathUtils.inverseLerp(table[next - 1], table[next], target)
    samples[i] = (next - 1 + t) / end
  }
}

// Extend the folded, fleshy oral disc over the rock. Its outer lip sits
// behind the skirt of short tentacles and follows their lower third.
function oralDisc(skin: CoralSkin, compact = false) {
  const point = new THREE.Vector3()
  const sides = compact ? 48 : 128
  const rows = [[.055, 0, 0], [.084, .027, .12], [.131, .055, .25], [.15, .084, .39],
    [.153, .109, .49], [.131, .143, .53], [.075, .162, .57]]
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
  skin.point(point.set(.017, .168, 0), 0, 0, .57, .5)
  skin.close(sides)
}

// Sweep a continuous skin through each attachment and crown. Carry the
// cross section along the curve so the tissue never pinches at a turn.
export function growTentacles(source: THREE.BufferGeometry, torch: boolean, compact = false): THREE.BufferGeometry | undefined {
  const strands = readStrands(source)
  if (!strands.length) return
  const sides = torch ? (compact ? 6 : 10) : (compact ? 7 : 12)
  const steps = torch ? (compact ? 8 : 13) : (compact ? 6 : 9)
  const table = new Float32Array(25), samples = new Float32Array(steps + 1)
  samples[steps] = 1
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
    // A drawn-out column has less volume left in the vesicle. Carry the
    // same inflation through the neck, swelling and translucent shoulder.
    const inflation = .5 + .29 * twist + .21 * Math.cos(32 * end.x + 10 * end.z)
    // Extended columns carry soft fleshy tips while a larger share swell
    // into plump, translucent bubble vesicles along the sunlit crown.
    const bulb = THREE.MathUtils.smoothstep(inflation, .22, .78)
    const radius = torch ? .0054 + .0012 * turn : .0045 + .0071 * bulb
    const neck = torch ? radius * (.62 + .091 * wave) : .00375 + .00215 * inflation
    path.v0.copy(root)
    if (torch) {
      // Sweep long Euphyllia glabrescens ribbons cohesively in the tank current
      // with sinuous S-curves while outer skirt strands drape softly over the rim.
      const dx = end.x - .054, dz = end.z + .082
      const skirt = THREE.MathUtils.smoothstep(Math.hypot(dx, dz), .085, .326)
      const flow = .074 + .046 * (1 - skirt) + .018 * wave
      head.set(dx * .64 + dz * .30 + .043 + flow + .042 * curl, end.y * .39 + .278 + .068 * wave - .132 * skirt - .062 * dz,
        dz * .58 + .135 + .046 * Math.cos(phase * 3) + .016 * curl)
      tangent.set(2.35 * dx + 1.55 + .85 * twist, .96 - .94 * skirt + .88 * Math.sin(phase * 4),
        2.45 * dz + .42 + .64 * turn)
      path.v1.lerpVectors(root, mid, .71)
      path.v1.x += -.032 + .125 * Math.cos(phase * 2) + .42 * flow
      path.v1.y += .142 + .064 * curl
      path.v1.z += .168 + .086 * Math.sin(phase * 2)
    } else {
      // Loose fans follow the folds in the oral disc. Keep a low hollow at
      // the mouth. The rim streams outwards, the inner strands turn up.
      const distance = Math.hypot(end.x, end.z)
      const a = Math.atan2(end.z, end.x)
      const polar = THREE.MathUtils.clamp(1.56 * (distance / .328) ** 1.57 + .09 * curl, .08, 1.63)
      const reach = Math.sin(polar)
      const lobe = Math.cos(4 * a + .42) + .57 * Math.sin(7 * a)
      const r = (.224 + .015 * lobe + .017 * wave) * reach
      const x = r * Math.cos(a), z = r * Math.sin(a)
      const fold = Math.sin(22 * x + 8 * z) + .62 * Math.cos(29 * z - 5 * x)
      const hollow = 1 - THREE.MathUtils.smoothstep(r, .02, .11)
      const drape = reach * (.5 + .5 * Math.sin(phase * 13 + fold))
      const lift = .022 * fold + .036 * turn - .038 * drape + .013 * (1 - bulb) + .24 * (end.y - .19) - .049 * hollow
      const y = .144 + .13 * Math.cos(polar) + lift + .054 * x - .078 * z
      // Longer columns stream out of the cleft with cohesive current drape,
      // while shorter, sheltered tentacles fold softly over the opposite rim.
      const lean = .255 * y + .024 * Math.sin(14 * z - 5 * x) + .016 * drape
      head.set(.985 * x - lean + .018 * fold - .022 * drape,
        Math.max(.104 + .013 * wave, y), z * .94 + .028 * drape)
      tangent.set(1.85 * x + .48 * fold - .62 * twist - 3.35 * lean, Math.max(.14, .42 + .68 * Math.cos(polar) + .24 * curl - .34 * drape),
        1.75 * z + .46 * turn + .46 * drape)
      path.v1.lerpVectors(root, mid, .89)
      path.v1.x += .042 * curl - .018 * fold - .36 * lean
      path.v1.y = THREE.MathUtils.lerp(root.y, head.y, .37) + .024 * wave + .078 * drape
      path.v1.z += .031 * Math.cos(phase * 2) + .012 * drape
    }
    const gap = torch ? .0192 : .0215
    if (tips.some(tip => tip.center.distanceToSquared(head) < gap * gap)) continue
    const start = skin.vertexCount
    tangent.normalize()
    const length = torch ? radius : .0144 - .0042 * inflation + .0022 * wave
    path.v3.copy(head).addScaledVector(tangent, -1.32 * length)
    const handle = torch ? .074 + .031 * wave : .066 + .026 * curl
    path.v2.copy(path.v3).addScaledVector(tangent, -handle)
    easeTightBends(path, torch ? .84 : .962)
    // Rotate the bead into the eased tangent. Translate both control
    // points together so the join remains smooth at the new neck.
    tangent.subVectors(path.v3, path.v2).normalize()
    const neckShift = point.copy(head).addScaledVector(tangent, -1.32 * length).sub(path.v3)
    path.v3.add(neckShift)
    path.v2.add(neckShift)
    if (!torch) bendSamples(path, table, samples)

    up.set(0, 0, 1)
    center.copy(root).multiplyScalar(torch ? 1 : .61).setY(0)
    axis.set(0, 1, 0)
    ring(.011, 0, seed, true)
    for (let i = 0; i <= steps; i++) {
      const t = torch ? i / steps : samples[i]
      path.getPoint(t, center)
      path.getTangent(t, axis)
      const column = THREE.MathUtils.lerp(torch ? .0062 : .0081 + .0016 * twist, neck, t) + (torch ? .00037 : .00061) * Math.sin(Math.PI * t)
      ring(column, t * shoulder, seed)
    }
    axis.copy(tangent)
    // Some swollen tips narrow gently into a fleshy papilla; keep the
    // shoulder and centre fixed so bubbles stay rounded rather than spiky.
    const taper = torch ? 0 : .34 + .34 * Math.sin(phase * 19)
    for (const [offset, width] of profile) {
      const necking = taper * THREE.MathUtils.smoothstep(offset, .16, .94)
      center.copy(head).addScaledVector(tangent, (offset + .32 * necking) * length)
      const fraction = (offset + 1.32) / (endOffset + 1.32)
      ring(radius * width * (1 - .34 * necking), shoulder + fraction * (1 - shoulder), seed)
    }
    point.copy(head).addScaledVector(tangent, (endOffset + .32 * taper) * length)
    skin.point(point, 0, 0, 1, seed)
    skin.close(sides)
    tips.push({ center: head.clone(), root, radius, start, end: skin.vertexCount })
  }
  if (!torch) oralDisc(skin, compact)
  const surface = skin.geometry()
  if (torch) shadeCrowns(surface, tips)
  else shadeCrowns(surface, tips, .22, .79)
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
