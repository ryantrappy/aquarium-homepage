import type { ReefFoodMode } from '../../lib/reef-foods'
import type { Vec3 } from '../../simulation/habitat-navigation'

export type SelectedFoodKind = 'floating-pellet' | 'wafer' | 'plankton'

export const SELECTED_FOODS = {
  'floating-pellets': {
    kind: 'floating-pellet', count: 12, radius: 0.036, drag: 5.2, lifetime: 23,
    palette: [0xe2a768, 0xd7985c, 0xf3bb75, 0xbf8350],
  },
  'algae-wafers': {
    kind: 'wafer', count: 12, radius: 0.055, drag: 7.0, lifetime: 18,
    palette: [0x78964f, 0x6f8e43, 0xa6b661, 0x819a51],
  },
  plankton: {
    kind: 'plankton', count: 44, radius: 0.012, drag: 2.7, lifetime: 16,
    palette: [0xf2d9a7, 0xffebcb, 0xd4d7b3, 0xc6e1d3, 0xdfa687],
  },
} as const satisfies Record<Exclude<ReefFoodMode, 'mix'>, {
  kind: SelectedFoodKind; count: number; radius: number; drag: number; lifetime: number; palette: readonly number[]
}>

export function isSelectedFood(kind: string): kind is SelectedFoodKind {
  return kind === 'floating-pellet' || kind === 'wafer' || kind === 'plankton'
}

export function selectedFoodVelocity(
  kind: SelectedFoodKind, age: number, height: number, surfaceY: number, phase: number, current: Vec3,
): Vec3 {
  switch (kind) {
    case 'floating-pellet': {
      const buoyancy = Math.min(0.09, Math.max(-0.09, (surfaceY - 0.054 - height) * 2.5))
      const waterlogged = Math.min(1, Math.max(0, (age - 3.1) / 1.6))
      return {
        x: current.x * 0.85,
        y: buoyancy * (1 - waterlogged) - waterlogged * 0.22 + 0.015 * Math.sin(phase),
        z: current.z * 0.85,
      }
    }
    case 'wafer':
      return { x: current.x * 0.35 + Math.cos(phase) * 0.047, y: -1.05 + 0.13 * Math.sin(phase), z: current.z * 0.35 }
    case 'plankton':
      return {
        x: current.x * 1.3 - 0.115 + 0.115 * Math.sin(phase),
        y: -0.031 + 0.08 * Math.cos(phase * 0.72),
        z: current.z + 0.095 * Math.sin(phase * 0.79) + 0.022,
      }
  }
}

const waferGrazers = new Set([
  'yellow-tang', 'blue-tang', 'desjardins-sailfin-tang', 'tailspot-blenny', 'scarlet-reef-hermit-crab', 'banded-trochus-snail', 'blue-tuxedo-urchin',
  'adolfos-cory', 'starlight-bristlenose', 'natterers-twig-catfish', 'checkerboard-cichlid', 'rio-negro-dwarf-cichlid', 'cupid-eartheater',
])
const planktivores = new Set([
  'blue-green-chromis', 'lyretail-anthias', 'banggai-cardinalfish', 'firefish', 'mccoskers-flasher-wrasse', 'spotted-garden-eel',
  'cardinal-tetra', 'rummy-nose-tetra', 'marbled-hatchetfish', 'hockeystick-pencilfish',
])

export function reefFoodPreference(speciesId: string, kind: SelectedFoodKind): number {
  if (speciesId === 'snowflake-moray-eel') return 0
  if (speciesId === 'spotted-garden-eel') return kind === 'plankton' ? 1 : 0
  if (kind === 'wafer') return waferGrazers.has(speciesId) ? 1 : (speciesId === 'scarlet-skunk-cleaner-shrimp' || speciesId === 'candy-stripe-pistol-shrimp' || speciesId === 'blood-red-fire-shrimp') ? 0.5 : 0
  if (kind === 'plankton') return planktivores.has(speciesId) ? 1 : speciesId === 'mandarin-dragonet' ? 0.55 : 0
  if (speciesId === 'banded-trochus-snail' || speciesId === 'scarlet-reef-hermit-crab' || speciesId === 'blue-tuxedo-urchin') return 0.45
  return planktivores.has(speciesId) ? 0.52 : 0.86
}
