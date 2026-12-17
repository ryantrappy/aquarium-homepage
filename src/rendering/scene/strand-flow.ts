import * as THREE from 'three'

// Past this bend weight the entire tip follows the last moving ring.
export const STRAND_SHOULDER = { hammer: .84, bubble: .80, torch: .92 } as const

export type FlowStrand = {
  start: number
  end: number
  root: THREE.Vector3
  center: THREE.Vector3
}

// Store one sample of the current per strand. Every point around the same
// cross section must travel together, including the tips of a wide hammer.
export function attachStrandFlow(geometry: THREE.BufferGeometry, strands: FlowStrand[]) {
  const data = new Float32Array(geometry.getAttribute('position').count * 4)
  geometry.setAttribute('strandFlow', new THREE.BufferAttribute(data, 4))
  if (!strands.length) return
  const mean = new THREE.Vector3()
  let length = 0
  for (const { center, root } of strands) {
    mean.add(center)
    length += center.distanceTo(root)
  }
  mean.divideScalar(strands.length)
  const average = Math.max(.001, length / strands.length)
  const axis = new THREE.Vector3()
  for (const { center, root, start, end } of strands) {
    // A moving front encounters one side of the colony first. A smaller
    // ripple bends around it. Use rest coordinates so the phase is stable.
    const x = center.x - mean.x, z = center.z - mean.z
    const arrival = 4.5 * x + 2.3 * z + .31 * Math.sin(15 * z - 7 * x)
    axis.subVectors(center, root).divideScalar(average)
    for (let i = start; i < end; i++) {
      data[4 * i] = arrival
      axis.toArray(data, 4 * i + 1)
    }
  }
}
