import type { HabitatPreset } from './habitat-preset'

export const REEF_FOOD_OPTIONS = [
  { mode: 'mix', label: 'Reef mix' },
  { mode: 'floating-pellets', label: 'Floating pellets' },
  { mode: 'algae-wafers', label: 'Algae wafers' },
  { mode: 'plankton', label: 'Reef plankton' },
] as const

export const RIO_NEGRO_FOOD_OPTIONS = [
  { mode: 'mix', label: 'Blackwater mix' },
  { mode: 'floating-pellets', label: 'Surface flakes' },
  { mode: 'algae-wafers', label: 'Botanical wafers' },
  { mode: 'plankton', label: 'Micro-daphnia' },
] as const

export type ReefFoodMode = typeof REEF_FOOD_OPTIONS[number]['mode']

export function getFoodOptionsForHabitat(habitatPreset?: HabitatPreset) {
  return habitatPreset === 'rio-negro' ? RIO_NEGRO_FOOD_OPTIONS : REEF_FOOD_OPTIONS
}
