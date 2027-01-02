import { setSurfaceInputs } from './surface-inputs'
import { attachStrandFlow, STRAND_SHOULDER, type FlowStrand } from './strand-flow'
import { shadeCrowns, type Crown } from './coral-skin'
import * as THREE from 'three'

// UV1 identifies each head and the amount of tissue above the skeleton.
// Derive an axis from its immobile foot and moving lip in either GLB tier.
export function hammerTissue(source: THREE.BufferGeometry, webgpu = false, compact = false): THREE.BufferGeometry | undefined {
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
  const sections: number[] = []
  const strands: (FlowStrand & Crown)[] = []
  const polyps: { depth: number, faces: number[] }[] = []
  const umber = new THREE.Color('#553421')
  const amber = new THREE.Color('#b37437')
  const gold = new THREE.Color('#ffb725')
  const tip = new THREE.Color()
  const color = new THREE.Color()
  const sides = compact ? 10 : 18
  const up = new THREE.Vector3(0, 1, 0)
  const growth = new THREE.Vector3()
  const rim = new THREE.Color(webgpu ? '#defec9' : '#abf9c4')
  const mint = new THREE.Color('#78c94f')
  const pigment = new THREE.Color()
  const x = new THREE.Vector3(), z = new THREE.Vector3()
  const center = new THREE.Vector3()
  // Join the round stem to a wide, curved, folded end in one continuous
  // skin. Each row gives distance, half span, thickness and edge curl.
  // In the native renderer keep a full, rounded cross section almost
  // to the apex. Close the short seam on the crown, away from its sides.
  const rings = webgpu
    ? compact
      ? [
          [0, .008, .008, 0], [.49, .007, .007, 0], [.72, .010, .0089, .0015],
          [STRAND_SHOULDER.hammer, .018, .0107, .003], [.91, .019, .0108, .003],
          [.97, .016, .0082, .0025], [1, .008, .0014, .0016],
        ]
      : [
          [0, .008, .008, 0], [.24, .0076, .0076, 0], [.49, .007, .007, 0],
          [.64, .008, .0078, .001], [.72, .010, .0089, .0015], [.78, .015, .010, .002],
          [STRAND_SHOULDER.hammer, .018, .0107, .003], [.90, .019, .011, .003], [.95, .018, .010, .0028],
          [.985, .015, .0071, .0023], [1, .008, .0014, .0016],
        ]
    : [
    [0, .008, .008, 0], [.24, .008, .008, 0], [.49, .007, .007, 0],
    [.69, .006, .006, .001], [.77, .007, .006, .002], [.82, .012, .0065, .004],
    [.86, .0175, .007, .006], [.91, .020, .007, .007], [.96, .018, .006, .008],
    [.99, .015, .004, .006], [1, .008, .0016, .004],
  ]
  for (const [phase, { base, lip }] of heads) {
    if (base.isEmpty() || lip.isEmpty()) continue
    const foot = base.getCenter(new THREE.Vector3())
    const crown = lip.getCenter(new THREE.Vector3())
    // Low heads on the front of the skeleton point almost horizontally.
    // Let their polyps grow up into the flow before they spread apart.
    crown.y += .023 + .013 * Math.sin(phase * 39)
    const low = 1 - THREE.MathUtils.smoothstep(foot.y, .075, .13)
    crown.z += .036 * low
    // On the native mesh the raised lip sits forward and leans subtly with tank flow.
    // The anchored base stays inside the original corallite.
    if (webgpu) {
      crown.x += .016
      crown.z += .034
    }
    const axis = crown.clone().sub(foot).normalize()
    const u = new THREE.Vector3(1, 0, 0).cross(axis).normalize()
    const v = new THREE.Vector3().crossVectors(axis, u)
    const radial = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const count = 21 + Math.floor(phase * 4)
    for (let j = 0; j < count; j++) {
      const a = j * 2.399963 + phase * 17
      const r = Math.sqrt((j + 0.45) / count)
      const seed = (phase + j * 0.75487766) % 1
      const scale = (webgpu ? .85 : .88) + .16 * Math.cos(a * 5.1) + .09 * r
      const twist = a * 1.7 + phase
      // The two lobes swell independently. Alternate wider cupped anchors with
      // sinuous rolled crescents and organically varied tip lean into the current.
      const fold = webgpu ? .74 + .62 * Math.sin(twist) : 1.17 + .32 * Math.sin(twist)
      const lean = Math.sin(a * 2.3 + phase * 6)
      const swell = Math.cos(a * 11)
      radial.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
      const reach = webgpu ? .91 - .32 * r * r + seed * .41 : .93 - .39 * r * r + seed * .37
      growth.copy(crown).sub(foot).multiplyScalar(reach).addScaledVector(radial, (webgpu ? .055 : .061) * r)
      growth.y += Math.min(0, radial.y) * (webgpu ? .026 : .036) * r * low
      tangent.copy(growth).addScaledVector(up, .016).normalize()
      x.copy(u).multiplyScalar(Math.sin(twist)).addScaledVector(v, Math.cos(twist))
      z.crossVectors(tangent, x).normalize()
      x.crossVectors(z, tangent)
      if (webgpu) tip.set('#985530').lerp(mint, seed * seed)
      else tip.set('#8ad344').lerp(gold, .04 + .76 * seed)
      const faces: number[] = []
      const start = vertices.length / 3
      for (const [row, [t, span, thickness, curl]] of rings.entries()) {
        center.copy(foot).addScaledVector(radial, r * .018).addScaledVector(growth, t)
          .addScaledVector(up, .012 * t * t)
          .addScaledVector(z, (webgpu ? .018 : .009) * Math.sin(Math.PI * t) * Math.sin(a * 3))
        const cap = THREE.MathUtils.smoothstep(t, webgpu ? .62 : .69, .87)
        const bend = .001 + cap * fold
        const radius = span / Math.sin(bend) * (webgpu ? 1 + cap * (.074 + .33 * lean) : 1)
        color.copy(umber).lerp(amber, t).lerp(tip, cap)
        for (let k = 0; k < sides; k++) {
          const c = Math.cos(k * 2 * Math.PI / sides), s = Math.sin(k * 2 * Math.PI / sides)
          // Wrap the membrane around a circular arc. Keeping thickness
          // normal to the arc gives both ends a round return.
          const angle = bend * c
          const depth = s * thickness * (webgpu ? 1.02 + cap * (.18 * swell + .28 * c * c + .16 * c * lean) : 1)
          const rise = webgpu ? 1.24 * c * c + 1.56 * swell * c - .44 : .24 * c * c + (seed - .5) * c
          point.copy(center).addScaledVector(x, (radius - depth) * Math.sin(angle) * scale)
            .addScaledVector(z, (radius * (1 - Math.cos(angle)) + depth * Math.cos(angle)) * scale)
            .addScaledVector(tangent, curl * rise)
          // Bend downward-facing tissue away from the foot plane without
          // flattening the terminal folds against it.
          if (point.y < 0.04) point.y = 0.04 * Math.exp(point.y / 0.04 - 1)
          vertices.push(point.x, point.y, point.z)
          const edge = webgpu
            ? cap * (.20 * c * c + .80 * THREE.MathUtils.smoothstep(t, .86, 1))
            : cap * (.44 * c * c + .56 * THREE.MathUtils.smoothstep(t, .91, 1))
          // Brown column pigment gives way to a pale fluorescent cushion.
          // The water-filled shaft transmits more light than the tip or foot.
          pigment.copy(color).lerp(rim, webgpu ? .78 * edge * edge + .03 * cap : edge * edge * .87)
          const alpha = webgpu
            ? 1 - .63 * THREE.MathUtils.smoothstep(t, .06, .49) + .29 * cap - .08 * edge
            : 1 - .36 * THREE.MathUtils.smoothstep(t, .08, .66) + .26 * cap - .24 * edge
          colors.push(pigment.r, pigment.g, pigment.b, alpha)
          if (webgpu) sections.push(c, s)
          motion.push(t, seed)
          if (row === 0) continue
          const b = start + row * sides, i = b + k, next = b + (k + 1) % sides
          faces.push(i - sides, next - sides, i, i, next - sides, next)
        }
      }
      // Close across the short dimension so the cap follows the crescent.
      const last = vertices.length / 3 - sides
      for (let k = 0; k < sides / 2; k++) {
        const l = last + k, h = last + (sides - k) % sides
        if (k) faces.push(l, last + sides - k - 1, h)
        if (k + 1 < sides / 2) faces.push(l, l + 1, last + sides - k - 1)
      }
      polyps.push({ depth: center.z, faces })
      if (webgpu) strands.push({ start, end: vertices.length / 3, root: foot, center: center.clone(), radius: .0115 * scale })
    }
  }
  if (!polyps.length) return

  // Retain the supplied pedestal and lower walls, including the original
  // contact outline. The upper cups are now covered by individual polyps.
  const remap = new Map<number, number>()
  const index = source.index
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
    if (Math.max(uv.getX(a), uv.getX(b), uv.getX(c)) > 0.48) continue
    // A short edge in the Standard pedestal collapses during quantization.
    if (webgpu) {
      point.fromBufferAttribute(p, a)
      x.fromBufferAttribute(p, b).sub(point)
      z.fromBufferAttribute(p, c).sub(point)
      if (x.cross(z).lengthSq() === 0) continue
    }
    for (const id of [a, b, c]) {
      if (!remap.has(id)) {
        remap.set(id, vertices.length / 3)
        vertices.push(p.getX(id), p.getY(id), p.getZ(id))
        if (webgpu) sections.push(0, 0)
        motion.push(0, uv.getY(id))
        color.copy(umber).lerp(amber, uv.getX(id))
        colors.push(color.r, color.g, color.b, 1)
      }
      indices.push(remap.get(id)!)
    }
  }
  // The front glass looks along -Z. Draw the pedestal and deeper polyps
  // first so overlapping translucent stems blend against their neighbors.
  polyps.sort((a, b) => a.depth - b.depth)
  for (const polyp of polyps) indices.push(...polyp.faces)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  if (webgpu) g.setAttribute('uv', new THREE.Float32BufferAttribute(sections, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(motion, 2))
  if (webgpu) attachStrandFlow(g, strands)
  g.setIndex(indices)
  g.computeVertexNormals()
  if (webgpu) shadeCrowns(g, strands)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

// Let light through the thin margins, while the sturdy foot stays opaque.
// This shares the reef lighting pass and requires no refraction target.
export function hammerMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .39, transparent: true,
  })
  setSurfaceInputs(material, { hammer: true })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
float thin = 1.0 - diffuseColor.a;
float rim = 1.0 - abs(dot(geometryNormal, geometryViewDir));
reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.06 + 0.87 * thin);
reflectedLight.indirectDiffuse += vec3(0.06, 0.41, 0.44) * rim * rim * rim * smoothstep(0.0, 0.3, thin);`,
    )
  }
  material.customProgramCacheKey = () => 'hammer-tissue'
  return material
}
