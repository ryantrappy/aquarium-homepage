import * as THREE from 'three'
import { growZoanthids } from './zoanthid-crowns'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The supplied polyp has one stalk, an oral disc and 26 independently
// animated skirt filaments. Draco quantizes phases in Standard, so two
// distant polyps can share a phase. Keep a spatial check within each bin.
type Group = { phase: number; first: THREE.Vector3; vertices: number[] }

export function expandZoanthids(source: THREE.BufferGeometry, webgpu = false, compact = false): THREE.BufferGeometry | undefined {
  const uv = source.getAttribute('uv1')
  const p = source.getAttribute('position')
  const index = source.index
  if (!uv || !p || !index) return
  const point = new THREE.Vector3()
  function groups(min: number, max: number, span: number) {
    const bins = new Map<number, Group[]>()
    for (let i = 0; i < p.count; i++) {
      const t = uv.getX(i)
      if (t < min || t >= max) continue
      const phase = uv.getY(i)
      const bin = bins.get(phase) ?? []
      point.fromBufferAttribute(p, i)
      let group = bin.find(item => item.first.distanceToSquared(point) < span * span)
      if (!group) {
        group = { phase, first: point.clone(), vertices: [] }
        bin.push(group)
        bins.set(phase, bin)
      }
      group.vertices.push(i)
    }
    return [...bins.values()].flat()
  }
  function center(group: Group) {
    const box = new THREE.Box3()
    for (const i of group.vertices) box.expandByPoint(point.fromBufferAttribute(p, i))
    return box.getCenter(new THREE.Vector3())
  }
  const roots = groups(0, 0.05, 0.046)
  const discs = groups(0.30, 0.36, 0.055)
  if (!roots.length || !discs.length) return
  const polyps = discs.map(disc => {
    const mouth = center(disc)
    const matches = roots.filter(root => root.phase === disc.phase)
    const root = matches.sort((a, b) => a.first.distanceToSquared(mouth) - b.first.distanceToSquared(mouth))[0]
    if (!root) return
    const foot = center(root)
    const axis = mouth.clone().sub(foot).normalize()
    return { mouth, foot, axis, root, phase: disc.phase, vertices: disc.vertices }
  }).filter(item => item !== undefined)
  if (!polyps.length) return
  if (webgpu && source.hasAttribute('color')) return growZoanthids(source, polyps, compact)
  for (const group of [...groups(0.05, 0.30, 0.046), ...groups(0.36, 1.01, 0.023)]) {
    let best = Infinity
    let owner = polyps[0]
    for (const polyp of polyps) {
      // Each successive filament advances the parent phase by 0.28 / 26.
      const delta = (group.phase - polyp.phase + 1) % 1
      const step = Math.round(delta * 26 / 0.28)
      const error = Math.abs(delta - step * 0.28 / 26)
      if (step > 25 || error > 0.00026) continue
      const score = group.first.distanceToSquared(polyp.mouth) + error * 0.4
      if (score < best) {
        best = score
        owner = polyp
      }
    }
    if (Number.isFinite(best)) owner.vertices.push(...group.vertices)
  }

  const grown = source.clone()
  const pos = grown.getAttribute('position')
  const offset = new THREE.Vector3()
  const tilt = new THREE.Quaternion()
  const colors = grown.getAttribute('color')
  const buds = new Map<number, THREE.Vector3>()
  for (const polyp of polyps) {
    const { mouth, foot, axis, phase, vertices } = polyp
    const turn = phase * Math.PI * 2
    const opening = 0.5 + 0.5 * Math.sin(turn * 7)
    const diameter = 1.02 + 0.45 * opening
    const extension = 0.86 + 0.24 * Math.cos(turn * 3)
    tilt.setFromEuler(new THREE.Euler(0.12 + Math.sin(turn) * 0.22, 0, Math.cos(turn * 2) * 0.21))

    // Sprout a shorter daughter from isolated stalks. Lean into free
    // space away from the closest disc, sharing the parent attachment.
    let nearest = Infinity
    const lean = new THREE.Vector3()
    for (const other of polyps) {
      if (other === polyp) continue
      const distance = mouth.distanceTo(other.mouth)
      if (distance < nearest) {
        lean.subVectors(mouth, other.mouth)
        nearest = distance
      }
    }
    const bud = nearest > 0.029 && nearest < 0.075
    lean.projectOnPlane(axis).normalize()
    for (const i of vertices) {
      point.fromBufferAttribute(p, i).sub(foot)
      const h = point.dot(axis)
      const weight = uv.getX(i)
      const flare = THREE.MathUtils.smoothstep(weight, 0.08, 0.32)
      offset.copy(point).addScaledVector(axis, -h)
        .multiplyScalar(1 + (diameter - 1) * flare + 0.1 * Math.max(0, weight - 0.38))
      // Less expanded polyps lift the edges inward around the mouth.
      const cup = (1 - opening) * 0.013 * Math.max(0, weight - 0.32)
      offset.addScaledVector(axis, h * extension + cup).applyQuaternion(tilt)
      point.copy(foot).add(offset)
      pos.setXYZ(i, point.x, point.y, point.z)
      if (colors && weight >= 0.3) {
        const light = (1.18 + 0.38 * opening) * (weight > 0.36 ? 1.48 : 1)
        colors.setXYZ(i, colors.getX(i) * light, colors.getY(i) * light, colors.getZ(i) * light)
      }
      if (bud) buds.set(i, foot.clone().addScaledVector(offset, 0.69).addScaledVector(lean, 0.008 + 0.024 * flare))
    }
    if (bud) {
      for (const i of polyp.root.vertices) {
        buds.set(i, point.fromBufferAttribute(p, i).sub(foot).multiplyScalar(0.69).add(foot).addScaledVector(lean, 0.008).clone())
      }
    }
  }
  grown.computeVertexNormals()
  const result = buds.size ? addBuds(grown, buds) : grown
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return result
}

// Compact only the selected polyps into a second index range, retaining
// texture coordinates, vertex colors and flutter data in one draw.
function addBuds(parent: THREE.BufferGeometry, buds: Map<number, THREE.Vector3>) {
  const child = new THREE.BufferGeometry()
  const map = new Map<number, number>()
  let nextIndex = 0
  for (const id of buds.keys()) map.set(id, nextIndex++)
  for (const [name, attribute] of Object.entries(parent.attributes)) {
    const data = new Float32Array(buds.size * attribute.itemSize)
    let j = 0
    for (const [i, point] of buds) {
      if (name === 'position') point.toArray(data, j * 3)
      else for (let c = 0; c < attribute.itemSize; c++) {
        data[j * attribute.itemSize + c] = attribute.getComponent(i, c)
      }
      j++
    }
    child.setAttribute(name, new THREE.BufferAttribute(data, attribute.itemSize))
  }
  const index = parent.index!
  const faces: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const a = map.get(index.getX(i)), b = map.get(index.getX(i + 1)), c = map.get(index.getX(i + 2))
    if (a !== undefined && b !== undefined && c !== undefined) faces.push(a, b, c)
  }
  child.setIndex(faces)
  child.computeVertexNormals()
  return mergeGeometries([parent, child])
}
