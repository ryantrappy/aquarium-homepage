export const REEF_FOOD_OPTIONS = [
  { mode: 'mix', label: 'Reef mix' },
  { mode: 'floating-pellets', label: 'Floating pellets' },
  { mode: 'algae-wafers', label: 'Algae wafers' },
  { mode: 'plankton', label: 'Reef plankton' },
] as const

export type ReefFoodMode = typeof REEF_FOOD_OPTIONS[number]['mode']
