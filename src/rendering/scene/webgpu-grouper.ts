import { MathUtils } from 'three'
import { bindPectoralStroke, type PectoralStroke } from './fish-pectoral'
import { fishRenderLength } from './fish-scale'
import type { FishTurningRig } from './fish-turning'

const length = fishRenderLength('flagtail-grouper')

// See the grouper observations in ASSET_NOTICES.md. These are blends for
// aquarium speeds in body lengths/s, not measured thresholds for C. urodeta.
export function grouperDrive(speed: number, escape: boolean) {
  const lengths = Math.max(0, speed) / length
  const reverse = MathUtils.smoothstep(-speed / length, .005, .08)
  const patrol = MathUtils.smoothstep(lengths, .035, .24)
  const burst = escape ? 1 : MathUtils.smoothstep(lengths, .32, .82)
  return {
    spine: .055 + .74 * patrol + .205 * burst,
    hz: 1.06 + .36 * patrol - .39 * burst - 2.48 * reverse,
    sweep: (.62 + .29 * patrol + .21 * reverse) * (1 - .89 * burst),
  }
}

export function bindGrouperGait(rig: FishTurningRig): PectoralStroke | undefined {
  const { spineJoints, pectoralLeft, pectoralRight } = rig
  if (spineJoints.length !== 6 || !pectoralLeft || !pectoralRight) return
  // The folded fin already projects about 20 degrees from the flank.
  // Hinge at the authored socket and tuck the blade on the return stroke.
  const stroke = bindPectoralStroke('flagtail-grouper', pectoralLeft, pectoralRight, {
    x: pectoralLeft.position.x, y: pectoralLeft.position.y, z: pectoralLeft.position.z,
    clearance: 0, minimum: -.09, amplitude: .36, lift: .34, hz: 1,
    feather: .31, hoverAsymmetry: 1.36, maxSweep: .74,
  })
  if (!stroke) return
  const rest = spineJoints.map(joint => joint.quaternion.clone())
  const drive = grouperDrive(0, false)
  let lastSweep: number | undefined
  let thrust = 1
  // Positive yaw points the snout towards +X. Local +Z turns the aft
  // chain towards -X, so counter-rotate to keep the tail on its old course.
  // Give this slow pivot more trail within the shared joint caps.
  rig.spineTurnScale = -2.65
  return {
    get thrust() { return thrust },
    seek(seconds) {
      lastSweep = undefined
      thrust = 1
      stroke.seek(seconds)
    },
    afterClip(speed, escape, dt = 0) {
      const target = grouperDrive(speed, escape)
      // Fold quickly for a dart. Let the tail finish its stroke as the fish
      // slows, with the paired fins taking over the work of holding position.
      const ease = dt === 0 ? 1 : 1 - Math.exp(-dt * (target.spine > drive.spine ? 9 : 5))
      drive.spine += (target.spine - drive.spine) * ease
      drive.sweep += (target.sweep - drive.sweep) * ease
      drive.hz += (target.hz - drive.hz) * ease
      for (let i = 0; i < spineJoints.length; i++) {
        spineJoints[i].quaternion.slerp(rest[i], 1 - drive.spine)
      }
      // Read the actual caudal sweep before adding steering. Relative joints
      // 1..5 rotate about local Z. A fast reversal pushes water, a trailing
      // fin lets the fish coast. The navigation step supplies the inertia.
      let sweep = 0
      for (let i = 1; i < spineJoints.length; i++) {
        const q = spineJoints[i].quaternion
        sweep += 2 * Math.atan2(q.z, q.w)
      }
      const rate = lastSweep === undefined || dt <= 0 ? 0 : Math.abs(sweep - lastSweep) / dt
      thrust = lastSweep === undefined || escape || dt <= 0
        ? 1 : 1 + drive.spine * MathUtils.clamp((rate - 1) * .47, -.47, .56)
      lastSweep = sweep
      // One travelling wave. Keep fin-edge ripple but suppress the second
      // lateral displacement from the shared flex shader.
      return 0
    },
    advance(dt, steering) {
      stroke.advance(dt * drive.hz, steering, drive.sweep)
    },
  }
}
