import { MathUtils, SkinnedMesh, type BufferGeometry, type Object3D } from 'three'
import type { GuestSpecies } from '../../lib/reef-stocking'

const { smoothstep } = MathUtils

// The authored body primitive contains separate, indexed fin membranes.
// Separate them by connectivity in bind space so their roots stay planted
// when the profile changes. Never depend on the exporter's vertex order.
function surfaceParts(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position')
  const index = geometry.getIndex()!
  const parents = Uint32Array.from({ length: position.count }, (_, i) => i)
  function root(i: number) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]]
      i = parents[i]
    }
    return i
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = root(index.getX(i))
    parents[root(index.getX(i + 1))] = a
    parents[root(index.getX(i + 2))] = a
  }
  const bounds = new Map<number, { low: number; high: number; front: number }>()
  for (const i of index.array) {
    const id = root(i)
    const box = bounds.get(id) ?? { low: Infinity, high: -Infinity, front: -Infinity }
    box.low = Math.min(box.low, position.getY(i))
    box.high = Math.max(box.high, position.getY(i))
    box.front = Math.max(box.front, position.getZ(i))
    bounds.set(id, box)
  }
  return (i: number) => bounds.get(root(i))
}

/** Fit a copy of the rigged skin. Preserve UVs, skin weights, joints and clips. */
export function fitReefGuest(model: Object3D, species: GuestSpecies) {
  const owned: BufferGeometry[] = []
  model.updateMatrixWorld(true)
  model.traverse(mesh => {
    if (!(mesh instanceof SkinnedMesh) || !mesh.geometry.index) return
    const geometry = mesh.geometry.clone()
    owned.push(geometry)
    mesh.geometry = geometry
    const partAt = surfaceParts(geometry)
    const position = geometry.getAttribute('position')
    for (let i = 0; i < position.count; i++) {
      const part = partAt(i)
      if (!part) continue
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const dorsal = part.low > 0 && part.high > .4
      const tail = part.front < -.55
      if (species === 'moorish-idol') {
        // A thin, swept white pennant rises from the first dorsal rays.
        const ray = dorsal ? Math.exp(-(((z - .1) / .115) ** 2)) * smoothstep(y, .465, .625) : 0
        const arc = .54 * Math.sin(ray * 1.75)
        const trailing = smoothstep(-z, .1, .74) * smoothstep(Math.abs(y), .13, .62)
        position.setXYZ(i, x, y * (1.12 - .37 * trailing) + arc, z - .98 * ray + .13 * trailing)
      } else if (species === 'four-stripe-damselfish') {
        const fork = tail ? .13 * smoothstep(-z, .74, 1) * (1 - smoothstep(Math.abs(y), .03, .26)) : 0
        const round = smoothstep(-z, .32, .71) * smoothstep(Math.abs(y), .19, .54)
        position.setXYZ(i, x * 1.08, y * (1.12 - .26 * round), z + fork + .08 * round)
      } else {
        // The resting porcupinefish has a rounded head and trunk, a narrow
        // peduncle, opposing rear fins and no pelvic fins.
        const belly = smoothstep(z, -.64, .15)
        const cheek = smoothstep(z, .56, .93)
        let width = x * (1.19 + .76 * belly + .38 * cheek)
        let height = y * (.96 + .1 * belly + .5 * cheek)
        let along = z
        if (dorsal || (part.high < 0 && part.front < .15)) {
          along = -.48 + (z + .6) * .28
          height = y * .75
        } else if (part.high < -.3 && part.front > .15) {
          // Tuck the rig's ventral membranes entirely inside the belly.
          height *= .42
        } else if (tail) {
          height *= .79
          along += .08 * smoothstep(Math.abs(y), .05, .25)
        } else if (part.front > .9) {
          // Short, laid-back dermal spines break up the dorsal silhouette.
          const ridge = Math.max(0, Math.sin(63 * z + 21 * y) * Math.cos(49 * x)) ** 4
          const barb = .032 * ridge * smoothstep(y, -.22, .15) * (1 - cheek)
          width += Math.sign(x) * barb
          height += barb
          along -= barb
        }
        position.setXYZ(i, width, height, along)
      }
    }
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
  })
  return () => owned.forEach(geometry => geometry.dispose())
}
