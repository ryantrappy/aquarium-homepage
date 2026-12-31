import type { HabitatPreset } from './habitat-preset'
import {
  getRioNegroSpeciesById,
  mapServicesToRioNegroSpecies,
  type RioNegroSpeciesId,
} from './rio-negro-species'
import { reefSpecies, type ReefInhabitant } from './reef-stocking'

export type HabitatDisplaySpecies = Readonly<{
  id: string
  commonName: string
  scientificName: string
  habitat: string
  thumbnail: string
  habitatPreset: HabitatPreset
}>

export type HabitatUiCopy = Readonly<{
  servicesHeading: string
  emptyServicesMessage: string
  soundLabel: string
  soundUnavailableLabel: string
  soundResumeLabel: string
  soundEnableTitle: string
  soundMuteTitle: string
  soundPausedTitle: string
  feedDropPrimary: string
  feedDropRepeat: string
  demoPopoverKicker: string
}>

const REEF_UI_COPY: HabitatUiCopy = Object.freeze({
  servicesHeading: 'On the reef',
  emptyServicesMessage: 'No services on the reef yet.',
  soundLabel: 'Ambient reef sound',
  soundUnavailableLabel: 'Ambient reef sound unavailable',
  soundResumeLabel: 'Resume ambient reef sound',
  soundEnableTitle: 'Enable ambient reef sound',
  soundMuteTitle: 'Mute ambient reef sound',
  soundPausedTitle: 'Ambient reef sound (faded while paused)',
  feedDropPrimary: 'Dropped a pinch of reef food into the aquarium.',
  feedDropRepeat: 'Sprinkled another pinch of reef food into the aquarium.',
  demoPopoverKicker: 'Demo reef',
})

const RIO_NEGRO_UI_COPY: HabitatUiCopy = Object.freeze({
  servicesHeading: 'In the Rio Negro',
  emptyServicesMessage: 'No services in the Rio Negro yet.',
  soundLabel: 'Ambient blackwater sound',
  soundUnavailableLabel: 'Ambient blackwater sound unavailable',
  soundResumeLabel: 'Resume ambient blackwater sound',
  soundEnableTitle: 'Enable ambient blackwater sound',
  soundMuteTitle: 'Mute ambient blackwater sound',
  soundPausedTitle: 'Ambient blackwater sound (faded while paused)',
  feedDropPrimary: 'Dropped a pinch of blackwater food into the aquarium.',
  feedDropRepeat: 'Sprinkled another pinch of blackwater food into the aquarium.',
  demoPopoverKicker: 'Demo blackwater',
})

export function resolveHabitatUiCopy(habitatPreset: HabitatPreset = 'reef'): HabitatUiCopy {
  return habitatPreset === 'rio-negro' ? RIO_NEGRO_UI_COPY : REEF_UI_COPY
}

/**
 * Resolves the display species for a configured service under the active habitat
 * preset without mutating saved Reef service configs.
 */
export function resolveHabitatDisplaySpecies(
  service: Pick<ReefInhabitant, 'id' | 'fishId' | 'clownVariant' | 'guestSpecies'>,
  habitatPreset: HabitatPreset = 'reef',
  rioNegroServiceMap?: ReadonlyMap<string, RioNegroSpeciesId>,
): HabitatDisplaySpecies | undefined {
  if (habitatPreset === 'rio-negro') {
    const rnId = rioNegroServiceMap?.get(service.id)
    const rnSpecies = rnId ? getRioNegroSpeciesById(rnId) : getRioNegroSpeciesById(service.fishId)
    if (rnSpecies) {
      return {
        id: rnSpecies.id,
        commonName: rnSpecies.commonName,
        scientificName: rnSpecies.scientificName,
        habitat: rnSpecies.habitat,
        thumbnail: rnSpecies.thumbnail,
        habitatPreset: 'rio-negro',
      }
    }
  }
  const reefFish = reefSpecies(service.guestSpecies ?? service.fishId)
  if (!reefFish) return undefined
  return {
    id: reefFish.id,
    commonName: service.clownVariant ? `${service.clownVariant} ocellaris clownfish` : reefFish.commonName,
    scientificName: reefFish.scientificName,
    habitat: reefFish.habitat,
    thumbnail: reefFish.thumbnail,
    habitatPreset: 'reef',
  }
}

/**
 * Builds a deterministic serviceId -> HabitatDisplaySpecies map matching the
 * renderer's active habitat presentation (Reef Tank or Rio Negro Blackwater).
 */
export function buildHabitatDisplaySpeciesMap(
  services: readonly Pick<ReefInhabitant, 'id' | 'fishId' | 'clownVariant' | 'guestSpecies'>[],
  habitatPreset: HabitatPreset = 'reef',
): ReadonlyMap<string, HabitatDisplaySpecies> {
  const rioNegroMap = habitatPreset === 'rio-negro'
    ? mapServicesToRioNegroSpecies(services)
    : undefined
  const resolved = new Map<string, HabitatDisplaySpecies>()
  for (const service of services) {
    const display = resolveHabitatDisplaySpecies(service, habitatPreset, rioNegroMap)
    if (display) resolved.set(service.id, display)
  }
  return resolved
}
