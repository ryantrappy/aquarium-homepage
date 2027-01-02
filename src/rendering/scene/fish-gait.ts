import { MathUtils } from 'three'
import { bindPectoralStroke, type PectoralStroke } from './fish-pectoral'
import { fishRenderLength } from './fish-scale'
import type { FishTurningRig } from './fish-turning'

const length = fishRenderLength('ocellaris-clownfish')

/**
 * Speed-coupled drive for Ocellaris clownfish (`Amphiprion ocellaris`):
 * buoyant alternating pectoral sculling while nestled in the host anemone,
 * blending smoothly into the species' signature bouncy subcarangiform waddle
 * during reef patrol and crisp tail-driven darting on escape.
 */
export function clownfishDrive(speed: number, escape: boolean) {
  const lengths = Math.max(0, speed) / length
  const patrol = MathUtils.smoothstep(lengths, 0.08, 0.95)
  const burst = escape ? 1 : MathUtils.smoothstep(lengths, 1.35, 2.8)
  return {
    spine: 0.24 + 0.54 * patrol + 0.22 * burst,
    hz: 1.05 + 0.55 * patrol - 0.25 * burst,
    sweep: (0.68 + 0.32 * patrol) * (1 - 0.55 * burst),
  }
}

function bindClownfishGait(rig: FishTurningRig): PectoralStroke | undefined {
  const { spineJoints, pectoralLeft, pectoralRight } = rig
  if (spineJoints.length !== 6 || !pectoralLeft || !pectoralRight) return
  const stroke = bindPectoralStroke('ocellaris-clownfish', pectoralLeft, pectoralRight, {
    x: pectoralLeft.position.x,
    y: pectoralLeft.position.y,
    z: pectoralLeft.position.z,
    clearance: 0,
    minimum: 0.01,
    amplitude: 0.28,
    lift: 0.18,
    hz: 1.15,
    feather: 0.24,
    hoverAsymmetry: 0.88,
    minAsymmetry: 0.68,
    maxSweep: 0.72,
  })
  if (!stroke) return
  const rest = spineJoints.map(joint => joint.quaternion.clone())
  const drive = clownfishDrive(0, false)
  let initialized = false
  return {
    seek(seconds) {
      initialized = false
      stroke.seek(seconds)
    },
    afterClip(speed, escape, dt = 0) {
      const target = clownfishDrive(speed, escape)
      if (!initialized || dt === 0) {
        drive.spine = target.spine
        drive.hz = target.hz
        drive.sweep = target.sweep
        initialized = true
      } else {
        const ease = 1 - Math.exp(-dt * (target.spine > drive.spine ? 8 : 5))
        drive.spine += (target.spine - drive.spine) * ease
        drive.hz += (target.hz - drive.hz) * ease
        drive.sweep += (target.sweep - drive.sweep) * ease
      }
      for (let i = 1; i < spineJoints.length; i++) {
        spineJoints[i].quaternion.slerp(rest[i], 1 - drive.spine)
      }
      return 0.14 + 0.34 * drive.spine
    },
    advance(dt, steering) {
      stroke.advance(dt * drive.hz / 1.15, steering, drive.sweep)
    },
  }
}

export const SAILFIN_STROKE = {
  minimum: -.04, amplitude: .32, lift: .18, hz: 1.22,
  feather: .22, hoverAsymmetry: .45, maxSweep: .78,
} as const

// Both renderers use the same authored shoulders on the AQ-168 rigs.
// Separate WebGL compatibility meshes retain their own hinge profiles.
export function bindSharedFishGait(id: string, rig: FishTurningRig): PectoralStroke | undefined {
  if (id === 'ocellaris-clownfish') return bindClownfishGait(rig)
  const { pectoralLeft, pectoralRight } = rig
  if (id === 'desjardins-sailfin-tang' && pectoralLeft && pectoralRight) {
    const { x, y, z } = pectoralLeft.position
    return bindPectoralStroke(id, pectoralLeft, pectoralRight, {
      x, y, z, clearance: 0,
      ...SAILFIN_STROKE,
    })
  }
  return bindPectoralStroke(id, pectoralLeft, pectoralRight)
}
