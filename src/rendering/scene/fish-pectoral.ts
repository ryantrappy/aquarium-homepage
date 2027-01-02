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
  afterClip?(speed: number, escape: boolean, dt?: number, cruiseSpeed?: number, perched?: boolean): number | undefined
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
   * smoothly toward `minAsymmetry` (default 0) as swimming effort increases. */
  hoverAsymmetry?: number,
  /** Optional floor on left/right phase offset (rad) during patrol/cruise so
   * alternating labriform/anemonefish scullers avoid symmetric "airplane-wing" poses. */
  minAsymmetry?: number,
  /** Optional ceiling on total sweep angle (rad) so steering flare never over-folds the fin. */
  maxSweep?: number,
}

const strokes = {
  'banggai-cardinalfish': {
    x: .102, y: .125, z: -.058, clearance: .023,
    minimum: .23, amplitude: .42, lift: .22, hz: 1.4,
    feather: .16, hoverAsymmetry: .4,
  },
} as const satisfies Record<string, StrokeProfile>

// Capture these transforms on the instance before starting its animation mixer.
// Hinge coordinates are in spine_1 space (+X left, +Y tailward, +Z dorsal).
export function bindPectoralPair(left: THREE.Object3D, right: THREE.Object3D, profile: StrokeProfile) {
  const {
    x, y, z, clearance, minimum, amplitude, lift: liftAngle,
    feather: featherAngle = 0,
    maxSweep = Number.POSITIVE_INFINITY,
  } = profile
  const rotation = new THREE.Quaternion()
  const angles = new THREE.Euler(0, 0, 0, 'ZXY')
  const offset = new THREE.Vector3()

  function bindSide(bone: THREE.Object3D, side: number) {
    const rest = bone.quaternion.clone()
    const hinge = new THREE.Vector3(side * x, y, z)
    const arm = bone.position.clone().sub(hinge)
    hinge.x += side * clearance
    return (phase: number, effort = 1, spread = 0, pitch = 0) => {
      // Keep the recovery stroke outside the flank, including on the outside
      // of a turn. Recompute from bind pose so steering cannot move the root.
      const rawSweep = minimum + Math.max(0, amplitude * effort * (1 - Math.sin(phase)) + spread)
      const sweep = Math.min(maxSweep, rawSweep)
      const lift = liftAngle * effort * Math.cos(phase) + pitch
      // Feather the blade edge-on during recovery and broadside during the power
      // stroke using spanwise Y-axis twist coupled to stroke velocity.
      const feather = side * featherAngle * effort * Math.cos(phase)
      rotation.setFromEuler(angles.set(lift, feather, -side * sweep))
      bone.quaternion.multiplyQuaternions(rotation, rest)
      bone.position.copy(hinge).add(offset.copy(arm).applyQuaternion(rotation))
    }
  }
  return { port: bindSide(left, 1), starboard: bindSide(right, -1) }
}

export function bindPectoralStroke(
  speciesId: string, left?: THREE.Object3D, right?: THREE.Object3D, override?: StrokeProfile,
): PectoralStroke | undefined {
  const profile: StrokeProfile | undefined = override ?? (Object.hasOwn(strokes, speciesId) ? strokes[speciesId as keyof typeof strokes] : undefined)
  if (!left || !right || !profile) return
  const { port, starboard } = bindPectoralPair(left, right, profile)
  const { hoverAsymmetry = 0, minAsymmetry = 0 } = profile
  let phase = 0
  const rate = 2 * Math.PI * profile.hz
  const asymmetryOffsetFor = (effort = 1) => {
    if (!(hoverAsymmetry > 0) && !(minAsymmetry > 0)) return 0
    // Full gentle alternation at hover (`effort <= 0.6`), blending smoothly to
    // `minAsymmetry` (default 0, synchronous) during cruising power strokes (`effort >= 0.95`).
    const syncBlend = THREE.MathUtils.smoothstep(effort, .6, .95)
    return minAsymmetry + (hoverAsymmetry - minAsymmetry) * (1 - syncBlend)
  }
  return {
    seek(seconds) {
      phase = seconds * rate
      port(phase)
      starboard(phase)
    },
    advance(dt, steering, effort = 1) {
      phase = (phase + dt * rate) % (2 * Math.PI)
      const asym = asymmetryOffsetFor(effort)
      port(phase, effort, .5 * steering.pectoralLeftFlareRad, .5 * steering.pectoralLeftPitchRad)
      starboard(phase + asym, effort, .5 * steering.pectoralRightFlareRad, .5 * steering.pectoralRightPitchRad)
    },
  }
}
