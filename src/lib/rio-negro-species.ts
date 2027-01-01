import type { ServiceConfig } from './services'

export type RioNegroSpeciesId =
  | 'heckel-discus'
  | 'alenquer-discus'
  | 'rio-negro-angelfish'
  | 'cardinal-tetra'
  | 'rummy-nose-tetra'
  | 'adolfos-cory'
  | 'starlight-bristlenose'
  | 'marbled-hatchetfish'
  | 'hockeystick-pencilfish'
  | 'flag-cichlid'
  | 'cupid-eartheater'
  | 'natterers-twig-catfish'
  | 'checkerboard-cichlid'
  | 'rio-negro-dwarf-cichlid'

export type RioNegroSpecies = Readonly<{
  id: RioNegroSpeciesId
  commonName: string
  scientificName: string
  habitat: string
  thumbnail: string
  /** Target display render length in inches under TANK_UNITS_PER_INCH = 0.12 (docs/rio-negro-freshwater-plan.md §3.5). */
  renderLengthInches: number
  /** Reef behavior proxy supplying engine-independent locomotion gait & smooth flex parameters. */
  behaviorProxySpeciesId: string
  /** Preferred normalized vertical stratum (0 = surface waterline, 1 = quartz sand floor). */
  depthRange: readonly [number, number]
  /** Stratum role for spawn composition & companion shoals. */
  stratum: 'surface-canopy' | 'upper-root' | 'midwater-school' | 'mid-lower-hero' | 'benthic-sand' | 'wood-grazer'
}>

export const RIO_NEGRO_SPECIES: readonly RioNegroSpecies[] = Object.freeze([
  Object.freeze({
    id: 'heckel-discus',
    commonName: 'Heckel discus',
    scientificName: 'Symphysodon discus',
    habitat: 'Shaded middle Rio Negro flooded-forest root sanctuaries over pale quartz sand.',
    thumbnail: '/fish-freshwater/heckel-discus.webp',
    renderLengthInches: 6.5,
    behaviorProxySpeciesId: 'copperband-butterflyfish',
    depthRange: [0.24, 0.72] as const,
    stratum: 'mid-lower-hero',
  }),
  Object.freeze({
    id: 'alenquer-discus',
    commonName: 'Wild Alenquer discus',
    scientificName: 'Symphysodon haraldi',
    habitat: 'Sun-dappled Amazonian flooded-forest branch curtains where warm golden-amber shoals glide through blackwater.',
    thumbnail: '/fish-freshwater/alenquer-discus.webp',
    renderLengthInches: 6.4,
    behaviorProxySpeciesId: 'copperband-butterflyfish',
    depthRange: [0.20, 0.68] as const,
    stratum: 'mid-lower-hero',
  }),
  Object.freeze({
    id: 'rio-negro-angelfish',
    commonName: 'Rio Negro wild angelfish',
    scientificName: 'Pterophyllum scalare',
    habitat: 'Vertical submerged igapó tree trunks and root curtains in gentle blackwater currents.',
    thumbnail: '/fish-freshwater/rio-negro-angelfish.webp',
    renderLengthInches: 6.0,
    behaviorProxySpeciesId: 'banggai-cardinalfish',
    depthRange: [0.18, 0.56] as const,
    stratum: 'upper-root',
  }),
  Object.freeze({
    id: 'cardinal-tetra',
    commonName: 'Cardinal tetra',
    scientificName: 'Paracheirodon axelrodi',
    habitat: 'Shaded Rio Negro blackwater margins where electric-cyan shoals glide through golden sunbeams.',
    thumbnail: '/fish-freshwater/cardinal-tetra.webp',
    renderLengthInches: 2.2,
    behaviorProxySpeciesId: 'blue-green-chromis',
    depthRange: [0.26, 0.62] as const,
    stratum: 'midwater-school',
  }),
  Object.freeze({
    id: 'rummy-nose-tetra',
    commonName: 'Rummy-nose tetra',
    scientificName: 'Petitella bleheri',
    habitat: 'Open tea-amber Rio Negro channels traversed in tight synchronous schools.',
    thumbnail: '/fish-freshwater/rummy-nose-tetra.webp',
    renderLengthInches: 2.4,
    behaviorProxySpeciesId: 'lyretail-anthias',
    depthRange: [0.34, 0.66] as const,
    stratum: 'midwater-school',
  }),
  Object.freeze({
    id: 'adolfos-cory',
    commonName: 'Adolfo’s catfish',
    scientificName: 'Hoplisoma adolfoi',
    habitat: 'Leached white quartz silica sand clearings and leaf-litter margins of the upper Rio Negro.',
    thumbnail: '/fish-freshwater/adolfos-cory.webp',
    renderLengthInches: 2.75,
    behaviorProxySpeciesId: 'yellow-watchman-goby',
    depthRange: [0.80, 0.96] as const,
    stratum: 'benthic-sand',
  }),
  Object.freeze({
    id: 'starlight-bristlenose',
    commonName: 'Starlight bristlenose',
    scientificName: 'Ancistrus dolichopterus',
    habitat: 'Submerged dark driftwood arches and shaded root hollows grazing woody biofilm.',
    thumbnail: '/fish-freshwater/starlight-bristlenose.webp',
    renderLengthInches: 5.0,
    behaviorProxySpeciesId: 'tailspot-blenny',
    depthRange: [0.64, 0.94] as const,
    stratum: 'wood-grazer',
  }),
  Object.freeze({
    id: 'marbled-hatchetfish',
    commonName: 'Marbled hatchetfish',
    scientificName: 'Carnegiella strigata',
    habitat: 'Calm Rio Negro waterline beneath overhanging flooded-forest roots and sunlit canopy gaps.',
    thumbnail: '/fish-freshwater/marbled-hatchetfish.webp',
    renderLengthInches: 2.0,
    behaviorProxySpeciesId: 'blue-green-chromis',
    depthRange: [0.04, 0.16] as const,
    stratum: 'surface-canopy',
  }),
  Object.freeze({
    id: 'hockeystick-pencilfish',
    commonName: 'Hockeystick pencilfish',
    scientificName: 'Nannostomus eques',
    habitat: 'Upper hanging igapó root tangles where small groups hover at a ~42° head-up oblique angle.',
    thumbnail: '/fish-freshwater/hockeystick-pencilfish.webp',
    renderLengthInches: 2.25,
    behaviorProxySpeciesId: 'firefish',
    depthRange: [0.08, 0.28] as const,
    stratum: 'upper-root',
  }),
  Object.freeze({
    id: 'flag-cichlid',
    commonName: 'Flag cichlid',
    scientificName: 'Mesonauta insignis',
    habitat: 'Shaded upper-mid Rio Negro branch crowns and hanging root arches in calm blackwater.',
    thumbnail: '/fish-freshwater/flag-cichlid.webp',
    renderLengthInches: 5.5,
    behaviorProxySpeciesId: 'flame-angelfish',
    depthRange: [0.16, 0.48] as const,
    stratum: 'upper-root',
  }),
  Object.freeze({
    id: 'cupid-eartheater',
    commonName: 'Cupid eartheater',
    scientificName: 'Biotodoma wavrini',
    habitat: 'Lower-mid tea-amber clearings above pale quartz sand flats, periodically sifting fine silica grains.',
    thumbnail: '/fish-freshwater/cupid-eartheater.webp',
    renderLengthInches: 4.75,
    behaviorProxySpeciesId: 'flame-angelfish',
    depthRange: [0.64, 0.90] as const,
    stratum: 'benthic-sand',
  }),
  Object.freeze({
    id: 'natterers-twig-catfish',
    commonName: 'Natterer’s twig catfish',
    scientificName: 'Farlowella nattereri',
    habitat: 'Diagonal submerged Rio Negro driftwood limbs and slender twigs, camouflaged along wet bark while grazing aufwuchs.',
    thumbnail: '/fish-freshwater/natterers-twig-catfish.webp',
    renderLengthInches: 6.5,
    behaviorProxySpeciesId: 'tailspot-blenny',
    depthRange: [0.25, 0.85] as const,
    stratum: 'wood-grazer',
  }),
  Object.freeze({
    id: 'checkerboard-cichlid',
    commonName: 'Checkerboard cichlid',
    scientificName: 'Dicrossus filamentosus',
    habitat: 'Shallow Rio Negro blackwater margins over quartz sand and curled broadleaf litter pockets.',
    thumbnail: '/fish-freshwater/checkerboard-cichlid.webp',
    renderLengthInches: 2.75,
    behaviorProxySpeciesId: 'firefish',
    depthRange: [0.72, 0.95] as const,
    stratum: 'benthic-sand',
  }),
  Object.freeze({
    id: 'rio-negro-dwarf-cichlid',
    commonName: 'Barcelos dwarf cichlid',
    scientificName: 'Apistogramma paucisquamis',
    habitat: 'Endemic middle Rio Negro igapó leaf litter and submerged buttress root caves.',
    thumbnail: '/fish-freshwater/rio-negro-dwarf-cichlid.webp',
    renderLengthInches: 2.5,
    behaviorProxySpeciesId: 'royal-gramma',
    depthRange: [0.78, 0.98] as const,
    stratum: 'benthic-sand',
  }),
])

const RIO_NEGRO_SPECIES_BY_ID = new Map<string, RioNegroSpecies>(
  RIO_NEGRO_SPECIES.map(species => [species.id, species]),
)

export function isRioNegroSpeciesId(id: string): id is RioNegroSpeciesId {
  return RIO_NEGRO_SPECIES_BY_ID.has(id)
}

export function getRioNegroSpeciesById(id: string): RioNegroSpecies | undefined {
  return RIO_NEGRO_SPECIES_BY_ID.get(id)
}

/**
 * Deterministic hero-first assignment cycle for mapping a user's existing Reef
 * `ServiceConfig[]` onto native Rio Negro species without mutating saved service data.
 */
const SERVICE_ASSIGNMENT_ORDER: readonly RioNegroSpeciesId[] = Object.freeze([
  'heckel-discus',
  'rio-negro-angelfish',
  'flag-cichlid',
  'cupid-eartheater',
  'natterers-twig-catfish',
  'alenquer-discus',
  'starlight-bristlenose',
  'checkerboard-cichlid',
  'rio-negro-dwarf-cichlid',
  'adolfos-cory',
  'heckel-discus',
  'alenquer-discus',
  'rio-negro-angelfish',
  'hockeystick-pencilfish',
  'cardinal-tetra',
  'rummy-nose-tetra',
  'marbled-hatchetfish',
  'cupid-eartheater',
  'flag-cichlid',
  'adolfos-cory',
  'starlight-bristlenose',
])

export function mapServicesToRioNegroSpecies(
  services: readonly Pick<ServiceConfig, 'id' | 'fishId'>[],
): Map<string, RioNegroSpeciesId> {
  const mapped = new Map<string, RioNegroSpeciesId>()
  services.forEach((service, index) => {
    if (isRioNegroSpeciesId(service.fishId)) {
      mapped.set(service.id, service.fishId)
      return
    }
    const assigned = SERVICE_ASSIGNMENT_ORDER[index % SERVICE_ASSIGNMENT_ORDER.length]!
    mapped.set(service.id, assigned)
  })
  return mapped
}

export type RioNegroAmbientCompanion = Readonly<{
  id: string
  speciesId: RioNegroSpeciesId
  /** Optional anchor region bias (-1 left roots, 0 central clearing, +1 right galhada). */
  sectorBias: -1 | 0 | 1
}>

/**
 * Resolves visual-only ambient Rio Negro shoal companions so the flooded-forest biotope
 * always displays authentic shimmering Cardinal tetra and Rummy-nose tetra schools,
 * a small benthic Adolfo's cory foraging group, and at least one representative of each
 * flagship centerpiece species regardless of how few services the user configured.
 */
export function resolveRioNegroAmbientCompanions(
  mappedServices: ReadonlyMap<string, RioNegroSpeciesId>,
): readonly RioNegroAmbientCompanion[] {
  const counts = new Map<RioNegroSpeciesId, number>()
  for (const sp of mappedServices.values()) {
    counts.set(sp, (counts.get(sp) ?? 0) + 1)
  }

  const companions: RioNegroAmbientCompanion[] = []
  const pushCompanions = (speciesId: RioNegroSpeciesId, targetTotal: number, sectors: readonly (-1 | 0 | 1)[]) => {
    const existing = counts.get(speciesId) ?? 0
    const needed = Math.max(0, targetTotal - existing)
    for (let i = 0; i < needed; i++) {
      companions.push({
        id: `rn-ambient::${speciesId}-${i + 1}`,
        speciesId,
        sectorBias: sectors[i % sectors.length]!,
      })
    }
  }

  // Flagship shoals & complete 14-species Rio Negro biotope stocking targets (Phase 1 + 2A + 2B + AQ-237):
  // - 4 Marbled hatchetfish (surface-canopy waterline shoal)
  // - 4 Hockeystick pencilfish (upper-root ~42-deg head-up oblique hover group)
  // - 1 Flag cichlid (upper-mid hanging-root patrol hero)
  // - 3 Heckel discus + 5 Wild Alenquer discus (signature 8-fish flooded-forest discus shoal)
  // - 2 Rio Negro wild angelfish (upper-mid vertical root patrol)
  // - 9 Cardinal tetras (signature shimmering midwater shoal)
  // - 7 Rummy-nose tetras (tight cohesive open-channel school)
  // - 2 Cupid eartheaters (lower-mid quartz sand-sifting pair)
  // - 2 Checkerboard cichlids (lower-right leaf-litter margin patrols)
  // - 1 Barcelos dwarf cichlid (left buttress root cave & leaf-litter sentinel)
  // - 4 Adolfo's corydoras (lively benthic foraging group on pale quartz sand)
  // - 1 Starlight bristlenose (wood-clinging left root grazer)
  // - 1 Natterer's twig catfish (camouflaged along right diagonal galhada branches)
  pushCompanions('marbled-hatchetfish', 4, [0, 1, -1, 0])
  pushCompanions('hockeystick-pencilfish', 4, [1, 0, 1, -1])
  pushCompanions('flag-cichlid', 1, [-1])
  pushCompanions('heckel-discus', 3, [-1, 0, 1])
  pushCompanions('alenquer-discus', 5, [0, -1, 1, 0, 1])
  pushCompanions('rio-negro-angelfish', 2, [-1, 1])
  pushCompanions('cardinal-tetra', 9, [0, -1, 0, 1, 0])
  pushCompanions('rummy-nose-tetra', 7, [0, 1, 0, -1])
  pushCompanions('cupid-eartheater', 2, [0, 1])
  pushCompanions('checkerboard-cichlid', 2, [1, 0])
  pushCompanions('rio-negro-dwarf-cichlid', 1, [-1])
  pushCompanions('adolfos-cory', 4, [0, -1, 1, 0])
  pushCompanions('starlight-bristlenose', 1, [-1])
  pushCompanions('natterers-twig-catfish', 1, [1])

  return companions
}
