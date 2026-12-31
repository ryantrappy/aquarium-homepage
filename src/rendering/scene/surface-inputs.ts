import type { ClownVariant, GuestSpecies } from '../../lib/reef-stocking'
import type { Data3DTexture, Material, Vector4 } from 'three'
import type { CoralFlowUniforms } from './coral-material'
import type { FishFlexUniforms } from './fish-flex-material'
import type { ReefFreshGradingOptions, ReefFreshLayoutTransform } from './reef-fresh'
import type { CausticUniforms } from './caustics'
import type { WaterDisturbanceUniforms } from './water-disturbances'

type Scalar = { value: number }
export type SurfaceInputs = {
  layer?: 'rear' | 'water' | 'haze' | 'shafts' | 'glass' | 'sandEdge' | 'sandFragment'
  fish?: FishFlexUniforms
  clownVariant?: ClownVariant
  guestSpecies?: GuestSpecies
  grade?: ReefFreshGradingOptions
  hammer?: boolean
  tissue?: 'torch' | 'bubble' | 'plate' | 'cushion' | 'zoanthid' | 'acan'
  coralMask?: CoralFlowUniforms
  sway?: Record<'uReefFreshTime' | 'uReefFreshAmp' | 'uReefFreshSpeed' | 'uReefFreshFreq' |
    'uReefFreshVertRatio' | 'uReefFreshFlexPow' | 'uReefFreshMode', Scalar>
  caustics?: CausticUniforms & Record<'uCausticScaleA' | 'uCausticScaleB' | 'uCausticMaxAdd' |
    'uCausticThreshold' | 'uCausticDarkening', Scalar>
  waterDisturbances?: WaterDisturbanceUniforms
  visibility?: { grid: Data3DTexture, layout: ReefFreshLayoutTransform }
  sand?: { uContactFootprints: { value: Vector4[] }, uContactCount: Scalar }
}

// Keep the same simulation-owned values for both shading languages. Avoid
// userData, which Three serializes and clones along with model templates.
const inputs = new WeakMap<Material, SurfaceInputs>()
export function setSurfaceInputs(material: Material, values: SurfaceInputs) {
  inputs.set(material, { ...inputs.get(material), ...values })
}
export function getSurfaceInputs(material: Material) {
  return inputs.get(material)
}
