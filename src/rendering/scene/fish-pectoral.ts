import * as THREE from 'three'

type Steering = {
  pectoralLeftFlareRad: number
  pectoralRightFlareRad: number
  pectoralLeftPitchRad: number
  pectoralRightPitchRad: number
}

export type PectoralStroke = {
  seek(seconds: number): void
  advance(dt: number, steering: Steering): void
}

// Capture these transforms on the instance before starting its animation mixer.
// The clownfish bones pivot near the snout. Rotate about the actual fin insertion
// instead, in spine_1 space (+X left, +Y tailward, +Z dorsal).
export function bindPectoralStroke(
  speciesId: string, left?: THREE.Object3D, right?: THREE.Object3D,
): PectoralStroke | undefined {
  if (speciesId !== 'ocellaris-clownfish' || !left || !right) return
  const rotation = new THREE.Quaternion()
  const angles = new THREE.Euler(0, 0, 0, 'ZXY')
  const offset = new THREE.Vector3()
  let phase = 0

  function bindSide(bone: THREE.Object3D, side: number) {
    const rest = bone.quaternion.clone()
    const hinge = new THREE.Vector3(side * .202, -.027, -.105)
    const arm = bone.position.clone().sub(hinge)
    return (flare = 0, pitch = 0) => {
      // Keep the recovery stroke outside the flank, including on the outside
      // of a turn. Recompute from bind pose so steering cannot move the root.
      const sweep = Math.max(.075, .31 - .235 * Math.sin(phase) + .5 * flare)
      const lift = .16 * Math.cos(phase) + .5 * pitch
      rotation.setFromEuler(angles.set(lift, 0, -side * sweep))
      bone.quaternion.multiplyQuaternions(rotation, rest)
      bone.position.copy(hinge).add(offset.copy(arm).applyQuaternion(rotation))
    }
  }
  const port = bindSide(left, 1)
  const starboard = bindSide(right, -1)
  const rate = 2 * Math.PI
  return {
    seek(seconds) {
      phase = seconds * rate
      port()
      starboard()
    },
    advance(dt, steering) {
      phase = (phase + dt * rate) % (2 * Math.PI)
      port(steering.pectoralLeftFlareRad, steering.pectoralLeftPitchRad)
      starboard(steering.pectoralRightFlareRad, steering.pectoralRightPitchRad)
    },
  }
}
