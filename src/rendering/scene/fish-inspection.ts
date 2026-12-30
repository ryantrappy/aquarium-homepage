// Live fish inspection & human-readable biological activity classification (AQ-178).
// Pure module (no THREE dependency) so every species and state mapping can be
// unit-tested deterministically.

import {
  getSpeciesBehaviorProfile,
  type BehaviorState,
  type HabitatAnchor,
} from '../../lib/fish-behavior'

export type FishBehaviorActivity =
  | 'Cruising'
  | 'Grazing'
  | 'Hosting'
  | 'Schooling'
  | 'Foraging'
  | 'Sheltering'
  | 'Feeding'
  | 'Resting'
  | 'Patrolling'
  | 'Perching'
  | 'Displaying'
  | 'Darting'
  | 'Hunting'

export type FishInspectionInfo = Readonly<{
  serviceId: string
  speciesId: string
  activity: FishBehaviorActivity
  behaviorState: BehaviorState
  following: boolean
  presentInTank: boolean
  eaten: boolean
}>

export type CameraFollowChangeReason =
  | 'follow'
  | 'stop'
  | 'pan'
  | 'zoom-out'
  | 'zoom-in'
  | 'reset'
  | 'focal-area'
  | 'fish-removed'
  | 'fish-eaten'

export type CameraFollowChangeEvent = Readonly<{
  followingServiceId: string | undefined
  focusedServiceId: string | undefined
  zoomed: boolean
  reason: CameraFollowChangeReason
}>

export type ResolveFishActivityInput = Readonly<{
  speciesId: string
  behaviorState: BehaviorState
  targetAnchor?: HabitatAnchor
  navigationAnchor?: HabitatAnchor
  feeding?: boolean
  hunting?: boolean
  striking?: boolean
  startled?: boolean
  /** True when a Rio Negro sand-sifting species (e.g. Cupid eartheater) is dipping/winnowing quartz sand. */
  siftingSand?: boolean
}>

const GRAZING_SPECIES = new Set([
  'yellow-tang',
  'desjardins-sailfin-tang',
  'flame-angelfish',
  'banded-trochus-snail',
  'emerald-mithrax-crab',
  'blue-tuxedo-urchin',
  'starlight-bristlenose',
  'natterers-twig-catfish',
])

const PERCHING_IDLE_SPECIES = new Set([
  'yellow-watchman-goby',
  'tailspot-blenny',
  'longnose-hawkfish',
  'emerald-mithrax-crab',
  'scarlet-skunk-cleaner-shrimp',
  'candy-stripe-pistol-shrimp',
  'blood-red-fire-shrimp',
  'starlight-bristlenose',
  'natterers-twig-catfish',
])

const SHELTERING_IDLE_SPECIES = new Set([
  'snowflake-moray-eel',
  'royal-gramma',
  'rio-negro-dwarf-cichlid',
])

const SCHOOLING_SPECIES = new Set([
  'cardinal-tetra',
  'rummy-nose-tetra',
  'marbled-hatchetfish',
  'hockeystick-pencilfish',
])

const BENTHIC_FORAGING_SPECIES = new Set([
  'adolfos-cory',
])

const PATROLLING_SPECIES = new Set([
  'rio-negro-angelfish',
  'flag-cichlid',
  'checkerboard-cichlid',
  'rio-negro-dwarf-cichlid',
])

const PATROLLING_GAITS = new Set([
  'reef-slope-patrol',
  'crevice-inspection',
  'compact-reef-orbit',
  'sinuous-cover-search',
])

/**
 * Maps a live fish's species profile, behavior state machine, anchor, and
 * active feeding/predation overrides into a concise human-readable reef
 * field-guide activity label (AQ-178 AC #2).
 */
export function resolveFishBehaviorActivity(input: ResolveFishActivityInput): FishBehaviorActivity {
  if (input.striking || input.hunting) return 'Hunting'
  if (input.feeding) return 'Feeding'
  if (input.behaviorState === 'retreat') return 'Sheltering'
  if (input.startled || input.behaviorState === 'burst') return 'Darting'
  if (input.behaviorState === 'display') return 'Displaying'
  if (input.siftingSand) return 'Foraging'

  const profile = getSpeciesBehaviorProfile(input.speciesId)
  const anchor = input.navigationAnchor ?? input.targetAnchor

  if (input.behaviorState === 'forage') {
    if (anchor === 'grazingSurface' || GRAZING_SPECIES.has(input.speciesId)) {
      return 'Grazing'
    }
    return 'Foraging'
  }

  if (input.behaviorState === 'idle') {
    if (profile?.habitatMode === 'host-associated' || anchor === 'hostAnemone') return 'Hosting'
    if (profile?.habitatMode === 'crevice-resident' || SHELTERING_IDLE_SPECIES.has(input.speciesId)) return 'Sheltering'
    if (profile?.habitatMode === 'schooling-over-reef' || SCHOOLING_SPECIES.has(input.speciesId)) return 'Schooling'
    if (anchor === 'rockPerch' || PERCHING_IDLE_SPECIES.has(input.speciesId)) return 'Perching'
    if (profile?.habitatMode === 'burrow-associated') return 'Perching'
    return 'Resting'
  }

  // `swim` state: distinguish ecological movement style per species profile.
  if (profile?.habitatMode === 'host-associated' || anchor === 'hostAnemone') return 'Hosting'
  if (profile?.habitatMode === 'crevice-resident') return 'Sheltering'
  if (profile?.habitatMode === 'schooling-over-reef' || SCHOOLING_SPECIES.has(input.speciesId)) return 'Schooling'
  if (BENTHIC_FORAGING_SPECIES.has(input.speciesId)) return 'Foraging'
  if (GRAZING_SPECIES.has(input.speciesId) && !profile) return 'Grazing'
  if (PATROLLING_SPECIES.has(input.speciesId)) return 'Patrolling'
  if (profile?.habitatMode === 'substrate-foraging') {
    return GRAZING_SPECIES.has(input.speciesId) ? 'Grazing' : 'Foraging'
  }
  if (profile && PATROLLING_GAITS.has(profile.locomotion.gait)) return 'Patrolling'
  if (profile?.habitatMode === 'sheltered-reef' || profile?.habitatMode === 'burrow-associated' || profile?.habitatMode === 'near-cover-search') {
    return 'Patrolling'
  }
  return 'Cruising'
}
