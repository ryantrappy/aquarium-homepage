import { describe, expect, it } from 'vitest'
import { getFishById } from './fish'
import {
  RIO_NEGRO_SPECIES,
  getRioNegroSpeciesById,
  isRioNegroSpeciesId,
  mapServicesToRioNegroSpecies,
  resolveRioNegroAmbientCompanions,
} from './rio-negro-species'

describe('rio-negro-species', () => {
  it('defines all fourteen complete Rio Negro Amazonian species with valid behavior proxies and depth strata', () => {
    expect(RIO_NEGRO_SPECIES).toHaveLength(14)
    for (const species of RIO_NEGRO_SPECIES) {
      expect(isRioNegroSpeciesId(species.id)).toBe(true)
      expect(getRioNegroSpeciesById(species.id)).toBe(species)
      expect(getFishById(species.behaviorProxySpeciesId)).toBeDefined()
      expect(species.renderLengthInches).toBeGreaterThan(1.5)
      expect(species.depthRange[0]).toBeGreaterThan(0)
      expect(species.depthRange[1]).toBeLessThanOrEqual(1)
      expect(species.depthRange[0]).toBeLessThan(species.depthRange[1])
      expect(species.thumbnail.startsWith('/fish-freshwater/')).toBe(true)
    }
    expect(isRioNegroSpeciesId('yellow-tang')).toBe(false)
  })

  it('deterministically maps configured reef services onto native Rio Negro species without mutating input', () => {
    const services = [
      { id: 'svc-1', fishId: 'yellow-tang' },
      { id: 'svc-2', fishId: 'ocellaris-clownfish' },
      { id: 'svc-3', fishId: 'snowflake-moray-eel' },
      { id: 'svc-4', fishId: 'invertebrate-scarlet-skunk-cleaner-shrimp' },
    ]
    const snapshot = JSON.stringify(services)
    const mapped = mapServicesToRioNegroSpecies(services)
    expect(JSON.stringify(services)).toBe(snapshot)
    expect(mapped.size).toBe(4)
    expect(mapped.get('svc-1')).toBe('heckel-discus')
    expect(mapped.get('svc-2')).toBe('rio-negro-angelfish')
    expect(mapped.get('svc-3')).toBe('flag-cichlid')
    expect(mapped.get('svc-4')).toBe('cupid-eartheater')
  })

  it('spawns balanced Cardinal/Rummy-nose tetra shoals, surface/upper-root specialists, and flagship heroes alongside configured services', () => {
    const mapped = mapServicesToRioNegroSpecies([
      { id: 'svc-1', fishId: 'yellow-tang' },
      { id: 'svc-2', fishId: 'blue-tang' },
    ])
    const companions = resolveRioNegroAmbientCompanions(mapped)
    const countBySpecies = new Map<string, number>()
    for (const sp of mapped.values()) countBySpecies.set(sp, (countBySpecies.get(sp) ?? 0) + 1)
    for (const comp of companions) countBySpecies.set(comp.speciesId, (countBySpecies.get(comp.speciesId) ?? 0) + 1)

    expect(countBySpecies.get('marbled-hatchetfish')).toBeGreaterThanOrEqual(4)
    expect(countBySpecies.get('hockeystick-pencilfish')).toBeGreaterThanOrEqual(4)
    expect(countBySpecies.get('flag-cichlid')).toBeGreaterThanOrEqual(1)
    expect(countBySpecies.get('cupid-eartheater')).toBeGreaterThanOrEqual(2)
    expect(countBySpecies.get('cardinal-tetra')).toBeGreaterThanOrEqual(9)
    expect(countBySpecies.get('rummy-nose-tetra')).toBeGreaterThanOrEqual(7)
    expect(countBySpecies.get('adolfos-cory')).toBeGreaterThanOrEqual(4)
    expect(countBySpecies.get('heckel-discus')).toBeGreaterThanOrEqual(3)
    expect(countBySpecies.get('alenquer-discus')).toBeGreaterThanOrEqual(5)
    expect(countBySpecies.get('rio-negro-angelfish')).toBeGreaterThanOrEqual(2)
    expect(countBySpecies.get('starlight-bristlenose')).toBeGreaterThanOrEqual(1)
    expect(countBySpecies.get('natterers-twig-catfish')).toBeGreaterThanOrEqual(1)
    expect(countBySpecies.get('checkerboard-cichlid')).toBeGreaterThanOrEqual(2)
    expect(countBySpecies.get('rio-negro-dwarf-cichlid')).toBeGreaterThanOrEqual(1)
  })
})
