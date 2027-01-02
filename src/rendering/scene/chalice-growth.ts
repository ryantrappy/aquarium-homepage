import * as THREE from 'three'
import { seatChaliceSupports } from './reef-growth'

const smooth = THREE.MathUtils.smoothstep

// Unroll each of the three supplied whorls into a disc. A single oral
// field controls both the actual raised cup and the colour in the shader.
function eyeDistance(u: number, v: number, seed: number) {
  const angle = u * 2 * Math.PI
  const scale = 1.05 + .38 * (1 - smooth(seed, .5, .9)) + .43 * (1 - smooth(seed, .4, .5))
  const radius = (v - .01) / .69 * scale
  const x = Math.cos(angle) * radius + 17 * seed
  const y = Math.sin(angle) * radius + 43 * seed
  let best = 1
  for (let i = 0; i < 4; i++) {
    const a = Math.floor(x) + (i & 1), b = Math.floor(y) + (i >> 1)
    const key = a + b * 65537
    let h = Math.imul(key ^ (key >>> 16), 0x7feb352d)
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
    const size = ((h >>> 16) & 255) / 255, aspect = .77 + .52 * size
    const dx = (x - a - .68 * ((h & 255) / 255 - .5)) * aspect
    const dy = (y - b - .68 * (((h >>> 8) & 255) / 255 - .5)) / aspect
    const fringe = Math.cos(12 * Math.atan2(dy, dx) + size * 13)
    best = Math.min(best, Math.hypot(dx, dy) * (1 + .073 * fringe) / (.68 + .32 * size))
  }
  return best
}

export function growChalice(source: THREE.BufferGeometry) {
  const { position, color, uv } = source.attributes
  if (!position || !uv || color?.itemSize !== 4) return
  const mesh = seatChaliceSupports(source) ?? source.clone()
  const out = mesh.getAttribute('position'), mask = mesh.getAttribute('color')
  for (let i = 0; i < position.count; i++) {
    const growth = color.getY(i)
    if (growth < .0061) continue
    const x = position.getX(i), z = position.getZ(i)
    const d = eyeDistance(uv.getX(i), uv.getY(i), color.getZ(i))
    const upper = smooth(growth, .026, .052)
    const lip = (1 - smooth(d, .107, .32)) * (.31 + .69 * smooth(d, .025, .108))
    const returnEdge = smooth(growth, .0061, .017) * (1 - smooth(growth, .022, .121))
    const fold = Math.sin(x * 83 + z * 47) + .46 * Math.sin(z * 198 - x * 54)
    // Offset the entire rolled edge together. The aperiodic scallops
    // break up the hard border without splitting the underside seam.
    const scallop = .0045 * returnEdge * Math.sin(162 * x + 95 * z + fold)
    out.setX(i, x + scallop)
    out.setZ(i, z + .73 * scallop)
    // Local +Y faces the glass after mounting. Curl the lip back toward
    // the rock, applying the same offset across the split bevel vertices.
    out.setY(i, position.getY(i) + .021 * upper * lip - returnEdge * (.041 + .010 * fold))
    mask.setX(i, 1 - d)
    mask.setW(i, color.getW(i) * (1 - .25 * returnEdge))
  }
  mesh.computeVertexNormals()
  mesh.computeBoundingBox()
  mesh.computeBoundingSphere()
  return mesh
}
