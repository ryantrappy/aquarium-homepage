import { MathUtils } from 'three'
import { SAILFIN_STROKE } from './fish-gait'
import { bindPectoralPair, type PectoralStroke, type StrokeProfile } from './fish-pectoral'
import type { FishTurningRig } from './fish-turning'

const { clamp, smoothstep, lerp } = MathUtils
const tau = 2 * Math.PI

type Blade = Omit<StrokeProfile, 'x' | 'y' | 'z' | 'clearance'>
function blade(hz: number, amplitude: number, options: Partial<Blade> = {}): Blade {
  return { hz, amplitude, minimum: -.06, lift: .18, feather: .18, hoverAsymmetry: .40, maxSweep: .78, ...options }
}

// Keep each authored rig's original cadence and range at cruise.
const profiles: Record<string, Blade> = {
  'royal-gramma': blade(1.48, .26, { lift: .14 }),
  'banggai-cardinalfish': blade(1.35, .34),
  'desjardins-sailfin-tang': SAILFIN_STROKE,
  'flame-angelfish': blade(1.48, .26),
  'copperband-butterflyfish': blade(1.18, .32),
  'mandarin-dragonet': blade(1.85, .36, { minimum: .02, feather: .22, hoverAsymmetry: .55 }),
  'lyretail-anthias': blade(1.48, .26, { lift: .14 }),
  'blue-green-chromis': blade(1.55, .30, { lift: .14 }),
  firefish: blade(1.65, .32, { hoverAsymmetry: .48 }),
  'mccoskers-flasher-wrasse': blade(1.75, .34, { feather: .22 }),
  'yellow-watchman-goby': blade(1.42, .32, { minimum: .02, hoverAsymmetry: .48 }),
  'tailspot-blenny': blade(1.42, .30, { minimum: .02 }),
  'six-line-wrasse': blade(1.75, .34, { feather: .22 }),
  'longnose-hawkfish': blade(1.42, .30, { minimum: .02 }),
  'heckel-discus': blade(1.18, .32),
  'alenquer-discus': blade(1.18, .32),
  'rio-negro-angelfish': blade(1.18, .32),
  'cardinal-tetra': blade(1.65, .30, { lift: .14 }),
  'rummy-nose-tetra': blade(1.65, .30, { lift: .14 }),
  'adolfos-cory': blade(1.42, .26, { minimum: .02 }),
  'starlight-bristlenose': blade(1.10, .26, { minimum: .02 }),
  'marbled-hatchetfish': blade(1.75, .34, { lift: .14 }),
  'hockeystick-pencilfish': blade(1.65, .30, { lift: .14, hoverAsymmetry: .48 }),
  'flag-cichlid': blade(1.18, .32),
  'cupid-eartheater': blade(1.18, .32),
  'natterers-twig-catfish': blade(1.10, .30, { minimum: .02 }),
  'checkerboard-cichlid': blade(1.65, .32, { hoverAsymmetry: .48 }),
  'rio-negro-dwarf-cichlid': blade(1.65, .32, { hoverAsymmetry: .48 }),
}

// The two shoulders share a clock. Offsetting each side by half of the
// hover lag lets the strokes converge at cruise without a skipped beat.
// Only the common WebGPU rig uses this drive. Species with their own
// spine/fin coupling keep their specialist controllers.
export function bindRowingGait(id: string, rig: FishTurningRig): PectoralStroke | undefined {
  const { pectoralLeft: left, pectoralRight: right } = rig
  if (!left || !right || !Object.hasOwn(profiles, id)) return
  const profile = profiles[id]!
  const { x, y, z } = left.position
  const { port, starboard } = bindPectoralPair(left, right, { x, y, z, clearance: 0, ...profile })
  const rate = tau * profile.hz
  const stationKeeper = id === 'banggai-cardinalfish' || id === 'mandarin-dragonet' || id === 'firefish'
  const hoverLag = (profile.hoverAsymmetry ?? .4) * (stationKeeper ? 4.6 : 3.1)
  let phase = 0, speedMemory: number | undefined
  let cadence = 1, effort = 1, hover = 0, brake = 0, tuck = 0, support = 0
  let portBrake = 0, starboardBrake = 0

  function pose(
    blade: typeof port, lag: number, inside: number, outside: number, pitch: number,
  ) {
    // A straight stop opens both blades. During a pivot only the inner
    // blade holds broadside while the opposite fin continues to row.
    const hold = Math.max(inside, brake * (1 - outside)) * (1 - tuck)
    const stroke = effort * (1 - .85 * hold) * (1 - support)
    const spread = lerp(.095 * hover * (1 - tuck), .59, hold)
    const tilt = lerp(.5 * pitch * (1 - tuck) + .095 * hold, -.17, support)
    blade(phase + lag, stroke, lerp(spread, .49, support), tilt)
  }

  return {
    seek(seconds) {
      phase = seconds * rate
      speedMemory = undefined
      cadence = effort = 1
      hover = brake = tuck = support = portBrake = starboardBrake = 0
      port(phase)
      starboard(phase)
    },
    afterClip(speed, escape, dt = 0, cruiseSpeed = 1, perched = false) {
      if (!(dt > 0) || !Number.isFinite(dt)) return
      // Compare the fish to its own cruise speed. A hovering cardinal and
      // a cruising butterflyfish have markedly different nominal speeds.
      const relative = Number.isFinite(speed) && Number.isFinite(cruiseSpeed) && cruiseSpeed > 0
        ? clamp(speed / cruiseSpeed, 0, 2) : 0
      const cruise = smoothstep(relative, .15, .92)
      const burst = escape ? 1 : smoothstep(relative, 1.14, 1.80)
      // A short speed history catches real deceleration, without a brake
      // pulse on first placement or in response to tiny steering noise.
      const recent = speedMemory ?? relative
      const slowing = smoothstep(recent - relative, .055, .46)
      speedMemory = lerp(recent, relative, 1 - Math.exp(-4.8 * dt))
      const ease = 1 - Math.exp(-7 * dt)
      brake = lerp(brake, slowing, 1 - Math.exp(-(slowing > brake ? 15 : 5) * dt))
      tuck = lerp(tuck, burst, 1 - Math.exp(-(burst > tuck ? 14 : 6) * dt))
      support = lerp(support, perched ? 1 : 0, 1 - Math.exp(-(perched ? 9 : 16) * dt))
      hover = lerp(hover, 1 - cruise, ease)
      cadence = lerp(cadence, lerp(stationKeeper ? .84 : .64, 1, cruise) * (1 - .29 * tuck), ease)
      effort = lerp(effort, lerp(stationKeeper ? .53 : .40, 1, cruise) * (1 - .84 * tuck), ease)
    },
    advance(dt, steering) {
      if (!(dt > 0) || !Number.isFinite(dt)) return
      phase = (phase + dt * rate * cadence) % tau
      const ease = 1 - Math.exp(-13 * dt)
      portBrake = lerp(portBrake, smoothstep(steering.pectoralLeftFlareRad, .018, .38), ease)
      starboardBrake = lerp(starboardBrake, smoothstep(steering.pectoralRightFlareRad, .018, .38), ease)
      const lag = .5 * hoverLag * hover * (1 - Math.max(portBrake, starboardBrake)) * (1 - tuck)
      pose(port, -lag, portBrake, starboardBrake, steering.pectoralLeftPitchRad)
      pose(starboard, lag, starboardBrake, portBrake, steering.pectoralRightPitchRad)
    },
  }
}
