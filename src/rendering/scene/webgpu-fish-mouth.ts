import { BufferGeometry, SkinnedMesh, Vector3, type Node, type Object3D } from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, step, uv, varying, vec3, vec4 } from 'three/tsl'

function splitJaw(id: string) {
  return id === 'royal-gramma' || id === 'banggai-cardinalfish'
}

// Authored head island in the studio atlas, excluding the fins.
export const REEF_MOUTH_CHART = { zMin: .70, uMin: .79, vMax: .14 } as const
const { zMin, uMin, vMax } = REEF_MOUTH_CHART

// The gramma and Banggai GLBs end in open half sections. Join them at
// the midline in the WebGPU template, keeping the original skin weights.
export function prepareWebGPUJaw(id: string, model: Object3D) {
  if (!splitJaw(id)) return
  model.traverse(object => {
    if (!(object instanceof SkinnedMesh)) return
    const geometry: BufferGeometry = object.geometry
    const { position, normal, uv } = geometry.attributes
    const index = geometry.index?.array
    if (!index || !position || !normal || !uv) return
    const vertices = [...new Set(index)]
    const tip = vertices.filter(i => position.getZ(i) > .997)
    if (tip.length !== 48 || tip.every(i => position.getX(i) === 0)) return
    const inside = (i: number) => position.getZ(i) >= zMin && uv.getY(i) <= vMax && uv.getX(i) >= uMin
    const pocket = vertices.filter(inside)
    const rows = (side: number) => pocket.filter(i => position.getX(i) * side > 0)
      .sort((a, b) => position.getZ(b) - position.getZ(a) || position.getY(b) - position.getY(a))
    const left = rows(1), right = rows(-1)
    if (left.length !== (id === 'royal-gramma' ? 16 : 14) || right.length !== left.length) return
    const faces: number[] = []
    const rim = new Set<number>()
    const outside: number[] = []
    // Keep the cavity floor out of the cheek normal. Otherwise the
    // mandible reflects a continuous white line of overhead light.
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2]
      if (inside(a) && inside(b) && inside(c)) continue
      faces.push(a, b, c)
      if (inside(a) || inside(b) || inside(c)) {
        for (const v of [a, b, c]) if (!inside(v)) rim.add(v)
      } else outside.push(a, b, c)
    }
    // Replace the disconnected throat fans with a strip joining the
    // existing pairs of roof and floor vertices. At the jaw hinge the two
    // lip vertices coincide in the rest pose, then part during a strike.
    for (const row of [left, right]) {
      const side = row === left ? 1 : -1
      const corners = [...rim].filter(i => position.getX(i) * side > 0)
        .sort((a, b) => position.getZ(a) - position.getZ(b) || a - b)
      if (corners.length !== row.length || position.getZ(corners[0]) !== position.getZ(corners[1])) return
      row.push(corners[0], corners[1])
      for (let i = 0; i < row.length - 2; i += 2) {
        const [a, b, c, d] = row.slice(i, i + 4)
        if (row === left) faces.push(a, b, c, b, d, c)
        else faces.push(a, c, b, b, c, d)
      }
    }
    for (const i of tip) rim.add(i)
    for (const i of [...tip, left[0], left[1], right[0], right[1]]) position.setX(i, 0)
    const skin = new BufferGeometry().setAttribute('position', position).setIndex(outside)
    skin.computeVertexNormals()
    const next = new Vector3()
    const original = new Vector3()
    for (const i of rim) {
      next.fromBufferAttribute(skin.attributes.normal, i)
      next.lerp(original.fromBufferAttribute(normal, i), .14).normalize()
      if (position.getX(i) === 0) next.set(0, .72 * next.y, 1).normalize()
      normal.setXYZ(i, next.x, next.y, next.z)
    }
    geometry.setIndex(faces)
  })
}

// On the two split jaws the lip is shared with the cheek. Reading UVs at
// the fragment would sample a stripe of flank between the two charts.
// Identify the mouth island *before* interpolation, in the unposed mesh.
export function shadeReefMouth(id: string, lit: Node<'vec4'>, fixture: Node<'vec3'>, up: Node<'float'>) {
  const pocket = step(zMin, positionGeometry.z).mul(step(uMin, uv().x)).mul(step(uv().y, vMax))
  const recess = splitJaw(id) ? float(1) : smoothstep(.81, .93, uv().x).mul(.98).add(.02)
  const depth = varying(pocket.mul(recess))
  // Under the lip only diffuse return light reaches the wet lining.
  // Keep surgeonfish grazing beaks natural warm-ochre/soft-slate rather than a stark black cartoon crease.
  const aperture = smoothstep(.0, .76, depth).oneMinus()
  const deepLining = id === 'yellow-tang'
    ? vec3(.078, .054, .032)
    : id === 'blue-tang'
      ? vec3(.024, .034, .064)
      : vec3(.008, .003, .006)
  const lipLining = id === 'yellow-tang'
    ? vec3(.28, .22, .12)
    : id === 'blue-tang'
      ? vec3(.095, .135, .22)
      : vec3(.093, .040, .036)
  const lining = mix(deepLining, lipLining, aperture)
  const reflected = lining.mul(up.mul(.31).add(.78)).mul(fixture)
  const blend = id === 'yellow-tang' ? smoothstep(0, .024, depth).mul(.72) : smoothstep(0, .012, depth)
  return vec4(mix(lit.rgb, reflected, blend), lit.a)
}
