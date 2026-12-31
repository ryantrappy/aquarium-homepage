// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_FISH_SERVICES, DEMO_INVERT_SERVICES } from './demo-services'
import { buildHabitatDisplaySpeciesMap } from './habitat-species'
import { CLOWN_VARIANTS, includeExtraShortcuts, readReefStocking, resolveSwimRigs, stockReef, writeReefStocking } from './reef-stocking'
import { EXAMPLE_SERVICES, exportServices } from './services'

describe('reef fish mode', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('projects every demo slot, even cave and burrow residents, without editing the originals', () => {
    const original = [...DEMO_FISH_SERVICES, ...DEMO_INVERT_SERVICES]
    const saved = exportServices(original)
    const tank = stockReef(original, 'clown')
    expect(tank.map(s => s.fishId)).toEqual(Array(original.length).fill('ocellaris-clownfish'))
    expect(tank.map(s => s.clownVariant).slice(0, 6)).toEqual(CLOWN_VARIANTS)
    expect(tank.at(6)?.clownVariant).toBe('Classic')
    expect(tank.map(s => s.url)).toEqual(original.map(s => s.url))
    expect(tank.map(s => s.id)).toEqual(original.map(s => s.id))
    expect(stockReef(original, 'normal')).toBe(original)
    expect(exportServices(original)).toBe(saved)
  })

  it('keeps unlinked residents inspectable and reports the variant in the field guide', () => {
    const off = { ...EXAMPLE_SERVICES[0], name: 'Pebble', url: '' }
    const tank = stockReef([EXAMPLE_SERVICES[1], off], 'clown')
    expect(tank[1]).toMatchObject({ id: off.id, name: off.name, url: '' })
    expect(buildHabitatDisplaySpeciesMap(tank).get(off.id)?.commonName).toBe('Black ocellaris clownfish')
    expect(stockReef([off], 'normal')[0]).toEqual(off)
  })

  it('persists a device preference with a safe default and tolerates blocked storage', () => {
    writeReefStocking('clown')
    expect(readReefStocking()).toBe('clown')
    writeReefStocking('normal')
    expect(readReefStocking()).toBe('normal')
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('blocked') })
    expect(readReefStocking()).toBe('normal')
    expect(() => writeReefStocking('clown')).not.toThrow()
  })
})

describe('Nemo mode', () => {
  const fishIds = [
    'ocellaris-clownfish', 'yellow-tang', 'royal-gramma', 'moorish-idol',
    'four-stripe-damselfish', 'longspine-porcupinefish',
  ]

  it.each([0, 1, 3, 5, 6, 27])('shows exactly the six fish with %i original residents', count => {
    const original = [...DEMO_FISH_SERVICES, ...DEMO_INVERT_SERVICES].slice(0, count)
    const saved = exportServices(original)
    const tank = stockReef(original, 'nemo')
    expect(tank.map(service => service.fishId)).toEqual(fishIds)
    expect(new Set(tank.map(s => s.id)).size).toBe(6)
    expect(tank.filter(s => !s.url)).toHaveLength(Math.max(6 - count, 0))
    const mapped = resolveSwimRigs(tank)
    const guide = buildHabitatDisplaySpeciesMap(mapped)
    expect(mapped.map(s => guide.get(s.id)?.id)).toEqual(fishIds)
    expect(mapped.map(s => s.fishId)).not.toContain('blue-green-chromis')
    expect(mapped.map(s => s.fishId)).not.toContain('lyretail-anthias')
    const dock = includeExtraShortcuts(tank, original)
    expect(dock.filter(s => s.url).map(s => s.url).sort()).toEqual(original.map(s => s.url).sort())
    expect(exportServices(stockReef(original, 'normal'))).toEqual(saved)
  })

  it('reserves matching species and avoids collisions with imported service IDs', () => {
    const source = [
      { ...EXAMPLE_SERVICES[0], id: 'reef-guest-moorish-idol' },
      { ...EXAMPLE_SERVICES[0], id: 'another-tang', url: '' },
    ]
    const tank = stockReef(source, 'nemo')
    expect(tank[1]).toEqual(source[0])
    expect(tank[0]).toMatchObject({ id: 'another-tang', url: '' })
    expect(new Set(tank.map(s => s.id)).size).toBe(6)
    expect(tank[3].url).toBe('')
    writeReefStocking('nemo')
    expect(readReefStocking()).toBe('nemo')
    localStorage.clear()
  })
})
