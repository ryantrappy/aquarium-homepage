import { Vector4 } from 'three'
import type { ReefFlowSnapshot } from './wall-pump-flow'

// Two complete standard pinches can overlap before the oldest entries are
// recycled. Each packed uniform holds world X/Z, simulation age and strength.
export const MAX_WATER_IMPULSES = 24
export const WATER_IMPULSE_DURATION_SECONDS = 1.65
export const MAX_FLOOR_CAUSTIC_RATE = 1.55

type SurfacePoint = Readonly<{ x: number; z: number }>

export type WaterDisturbanceUniforms = Readonly<{
  time: { value: number }
  shimmerTime: { value: number }
  chop: { value: Vector4 }
  entries: Vector4[]
  entryCount: { value: number }
}>

export function createWaterDisturbances() {
  const uniforms: WaterDisturbanceUniforms = {
    time: { value: 0 },
    shimmerTime: { value: 0 },
    chop: { value: new Vector4(0, 0, 0, 0) },
    entries: Array.from({ length: MAX_WATER_IMPULSES }, () => new Vector4()),
    entryCount: { value: 0 },
  }

  return {
    uniforms,

    addPelletEntry({ x, z }: SurfacePoint, strength: number) {
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(strength) || strength <= 0) return
      let index = uniforms.entryCount.value
      if (index === MAX_WATER_IMPULSES) {
        index--
        for (let i = 0; i < index; i++) uniforms.entries[i]!.copy(uniforms.entries[i + 1]!)
      }
      uniforms.entries[index]!.set(x, z, 0, Math.min(1, strength))
      uniforms.entryCount.value = index + 1
    },

    // The scene supplies the bounded simulation delta. A zero delta freezes the
    // last shape and phase across a Pause, hidden tab or redraw.
    advance(
      dt: number,
      flow: Pick<ReefFlowSnapshot, 'throughput01'>,
      outlet?: SurfacePoint,
    ) {
      if (!Number.isFinite(dt) || dt <= 0) return
      const previousDrive = uniforms.chop.value.z
      const drive = Math.min(1, Math.max(0, flow.throughput01))
      if (outlet) {
        uniforms.chop.value.x = outlet.x
        uniforms.chop.value.y = outlet.z
      }
      uniforms.chop.value.z = drive
      uniforms.time.value += dt
      // Integrate the rate over the step. A traffic change only affects
      // the local slope of the clock, so the caustic pattern never jumps.
      const meanDrive = (previousDrive + drive) * 0.5
      uniforms.shimmerTime.value += dt * (1 + meanDrive * (MAX_FLOOR_CAUSTIC_RATE - 1))

      let live = 0
      for (let i = 0; i < uniforms.entryCount.value; i++) {
        const entry = uniforms.entries[i]!
        entry.z += dt
        if (entry.z < WATER_IMPULSE_DURATION_SECONDS) {
          uniforms.entries[live++]!.copy(entry)
        }
      }
      uniforms.entryCount.value = live
    },

    reduceMotion() {
      uniforms.entryCount.value = 0
      uniforms.chop.value.z = 0
    },

    setStillTime(time: number) {
      uniforms.time.value = time
      uniforms.shimmerTime.value = time
    },
  }
}
