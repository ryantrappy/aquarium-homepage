import type { BufferGeometry } from 'three'

/** Classify whole indexed surfaces. Atlas coordinates and joint weights can
 * overlap across a fin and the body beneath it. */
export function fishSurfaceRoots(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position')
  const faces = geometry.index!.array
  const parents = Uint32Array.from({ length: position.count }, (_, i) => i)
  function root(i: number) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]]
      i = parents[i]
    }
    return i
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = root(faces[i])
    parents[root(faces[i + 1])] = a
    parents[root(faces[i + 2])] = a
  }
  return root
}
