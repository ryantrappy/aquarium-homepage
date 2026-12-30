import { describe, expect, it } from 'vitest'
import { REEF_FISH } from '../../lib/fish'
import { RIO_NEGRO_SPECIES } from '../../lib/rio-negro-species'
import { resolveFishBehaviorActivity } from './fish-inspection'

describe('live fish behavior activity classification (AQ-178 AC #2)', () => {
  it('resolves ecologically grounded labels across swimming, grazing, hosting, schooling, foraging, sheltering, perching, and patrolling', () => {
    expect(resolveFishBehaviorActivity({ speciesId: 'blue-tang', behaviorState: 'swim' })).toBe('Cruising')
    expect(resolveFishBehaviorActivity({ speciesId: 'yellow-tang', behaviorState: 'forage', targetAnchor: 'grazingSurface' })).toBe('Grazing')
    expect(resolveFishBehaviorActivity({ speciesId: 'ocellaris-clownfish', behaviorState: 'idle', targetAnchor: 'hostAnemone' })).toBe('Hosting')
    expect(resolveFishBehaviorActivity({ speciesId: 'ocellaris-clownfish', behaviorState: 'swim' })).toBe('Hosting')
    expect(resolveFishBehaviorActivity({ speciesId: 'blue-green-chromis', behaviorState: 'swim' })).toBe('Schooling')
    expect(resolveFishBehaviorActivity({ speciesId: 'lyretail-anthias', behaviorState: 'idle' })).toBe('Schooling')
    expect(resolveFishBehaviorActivity({ speciesId: 'mandarin-dragonet', behaviorState: 'forage', targetAnchor: 'foragingPatch' })).toBe('Foraging')
    expect(resolveFishBehaviorActivity({ speciesId: 'copperband-butterflyfish', behaviorState: 'forage' })).toBe('Foraging')
    expect(resolveFishBehaviorActivity({ speciesId: 'snowflake-moray-eel', behaviorState: 'idle' })).toBe('Sheltering')
    expect(resolveFishBehaviorActivity({ speciesId: 'royal-gramma', behaviorState: 'idle' })).toBe('Sheltering')
    expect(resolveFishBehaviorActivity({ speciesId: 'firefish', behaviorState: 'retreat' })).toBe('Sheltering')
    expect(resolveFishBehaviorActivity({ speciesId: 'blue-tang', behaviorState: 'idle' })).toBe('Resting')
    expect(resolveFishBehaviorActivity({ speciesId: 'flagtail-grouper', behaviorState: 'swim' })).toBe('Patrolling')
    expect(resolveFishBehaviorActivity({ speciesId: 'tailspot-blenny', behaviorState: 'idle' })).toBe('Perching')
    expect(resolveFishBehaviorActivity({ speciesId: 'yellow-watchman-goby', behaviorState: 'idle' })).toBe('Perching')
    expect(resolveFishBehaviorActivity({ speciesId: 'spotted-garden-eel', behaviorState: 'forage' })).toBe('Foraging')
    expect(resolveFishBehaviorActivity({ speciesId: 'spotted-garden-eel', behaviorState: 'retreat' })).toBe('Sheltering')
    expect(resolveFishBehaviorActivity({ speciesId: 'mccoskers-flasher-wrasse', behaviorState: 'display' })).toBe('Displaying')
    expect(resolveFishBehaviorActivity({ speciesId: 'yellow-tang', behaviorState: 'burst' })).toBe('Darting')
  })

  it('prioritizes live hunting, feeding, retreat, and startled overrides over baseline swim states', () => {
    expect(resolveFishBehaviorActivity({ speciesId: 'yellow-tang', behaviorState: 'swim', feeding: true })).toBe('Feeding')
    expect(resolveFishBehaviorActivity({ speciesId: 'flagtail-grouper', behaviorState: 'swim', hunting: true, feeding: true })).toBe('Hunting')
    expect(resolveFishBehaviorActivity({ speciesId: 'flagtail-grouper', behaviorState: 'idle', striking: true })).toBe('Hunting')
    expect(resolveFishBehaviorActivity({ speciesId: 'blue-tang', behaviorState: 'swim', startled: true })).toBe('Darting')
    expect(resolveFishBehaviorActivity({ speciesId: 'ocellaris-clownfish', behaviorState: 'retreat', startled: true })).toBe('Sheltering')
  })

  it('returns a valid activity label for every species in REEF_FISH', () => {
    for (const species of REEF_FISH) {
      expect(resolveFishBehaviorActivity({ speciesId: species.id, behaviorState: 'idle' })).toBeTruthy()
      expect(resolveFishBehaviorActivity({ speciesId: species.id, behaviorState: 'swim' })).toBeTruthy()
    }
  })

  it('classifies ecologically authentic live activities across all 13 Rio Negro species (AQ-226)', () => {
    expect(resolveFishBehaviorActivity({ speciesId: 'cardinal-tetra', behaviorState: 'swim' })).toBe('Schooling')
    expect(resolveFishBehaviorActivity({ speciesId: 'rummy-nose-tetra', behaviorState: 'idle' })).toBe('Schooling')
    expect(resolveFishBehaviorActivity({ speciesId: 'marbled-hatchetfish', behaviorState: 'swim' })).toBe('Schooling')
    expect(resolveFishBehaviorActivity({ speciesId: 'hockeystick-pencilfish', behaviorState: 'swim' })).toBe('Schooling')
    expect(resolveFishBehaviorActivity({ speciesId: 'starlight-bristlenose', behaviorState: 'swim' })).toBe('Grazing')
    expect(resolveFishBehaviorActivity({ speciesId: 'natterers-twig-catfish', behaviorState: 'idle' })).toBe('Perching')
    expect(resolveFishBehaviorActivity({ speciesId: 'natterers-twig-catfish', behaviorState: 'swim' })).toBe('Grazing')
    expect(resolveFishBehaviorActivity({ speciesId: 'adolfos-cory', behaviorState: 'swim' })).toBe('Foraging')
    expect(resolveFishBehaviorActivity({ speciesId: 'cupid-eartheater', behaviorState: 'swim', siftingSand: true })).toBe('Foraging')
    expect(resolveFishBehaviorActivity({ speciesId: 'cupid-eartheater', behaviorState: 'swim' })).toBe('Cruising')
    expect(resolveFishBehaviorActivity({ speciesId: 'rio-negro-dwarf-cichlid', behaviorState: 'idle' })).toBe('Sheltering')
    expect(resolveFishBehaviorActivity({ speciesId: 'checkerboard-cichlid', behaviorState: 'swim' })).toBe('Patrolling')
    expect(resolveFishBehaviorActivity({ speciesId: 'flag-cichlid', behaviorState: 'swim' })).toBe('Patrolling')
    expect(resolveFishBehaviorActivity({ speciesId: 'rio-negro-angelfish', behaviorState: 'swim' })).toBe('Patrolling')
    expect(resolveFishBehaviorActivity({ speciesId: 'heckel-discus', behaviorState: 'swim' })).toBe('Cruising')
    expect(resolveFishBehaviorActivity({ speciesId: 'heckel-discus', behaviorState: 'swim', feeding: true })).toBe('Feeding')

    for (const species of RIO_NEGRO_SPECIES) {
      expect(resolveFishBehaviorActivity({ speciesId: species.id, behaviorState: 'idle' })).toBeTruthy()
      expect(resolveFishBehaviorActivity({ speciesId: species.id, behaviorState: 'swim' })).toBeTruthy()
    }
  })
})
