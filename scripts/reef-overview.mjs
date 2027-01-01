// Offline conservative occlusion for rigid, opaque, two-sided colonies.
// Work in image-plane coordinates per colony. Focal length and aspect ratio
// just scale the projection, so coverage depends on the eye, not the crop.
import { Vector3 } from 'three'

export function overviewMasks(reef, { overviewEye, overviewSignature }) {
  const result = {}
  reef.traverse((mesh) => {
    const id = mesh.userData.reefPrimitive?.id
    if (!mesh.isMesh || !mesh.userData.shaftStaticOccluder || !id?.startsWith('coral_')) return
    if (!mesh.geometry.index || id in result) throw new Error('Expected a single indexed mesh for ' + id)
    const p = mesh.geometry.getAttribute('position')
    const v = new Vector3()
    const coords = new Float64Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).sub(overviewEye)
      if (v.z >= 0) throw new Error('Colony behind camera: ' + id)
      coords[i * 3] = v.x / -v.z
      coords[i * 3 + 1] = v.y / -v.z
      coords[i * 3 + 2] = -v.z
    }
    const mask = Buffer.from(colonyFaces(coords, mesh.geometry.index.array, mesh.geometry.getAttribute('branchPolyp')))
    result[id] = { signature: overviewSignature(mesh, mask.toString('latin1')), faces: mask.toString('base64') }
  })
  return result
}

// The moving polyp triangles are appended after the rigid cup walls.
// They can swing out from behind a branch and expose it in turn. Exclude
// them from both the coverage proof and the set of faces we can discard.
export function colonyFaces(coords, index, motion, size = 2048) {
  const first = motion ? index.findIndex(vertex => motion.getW(vertex) !== 0) : -1
  if (first < 0) return visibleFaces(coords, index, size)
  const rigid = Math.floor(first / 3)
  const mask = new Uint8Array(Math.ceil(index.length / 24))
  if (rigid) mask.set(visibleFaces(coords, index.subarray(0, 3 * rigid), size))
  for (let i = rigid; i < index.length / 3; i++) mask[i >> 3] |= 1 << (i & 7)
  return mask
}

// Weld exact projected triples only to match the same geometric edge across
// colour and normal seams. Same-side faces leave a silhouette edge open.
function edgeNeighbors(p, index) {
  const ids = new Uint32Array(p.length / 3),
    vertices = new Map()
  for (let i = 0; i < ids.length; i++) {
    const key = p[3 * i] + ',' + p[3 * i + 1] + ',' + p[3 * i + 2]
    if (!vertices.has(key)) vertices.set(key, vertices.size)
    ids[i] = vertices.get(key)
  }
  const edges = new Map(),
    mate = new Int32Array(index.length).fill(-1)
  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i],
      b = 3 * index[i + 1],
      c = 3 * index[i + 2]
    const area = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a])
    if (Math.abs(area) < 1e-9) continue
    for (let k = 0; k < 3; k++) {
      const start = ids[index[i + k]],
        end = ids[index[i + ((k + 1) % 3)]]
      const key = area > 0 ? start * ids.length + end : end * ids.length + start
      const rev = area < 0 ? start * ids.length + end : end * ids.length + start
      const adj = edges.get(rev)
      if (adj !== undefined) {
        mate[i + k] = adj - (adj % 3)
        mate[adj] = i
        edges.delete(rev)
      } else edges.set(key, i + k)
    }
  }
  return mate
}

// A face at the cell center proves coverage only if its continuous sheet
// covers the entire padded square. Walk every edge crossing that square.
// At a boundary or fold, reject this sheet. Otherwise take its farthest vertex.
function createDepthQuery(p, index) {
  const adj = edgeNeighbors(p, index),
    seen = new Uint32Array(index.length),
    queue = new Uint32Array(index.length)
  // A new stamp per query avoids clearing a face-sized array for every cell.
  let stamp = 0
  return function covered(i, x, y, h) {
    let start = 0,
      end = 1,
      z = 0
    queue[0] = i
    seen[i] = ++stamp
    while (start < end) {
      const base = queue[start++]
      for (let k = 0; k < 3; k++) {
        const e = base + k,
          a = index[e] * 3,
          b = index[base + ((k + 1) % 3)] * 3
        z = Math.max(z, p[a + 2])
        const ax = p[a] - x,
          ay = p[a + 1] - y,
          bx = p[b] - x,
          by = p[b + 1] - y
        // Separating axes of a segment and an axis-aligned square.
        if ((ax > h && bx > h) || (ax < -h && bx < -h) || (ay > h && by > h) || (ay < -h && by < -h)) continue
        if (Math.abs(ax * by - bx * ay) > h * (Math.abs(ax - bx) + Math.abs(ay - by))) continue
        const next = adj[e]
        if (next < 0) return Infinity
        if (seen[next] !== stamp) {
          seen[next] = stamp
          queue[end++] = next
        }
      }
    }
    return z
  }
}

// A cell is occluded only when its *entire* area is covered by a closer
// surface. Keep all uncertain faces.
export function visibleFaces(positions, index, size = 2048, pad = 0.32) {
  let left = Infinity,
    bottom = Infinity,
    right = -Infinity,
    top = -Infinity
  for (let i = 0; i < positions.length; i += 3) {
    left = Math.min(left, positions[i])
    bottom = Math.min(bottom, positions[i + 1])
    right = Math.max(right, positions[i])
    top = Math.max(top, positions[i + 1])
  }
  const scale = (size - 4) / Math.max(right - left, top - bottom)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (positions[i] - left) * scale + 2
    positions[i + 1] = (positions[i + 1] - bottom) * scale + 2
  }
  const mask = new Uint8Array(Math.ceil(index.length / 24)),
    cover = new Float32Array(size * size).fill(Infinity)
  const coveringDepth = createDepthQuery(positions, index)

  // Pass 0 builds conservative depth for full cells. Pass 1 keeps a
  // triangle if even one touched cell might see it. Expand both tests by
  // a subcell guard for rasterization precision and keep near-depth ties.
  for (const testVisibility of [false, true]) {
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3,
        b = index[i + 1] * 3,
        c = index[i + 2] * 3
      const ax = positions[a],
        ay = positions[a + 1],
        bx = positions[b],
        by = positions[b + 1],
        cx = positions[c],
        cy = positions[c + 1]
      const loX = Math.floor(Math.min(ax, bx, cx) - pad),
        hiX = Math.floor(Math.max(ax, bx, cx) + pad)
      const loY = Math.floor(Math.min(ay, by, cy) - pad),
        hiY = Math.floor(Math.max(ay, by, cy) + pad)
      const sign = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) >= 0 ? 1 : -1
      // Inward normals of AB, BC, CA. Each half-plane test can then be
      // split into a constant per row and a single multiply per column.
      const abX = (ay - by) * sign,
        abY = (bx - ax) * sign,
        bcX = (by - cy) * sign,
        bcY = (cx - bx) * sign,
        caX = (cy - ay) * sign,
        caY = (ax - cx) * sign
      const h = testVisibility ? -(0.5 + pad) : 0
      const t0 = abX * ax + abY * ay + h * (Math.abs(abX) + Math.abs(abY))
      const t1 = bcX * bx + bcY * by + h * (Math.abs(bcX) + Math.abs(bcY))
      const t2 = caX * cx + caY * cy + h * (Math.abs(caX) + Math.abs(caY))
      const z = testVisibility
        ? Math.min(positions[a + 2], positions[b + 2], positions[c + 2]) - 0.001
        : Math.max(positions[a + 2], positions[b + 2], positions[c + 2])
      outer: for (let y = loY; y <= hiY; y++) {
        const r0 = t0 - abY * (y + 0.5),
          r1 = t1 - bcY * (y + 0.5),
          r2 = t2 - caY * (y + 0.5)
        for (let x = loX; x <= hiX; x++) {
          const px = x + 0.5
          if (px * abX < r0 || px * bcX < r1 || px * caX < r2) continue
          const offset = y * size + x
          if (!testVisibility) {
            if (z < cover[offset]) cover[offset] = Math.min(cover[offset], coveringDepth(i, px, y + 0.5, 0.5 + pad))
          } else if (cover[offset] >= z) {
            const id = i / 3
            mask[id >> 3] |= 1 << (id % 8)
            break outer
          }
        }
      }
    }
  }
  return mask
}
