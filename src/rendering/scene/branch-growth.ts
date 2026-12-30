import { Box3, BufferAttribute, MathUtils, Vector3, type BufferGeometry } from 'three'

// At a growing end the twig continues in only one direction. Radial cups
// are much smaller, so count occupied cells rather than vertices. This also
// makes a dense cap and the reduced mesh contribute comparable weights.
export function markBranchGrowth(geometry: BufferGeometry, cups?: Uint8Array) {
  const p = geometry.getAttribute('position')
  const bounds = new Box3().setFromBufferAttribute(p as BufferAttribute)
  const extent = bounds.getSize(new Vector3())
  const step = Math.max(.009, extent.y * .023, extent.length() / 96)
  const width = Math.ceil(extent.x / step) + 10
  const area = width * (Math.ceil(extent.y / step) + 10)
  const size = area * (Math.ceil(extent.z / step) + 10)
  const occupied = new Uint8Array(size)
  const cells = new Uint32Array(Math.min(size, p.count))
  let count = 0
  const v = new Vector3()
  const coord = (i: number) => v.fromBufferAttribute(p, i).sub(bounds.min).divideScalar(step).addScalar(4)
  for (let i = 0; i < p.count; i++) {
    const { x, y, z } = coord(i)
    const cell = Math.round(x) + width * Math.round(y) + area * Math.round(z)
    if (!occupied[cell]) cells[count++] = cell
    occupied[cell] = 1
  }

  // Local first and second moments in a three-cell radius. Normalizing by
  // the second moment distinguishes a terminal twig from a two-sided shaft.
  const moments = new Float32Array(size * 5)
  for (let dz = -3; dz <= 3; dz++) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const r2 = dx * dx + dy * dy + dz * dz
        if (r2 > 10) continue
        const offset = dx + width * dy + area * dz
        const w = 1 - r2 / 12
        for (let i = 0; i < count; i++) {
          const j = (cells[i] + offset) * 5
          moments[j] += w
          moments[j + 1] += w * dx
          moments[j + 2] += w * dy
          moments[j + 3] += w * dz
          moments[j + 4] += w * r2
        }
      }
    }
  }
  const field = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const j = i * 5
    const m2 = moments[j] * moments[j + 4]
    if (m2 === 0) continue
    const bias = moments[j + 1] ** 2 + moments[j + 2] ** 2 + moments[j + 3] ** 2
    field[i] = Math.sqrt(bias / m2)
  }
  // Pack extension, raised lip, recessed mouth and local exposure into
  // four bytes. They follow the mounted colony through any camera or LOD.
  const growth = new Uint8Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    const { x, y, z } = coord(i)
    const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z)
    const u = x - a, v = y - b, w = z - c
    let bias = 0, density = 0
    for (let k = 0; k < 8; k++) {
      const j = a + (k & 1) + width * (b + (k >> 1 & 1)) + area * (c + (k >> 2))
      const weight = (k & 1 ? u : 1 - u) * (k & 2 ? v : 1 - v) * (k & 4 ? w : 1 - w)
      bias += field[j] * weight
      density += moments[5 * j] * weight
    }
    const height = (p.getY(i) - bounds.min.y) / Math.max(step, extent.y)
    growth[4 * i] = 255 * MathUtils.smoothstep(bias, .36, .74) * MathUtils.smoothstep(height, .06, .21)
    growth[4 * i + 1] = cups?.[i] === 1 ? 255 : 0
    growth[4 * i + 2] = cups?.[i] === 2 ? 255 : 0
    growth[4 * i + 3] = 255 * (1 - MathUtils.smoothstep(density, 10, 44))
  }
  geometry.setAttribute('branchTissue', new BufferAttribute(growth, 4, true))
  return geometry
}
