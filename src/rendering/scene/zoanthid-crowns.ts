import * as THREE from 'three'
import { CoralSkin, shadeCrowns, type Crown } from './coral-skin'

type Disc = {
  phase: number
  foot: THREE.Vector3
  mouth: THREE.Vector3
  axis: THREE.Vector3
  vertices: number[]
}

// The collar has its own motion weight (.34), but the mouth, disc and dark
// border all share .32. Sample the inner and middle rings by radius so that
// reordered Draco vertices and bright flecks can't overwrite a whole face.
function pigments(source: THREE.BufferGeometry, disc: Disc, widthSq: number) {
  const { position, uv1, color } = source.attributes
  const skirt = new THREE.Color(0, 0, 0), face = skirt.clone(), mouth = skirt.clone()
  const point = new THREE.Vector3(), sample = new THREE.Color(), average = skirt.clone()
  for (const i of disc.vertices) {
    sample.fromBufferAttribute(color, i)
    average.add(sample)
    const d2 = point.fromBufferAttribute(position, i).distanceToSquared(disc.mouth)
    if (uv1.getX(i) > .33) skirt.add(sample)
    else if (d2 < .25 ** 2 * widthSq) mouth.add(sample)
    else if (d2 > .48 ** 2 * widthSq && d2 < .77 ** 2 * widthSq) face.add(sample)
  }
  // Preserve hue while removing the contact shadow already in the bake.
  // Single-ring previews may have no collar or mouth samples.
  function restore(c: THREE.Color, value: number, fallback: THREE.Color) {
    const peak = Math.max(c.r, c.g, c.b)
    if (peak > 0) c.multiplyScalar(value / peak)
    else c.copy(fallback)
  }
  restore(face, .50, average.multiplyScalar(1 / disc.vertices.length))
  restore(skirt, .83, face)
  restore(mouth, 1, face)
  return { skirt, face, mouth }
}

// Column, flared shoulder, rolled rim, oral depression and raised mouth.
// Each row gives radius, height in disc radii and amount of flutter.
const BUTTON = [
  [.90, 0, 0], [.64, 0, .12], [.77, -.28, .26], [.98, -.10, .31],
  [1, .086, .32], [.88, .15, .32], [.70, .072, .32],
  [.43, .002, .32], [.24, .028, .32], [.135, .135, .32],
]

export function growZoanthids(source: THREE.BufferGeometry, discs: Disc[], compact = false) {
  const skin = new CoralSkin()
  const p = source.getAttribute('position')
  const point = new THREE.Vector3(), radial = new THREE.Vector3(), side = new THREE.Vector3()
  const center = new THREE.Vector3(), cross = new THREE.Vector3(), tangent = new THREE.Vector3()
  const pigment = new THREE.Color()
  const crowns = discs.map(disc => {
    const { foot, mouth, axis, phase } = disc
    const normal = axis.clone().lerp(new THREE.Vector3(.61 * Math.cos(phase * 46),
      .33 + .47 * Math.sin(phase * 27), .89), .42).normalize()
    const reach = mouth.distanceTo(foot)
    const stretch = .69 + .21 * Math.cos(phase * 49)
    const head = foot.clone().addScaledVector(axis, stretch * reach).addScaledVector(normal, .32 * reach)
    let widthSq = 0
    for (const i of disc.vertices) widthSq = Math.max(widthSq, point.fromBufferAttribute(p, i).distanceToSquared(mouth))
    const radius = THREE.MathUtils.clamp(Math.sqrt(widthSq), .013, .024)
    return { disc, head, normal, radius, bud: false, colors: pigments(source, disc, widthSq) }
  })

  // Ease close neighbours apart in their common tangent plane. Preserve the
  // original buried feet, including the colonies cloned onto vertical rock.
  for (let step = 0; step < 3; step++) {
    for (const [i, a] of crowns.entries()) {
      for (let j = 0; j < i; j++) {
        const b = crowns[j]
        const gap = a.head.distanceTo(b.head)
        const target = (a.radius + b.radius) * .97
        if (gap >= target) continue
        radial.subVectors(a.head, b.head).projectOnPlane(a.normal).normalize()
        a.head.addScaledVector(radial, (target - gap) * .32)
        b.head.addScaledVector(radial, (target - gap) * -.32)
      }
    }
  }

  // On the outside of a colony a younger, smaller polyp can grow
  // sideways from the same stolon. Fill free space below exposed lips.
  const crest = Math.max(...crowns.map(c => c.head.y))
  for (const parent of crowns.slice()) {
    // A high rear ledge is exposed above the front row. A small forward
    // bud can cover its bare column even when the colony faces the rock.
    const rear = parent.head.z < -.01
    if (rear && parent.head.y < crest - 2 * parent.radius) continue
    const { disc, colors } = parent
    const radius = parent.radius * (.54 + .18 * Math.sin(disc.phase * 25))
    const normal = new THREE.Vector3(.28 * Math.cos(disc.phase * 41), -.31, .87)
      .lerp(parent.normal, .31).normalize()
    for (const side of rear ? [0] : [-1, 1, 0]) {
      radial.set(.69 * side + .22 * Math.sin(disc.phase * 64), -.93, side === 0 ? .92 : .57).normalize()
      const head = parent.head.clone().addScaledVector(radial, parent.radius * (side === 0 ? 3.0 : 1.84))
      if (head.y < -.023 || crowns.some(c => head.distanceToSquared(c.head) < (.94 * (radius + c.radius)) ** 2)) continue
      crowns.push({ disc, head, normal, radius, bud: true, colors })
    }
  }

  const faces: Array<Crown & { normal: THREE.Vector3 }> = []
  for (const { disc, head, normal, radius, bud, colors } of crowns) {
    const start = skin.vertexCount
    const sides = bud ? (compact ? 7 : 11) : (compact ? 10 : 16)
    const phase = bud ? (disc.phase + .47 + .22 * Math.sin(head.x * 39)) % 1 : disc.phase
    const foot = disc.foot
    const { skirt, face, mouth } = colors
    const turn = phase * Math.PI * 2
    // Mix closed fleshy dome buds, half-cupped discs, and undulating open
    // crowns in daylight so adjacent polyps never look stamped identically.
    const closed = (.5 + .5 * Math.cos(turn * 3.7 + head.x * 31 + head.z * 23)) ** 1.45
    const tuck = THREE.MathUtils.smoothstep(closed, .52, .96)
    // Let neighboring skirts meet around the colony. Keep the emerging
    // buds smaller, with their mouths tucked between the larger faces.
    const r = radius * (bud ? 1.15 - closed * .26 : 1.12 - closed * .30) * (1 - .38 * tuck)
    const u = new THREE.Vector3(1, 0, 0).cross(normal).normalize()
    const v = new THREE.Vector3().crossVectors(normal, u)
    function direction(a: number) {
      radial.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
      side.crossVectors(normal, radial)
    }
    function fold(a: number) {
      return .128 * Math.sin(3 * a + turn) + .068 * Math.sin(5 * a - 2 * turn)
    }
    // At all eleven mounts the local origin is embedded in live rock.
    // Grow a flared, overlapping basal mat into that common attachment.
    // The compressed exports share it even on steep faces of the arch.
    for (const [fraction, drop, size] of [[.06, -.006, .33], [.78, -.020, .68]]) {
      center.copy(foot).multiplyScalar(fraction)
      center.y += drop
      for (let k = 0; k < sides; k++) {
        const angle = k * Math.PI * 2 / sides
        direction(angle)
        point.copy(center).addScaledVector(radial, r * size * (1 + fold(angle)))
        skin.point(point, Math.cos(angle), Math.sin(angle), 0, phase, skirt)
      }
      if (fraction > .1) skin.join(sides)
    }
    for (const [row, [width, h, weight]] of BUTTON.entries()) {
      if (row < 2) {
        center.lerpVectors(foot, head, row * .62)
        if (row) center.addScaledVector(u, .31 * r * Math.sin(2 * turn)).addScaledVector(v, .22 * r)
      }
      else center.copy(head).addScaledVector(normal, (h + .45 * closed * width ** 3) * r)
      pigment.copy(skirt).lerp(face, THREE.MathUtils.smoothstep(1 - width, .12, .30))
        .lerp(mouth, 1 - THREE.MathUtils.smoothstep(width, .14, .30))
      for (let k = 0; k < sides; k++) {
        const angle = k * Math.PI * 2 / sides
        direction(angle)
        const wave = fold(angle) * width * width
        point.copy(center).addScaledVector(radial, r * width * (1 + wave))
        if (row >= 2) point.addScaledVector(normal, r * wave)
        skin.point(point, width * Math.cos(angle), width * Math.sin(angle), weight, phase, pigment)
      }
      skin.join(sides)
    }
    point.copy(head).addScaledVector(normal, .071 * r)
    skin.point(point, 0, 0, .32, phase, mouth)
    skin.close(sides)

    // Short water-filled lashes grow out of the collar in two staggered
    // rows. Each follows its parent and gains a little independent tip lag.
    const lashes = (bud ? (compact ? 11 : 18) : (compact ? 17 : 29)) + Math.floor(phase * (compact ? 3 : 5))
    for (let i = 0; i < lashes; i++) {
      const angle = turn + (i + .17 * Math.sin(4 * i + turn)) * Math.PI * 2 / lashes
      direction(angle)
      const w = fold(angle), offset = Math.cos(i * 4.6 + turn)
      const row = Math.sin(i * Math.PI + turn)
      const lift = .34 + .42 * closed + .15 * row + .15 * offset
      const length = .42 + .16 * offset - .28 * closed
      const base = (.832 + .074 * row) * (1 + w)
      const seed = (phase + .22 * Math.sin(angle) + .09 * offset + 1) % 1
      const facets = bud || compact ? 3 : 4
      function lash(t: number, width: number) {
        center.copy(head).addScaledVector(radial, r * (base + length * t - (.11 + .78 * tuck) * t * t))
          .addScaledVector(normal, r * (.48 * closed + w + lift * t * t))
          .addScaledVector(side, .175 * r * offset * t)
        if (width === 0) {
          skin.point(center, 1, 1, 1, seed, skirt)
          skin.close(facets)
          return
        }
        tangent.copy(radial).multiplyScalar(length - (.22 + 1.56 * tuck) * t).addScaledVector(normal, 2 * lift * t).normalize()
        cross.crossVectors(tangent, side)
        for (let k = 0; k < facets; k++) {
          const a = k * Math.PI * 2 / facets
          point.copy(center).addScaledVector(side, Math.cos(a) * width * r)
            .addScaledVector(cross, Math.sin(a) * width * r)
          // The root rides the disc exactly. Only the outer ring gains
          // a separate phase, so the fringe stays attached in a surge.
          skin.point(point, 1, 1, .32 + .68 * t, t === 0 ? phase : seed, skirt)
        }
        if (t > 0) skin.join(facets)
      }
      lash(0, .128)
      lash(.72, .096 + .026 * tuck)
      lash(1, 0)
    }
    faces.push({ start, end: skin.vertexCount, center: head, radius: r, normal: normal.clone() })
  }
  const surface = skin.geometry()
  shadeCrowns(surface, faces, .10, .32)
  // Precompute per-vertex nocturnal cupping offsets (`polypClose`) so WebGPU Actinic Night
  // partially closes zoanthid skirts smoothly around each polyp's true oral center without
  // detaching stalks or distorting adjacent polyps (AQ-198).
  const posAttr = surface.getAttribute('position')
  const uv1Attr = surface.getAttribute('uv1')
  const closeOffsets = new Float32Array(posAttr.count * 3)
  const rel = new THREE.Vector3()
  const radVec = new THREE.Vector3()
  for (const { start, end, center: polypCenter, radius: polypRadius, normal: polypNormal } of faces) {
    const safeR = Math.max(polypRadius, 0.005)
    for (let i = start; i < end; i++) {
      const w = uv1Attr.getX(i)
      if (w <= 0.28) continue
      rel.fromBufferAttribute(posAttr, i).sub(polypCenter)
      const axial = rel.dot(polypNormal)
      radVec.copy(rel).addScaledVector(polypNormal, -axial)
      const radLen = radVec.length()
      const rimFactor = THREE.MathUtils.smoothstep(w, 0.28, 0.34) * THREE.MathUtils.smoothstep(radLen, safeR * 0.45, safeR * 1.05)
      const lashFactor = THREE.MathUtils.smoothstep(w, 0.33, 0.98)
      const inwardPull = Math.min(0.72, 0.36 * rimFactor + 0.36 * lashFactor)
      const cupLift = safeR * (0.26 * rimFactor + 0.34 * lashFactor)
      closeOffsets[3 * i] = -radVec.x * inwardPull + polypNormal.x * cupLift
      closeOffsets[3 * i + 1] = -radVec.y * inwardPull + polypNormal.y * cupLift
      closeOffsets[3 * i + 2] = -radVec.z * inwardPull + polypNormal.z * cupLift
    }
  }
  surface.setAttribute('polypClose', new THREE.BufferAttribute(closeOffsets, 3))
  return surface
}
