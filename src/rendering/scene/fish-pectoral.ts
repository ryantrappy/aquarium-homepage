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
  /** Optional relative drive for the next swim step. */
  readonly thrust?: number
  /** After each fresh clip pose, coordinate fin propulsion with the spine
   * and return the remaining gain for the procedural tail wave (undefined leaves
   * the default Lighthill gain untouched). */
  afterClip?(speed: number, escape: boolean, dt?: number): number | undefined
}

// Hinge coordinates and lateral clearance in bind units. Sweep, lift, and
// spanwise feathering twist are radians, with the stroke clock independent of
// spine playback at hover.
export type StrokeProfile = {
  x: number, y: number, z: number, clearance: number,
  minimum: number, amplitude: number, lift: number, hz: number,
  /** Optional spanwise feathering twist (rad) coupled to stroke velocity (`cos(phase)`). */
  feather?: number,
  /** Optional left/right phase offset (rad) at low hover effort that converges
   * smoothly to synchronous rowing as swimming effort increases. */
  hoverAsymmetry?: number,
  /** Optional ceiling on total sweep angle (rad) so steering flare never over-folds the fin. */
  maxSweep?: number,
}

const strokes = {
  'ocellaris-clownfish': {
    x: .202, y: -.027, z: -.105, clearance: 0,
    minimum: .075, amplitude: .235, lift: .14, hz: 1,
    feather: .14, hoverAsymmetry: .35,
  },
  'banggai-cardinalfish': {
    x: .102, y: .125, z: -.058, clearance: .023,
    minimum: .23, amplitude: .42, lift: .22, hz: 1.4,
    feather: .16, hoverAsymmetry: .4,
  },
} as const satisfies Record<string, StrokeProfile>

// Capture these transforms on the instance before starting its animation mixer.
// The clownfish bones pivot near the snout. Rotate about the actual fin insertion
// instead, in spine_1 space (+X left, +Y tailward, +Z dorsal).
export function bindPectoralStroke(
  speciesId: string, left?: THREE.Object3D, right?: THREE.Object3D, override?: StrokeProfile,
): PectoralStroke | undefined {
  const profile: StrokeProfile | undefined = override ?? (Object.hasOwn(strokes, speciesId) ? strokes[speciesId as keyof typeof strokes] : undefined)
  if (!left || !right || !profile) return
  const {
    x, y, z, clearance, minimum, amplitude, lift: liftAngle,
    feather: featherAngle = 0,
    hoverAsymmetry = 0,
    maxSweep = Number.POSITIVE_INFINITY,
  } = profile
  const rotation = new THREE.Quaternion()
  const angles = new THREE.Euler(0, 0, 0, 'ZXY')
  const offset = new THREE.Vector3()
  let phase = 0

  function bindSide(bone: THREE.Object3D, side: number) {
    const rest = bone.quaternion.clone()
    const hinge = new THREE.Vector3(side * x, y, z)
    const arm = bone.position.clone().sub(hinge)
    hinge.x += side * clearance
    return (flare = 0, pitch = 0, effort = 1, sidePhaseOffset = 0) => {
      // Keep the recovery stroke outside the flank, including on the outside
      // of a turn. Recompute from bind pose so steering cannot move the root.
      const localPhase = phase + sidePhaseOffset
      const rawSweep = minimum + Math.max(0, amplitude * effort * (1 - Math.sin(localPhase)) + .5 * flare)
      const sweep = Math.min(maxSweep, rawSweep)
      const lift = liftAngle * effort * Math.cos(localPhase) + .5 * pitch
      // Feather the blade edge-on during recovery and broadside during the power
      // stroke using spanwise Y-axis twist coupled to stroke velocity.
      const feather = side * featherAngle * effort * Math.cos(localPhase)
      rotation.setFromEuler(angles.set(lift, feather, -side * sweep))
      bone.quaternion.multiplyQuaternions(rotation, rest)
      bone.position.copy(hinge).add(offset.copy(arm).applyQuaternion(rotation))
    }
  }
  const port = bindSide(left, 1)
  const starboard = bindSide(right, -1)
  const rate = 2 * Math.PI * profile.hz
  const asymmetryOffsetFor = (effort = 1) => {
    if (!(hoverAsymmetry > 0)) return 0
    // Full gentle alternation at hover (`effort <= 0.6`), blending smoothly to
    // synchronous rowing during cruising power strokes (`effort >= 0.95`).
    const syncBlend = THREE.MathUtils.smoothstep(effort, .6, .95)
    return hoverAsymmetry * (1 - syncBlend)
  }
  return {
    seek(seconds) {
      phase = seconds * rate
      port(0, 0, 1, 0)
      starboard(0, 0, 1, 0)
    },
    advance(dt, steering, effort = 1) {
      phase = (phase + dt * rate) % (2 * Math.PI)
      const asym = asymmetryOffsetFor(effort)
      port(steering.pectoralLeftFlareRad, steering.pectoralLeftPitchRad, effort, 0)
      starboard(steering.pectoralRightFlareRad, steering.pectoralRightPitchRad, effort, asym)
    },
  }
}
