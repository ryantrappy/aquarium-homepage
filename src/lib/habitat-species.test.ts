// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { refreshFishLink } from '../rendering/scene/fish-inhabitants'
import {
  buildHabitatDisplaySpeciesMap,
  resolveHabitatDisplaySpecies,
  resolveHabitatUiCopy,
} from './habitat-species'

describe('habitat-species display resolver and copy (AQ-226)', () => {
  const services = [
    { id: 'svc-1', fishId: 'yellow-tang' },
    { id: 'svc-2', fishId: 'banggai-cardinalfish' },
    { id: 'svc-3', fishId: 'royal-gramma' },
  ] as const

  it('resolves Reef species unchanged when habitatPreset is reef', () => {
    const map = buildHabitatDisplaySpeciesMap(services, 'reef')
    expect(map.get('svc-1')?.id).toBe('yellow-tang')
    expect(map.get('svc-1')?.commonName).toBe('Yellow tang')
    expect(map.get('svc-1')?.thumbnail).toBe('/fish/yellow-tang.webp')
    expect(map.get('svc-2')?.commonName).toBe('Banggai cardinalfish')
  })

  it('maps configured Reef services onto native Rio Negro species and thumbnails without mutating saved fishId', () => {
    const map = buildHabitatDisplaySpeciesMap(services, 'rio-negro')
    expect(map.get('svc-1')?.id).toBe('heckel-discus')
    expect(map.get('svc-1')?.commonName).toBe('Heckel discus')
    expect(map.get('svc-1')?.scientificName).toBe('Symphysodon discus')
    expect(map.get('svc-1')?.thumbnail).toBe('/fish-freshwater/heckel-discus.webp')
    expect(map.get('svc-2')?.id).toBe('rio-negro-angelfish')
    expect(map.get('svc-3')?.id).toBe('flag-cichlid')
    // Saved Reef fishId stays untouched
    expect(services[0].fishId).toBe('yellow-tang')
  })

  it('supports direct Rio Negro species lookup, refreshFishLink presentation metadata, and habitat-specific UI copy', () => {
    const direct = resolveHabitatDisplaySpecies({ id: 'x', fishId: 'cardinal-tetra' }, 'rio-negro')
    expect(direct?.commonName).toBe('Cardinal tetra')

    const anchor = document.createElement('a')
    refreshFishLink(
      {
        service: { id: 'svc-1', name: 'Google', url: 'https://www.google.com/', fishId: 'yellow-tang', isExample: true },
        presentationSpeciesId: 'heckel-discus',
        fallback: false,
      },
      { id: 'svc-1', name: 'Google', url: 'https://www.google.com/', fishId: 'yellow-tang', isExample: true },
      anchor,
    )
    expect(anchor.title).toBe('Google · Heckel discus')

    const displayOnly = document.createElement('a')
    refreshFishLink(
      {
        service: { id: 'svc-2', name: 'Scout', url: '', fishId: 'royal-gramma', isExample: false },
        presentationSpeciesId: 'flag-cichlid',
        fallback: false,
      },
      { id: 'svc-2', name: 'Scout', url: '', fishId: 'royal-gramma', isExample: false },
      displayOnly,
    )
    expect(displayOnly.title).toBe('Scout · Flag cichlid · no link')
    expect(displayOnly.getAttribute('aria-label')).toBe('Inspect Scout (Flag cichlid, no link)')

    const reefCopy = resolveHabitatUiCopy('reef')
    const rnCopy = resolveHabitatUiCopy('rio-negro')
    expect(reefCopy.servicesHeading).toBe('On the reef')
    expect(reefCopy.soundLabel).toBe('Ambient reef sound')
    expect(rnCopy.servicesHeading).toBe('In the Rio Negro')
    expect(rnCopy.soundLabel).toBe('Ambient blackwater sound')
    expect(rnCopy.feedDropPrimary).toContain('blackwater food')
  })
})
