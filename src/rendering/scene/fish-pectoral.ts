import * as THREE from 'three'

type Steering = {
  pectoralLeftFlareRad: number
  pectoralRightFlareRad: number
  pectoralLeftPitchRad: number
  pectoralRightPitchRad: number
}

export type PectoralStroke = {
  seek(seconds: number): void
  advance(dt: number, steering: Steering, effort?: number): void
  /** After each fresh clip pose, coordinate fin propulsion with the spine
   * and return the remaining gain for the procedural tail wave. */
  afterClip?(speed: number, escape: boolean): number
}

// Hinge coordinates and lateral clearance in bind units. Sweep and lift are
// radians, with the stroke clock independent of spine playback at hover.
type StrokeProfile = {
  x: number, y: number, z: number, clearance: number,
  minimum: number, amplitude: number, lift: number, hz: number,
}

const strokes = {
  'ocellaris-clownfish': {
    x: .202, y: -.027, z: -.105, clearance: 0,
    minimum: .075, amplitude: .235, lift: .16, hz: 1,
  },
  'banggai-cardinalfish': {
    x: .102, y: .125, z: -.058, clearance: .023,
    minimum: .23, amplitude: .42, lift: .36, hz: 1.5,
  },
} as const satisfies Record<string, StrokeProfile>

// Capture these transforms on the instance before starting its animation mixer.
// The clownfish bones pivot near the snout. Rotate about the actual fin insertion
// instead, in spine_1 space (+X left, +Y tailward, +Z dorsal).
export function bindPectoralStroke(
  speciesId: string, left?: THREE.Object3D, right?: THREE.Object3D, override?: StrokeProfile,
): PectoralStroke | undefined {
  const profile = override ?? (Object.hasOwn(strokes, speciesId) ? strokes[speciesId as keyof typeof strokes] : undefined)
  if (!left || !right || !profile) return
  const { x, y, z, clearance, minimum, amplitude, lift: liftAngle } = profile
  const rotation = new THREE.Quaternion()
  const angles = new THREE.Euler(0, 0, 0, 'ZXY')
  const offset = new THREE.Vector3()
  let phase = 0

  function bindSide(bone: THREE.Object3D, side: number) {
    const rest = bone.quaternion.clone()
    const hinge = new THREE.Vector3(side * x, y, z)
    const arm = bone.position.clone().sub(hinge)
    hinge.x += side * clearance
    return (flare = 0, pitch = 0, effort = 1) => {
      // Keep the recovery stroke outside the flank, including on the outside
      // of a turn. Recompute from bind pose so steering cannot move the root.
      const sweep = minimum + Math.max(0, amplitude * effort * (1 - Math.sin(phase)) + .5 * flare)
      const lift = liftAngle * effort * Math.cos(phase) + .5 * pitch
      rotation.setFromEuler(angles.set(lift, 0, -side * sweep))
      bone.quaternion.multiplyQuaternions(rotation, rest)
      bone.position.copy(hinge).add(offset.copy(arm).applyQuaternion(rotation))
    }
  }
  const port = bindSide(left, 1)
  const starboard = bindSide(right, -1)
  const rate = 2 * Math.PI * profile.hz
  return {
    seek(seconds) {
      phase = seconds * rate
      port()
      starboard()
    },
    advance(dt, steering, effort) {
      phase = (phase + dt * rate) % (2 * Math.PI)
      port(steering.pectoralLeftFlareRad, steering.pectoralLeftPitchRad, effort)
      starboard(steering.pectoralRightFlareRad, steering.pectoralRightPitchRad, effort)
    },
  }
}
