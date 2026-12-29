// True relative fish sizing (AQ-60).
//
// Every rendered fish derives its visible nose-to-tail length from one global
// tank-units-per-inch constant and its render target in docs/fish-scale-reference.md.
// For the partial moray model that target is the forebody only; its biological
// total-length reference is recorded separately below.

/** World units (three.js scene units) per real-world inch of fish length. */
export const TANK_UNITS_PER_INCH = .12

// Keep the original maneuvering room and authored cave measurements when
// resizing the visible animals. A presentation change must not tighten routes.
export const HABITAT_UNITS_PER_INCH = .16

/** Render length in inches, mirrored from the "Render length" column of docs/fish-scale-reference.md. */
export const FISH_RENDER_LENGTH_INCHES: Readonly<Record<string, number>> = Object.freeze({
  'ocellaris-clownfish': 3,
  'yellow-tang': 6.5,
  'blue-tang': 9,
  'royal-gramma': 2.75,
  'banggai-cardinalfish': 2.75,
  'blue-green-chromis': 3,
  firefish: 2.75,
  'yellow-watchman-goby': 3,
  'mandarin-dragonet': 2.5,
  'tailspot-blenny': 2.25,
  'six-line-wrasse': 3,
  'mccoskers-flasher-wrasse': 2.75,
  'lyretail-anthias': 2.5,
  'flame-angelfish': 3.75,
  'copperband-butterflyfish': 6.5,
  'desjardins-sailfin-tang': 12,
  'snowflake-moray-eel': 9,
  'flagtail-grouper': 9.5,
  'spotted-garden-eel': 9,
  'longnose-hawkfish': 3.5,
  'banded-trochus-snail': 1.75,
  'scarlet-reef-hermit-crab': 2,
  'emerald-mithrax-crab': 2,
  'scarlet-skunk-cleaner-shrimp': 3.25,
  'candy-stripe-pistol-shrimp': 2.5,
  'blood-red-fire-shrimp': 2.75,
  'blue-tuxedo-urchin': 2.25,
})

/** Project-selected total biological reference, separate from the partial rendered forebody. */
export const FISH_BIOLOGICAL_REFERENCE_LENGTH_INCHES: Readonly<Record<string, number>> = Object.freeze({
  'snowflake-moray-eel': 24,
})

/** Measured bind-space bounds for the supplied partial moray forebody GLB. */
export const SNOWFLAKE_MORAY_FOREBODY_BOUNDS = Object.freeze({
  min: Object.freeze({ x: -0.07237204909324646, y: -0.08050145953893661, z: 6.726076549057325e-7 }),
  max: Object.freeze({ x: 0.07339812070131302, y: 0.1266402304172516, z: 2.0055999755859375 }),
})

/** Rest-space joint position from the supplied probe → body_mid → neck → head chain. */
export const SNOWFLAKE_MORAY_HEAD_BONE_BIND_POSITION = Object.freeze({ x: 0, y: 0, z: 1.56 })

/**
 * Nose-to-tail extent of each runtime GLB along its swim axis (bind-space +Z of
 * the skinned meshes), in model units. Measured from the GLB accessor bounds;
 * fish-scale.test.ts re-reads the files and fails if these change.
 */
export const MODEL_SWIM_AXIS_LENGTH: Readonly<Record<string, number>> = Object.freeze({
  'ocellaris-clownfish': 2, // src/rendering/assets/fish/ocellaris-clownfish.glb, z -1 … 1
  'yellow-tang': 1.9866028428, // src/rendering/assets/fish/yellow-tang.glb, z -0.9866028428 … 1
  'blue-tang': 2, // src/rendering/assets/fish/blue-tang.glb, z -1 … 1
  'royal-gramma': 1.9558823705, // src/rendering/assets/fish/royal-gramma.glb, z -0.9577205777 … 0.9981617928
  'banggai-cardinalfish': 1.9858442545, // src/rendering/assets/fish/banggai-cardinalfish.glb, z -0.9878665209 … 0.9979777336
  'mandarin-dragonet': 1.9943395853, // src/rendering/assets/fish/mandarin-dragonet.glb, z -0.9943395853 … 1
  'blue-green-chromis': 1.9761029482, // src/rendering/assets/fish/blue-green-chromis.glb, z -0.9761029482 … 1
  firefish: 1.9942418337, // src/rendering/assets/fish/firefish.glb, z -0.9942418337 … 1
  'yellow-watchman-goby': 1.9945701361, // src/rendering/assets/fish/yellow-watchman-goby.glb, z -0.9945701361 … 1
  'tailspot-blenny': 1.9907664061, // src/rendering/assets/fish/tailspot-blenny.glb, z -0.9907664061 … 1
  'six-line-wrasse': 1.9927338958, // src/rendering/assets/fish/six-line-wrasse.glb, z -0.9927338958 … 1
  'mccoskers-flasher-wrasse': 1.9926672578, // src/rendering/assets/fish/mccoskers-flasher-wrasse.glb, z -0.9926672578 … 1
  'lyretail-anthias': 1.9888163805, // src/rendering/assets/fish/lyretail-anthias.glb, z -0.9888163805 … 1
  'flame-angelfish': 1.994134903, // src/rendering/assets/fish/flame-angelfish.glb, z -0.994134903 … 1
  'copperband-butterflyfish': 1.9940886497, // src/rendering/assets/fish/copperband-butterflyfish.glb, z -0.9940886497 … 1
  'desjardins-sailfin-tang': 1.9962335229, // src/rendering/assets/fish/desjardins-sailfin-tang.glb, z -0.9962335229 … 1
  'snowflake-moray-eel': 2.0055999756, // src/rendering/assets/fish/snowflake-moray-eel.glb; cut rear to head, no tail
  'flagtail-grouper': 1.999738, // src/rendering/assets/fish/flagtail-grouper.glb, z -1 … 0.999738
  'spotted-garden-eel': 2, // src/rendering/assets/fish/spotted-garden-eel.glb, z -1 … 1
  'longnose-hawkfish': 1.9945553541, // src/rendering/assets/fish/longnose-hawkfish.glb, z -0.9945553541 … 1
  'banded-trochus-snail': 0.0514188, // src/rendering/assets/invertebrates/invertebrate-banded-trochus-snail.glb
  'scarlet-reef-hermit-crab': 0.05348665, // src/rendering/assets/invertebrates/invertebrate-scarlet-reef-hermit-crab.glb
  'emerald-mithrax-crab': 0.04461663, // src/rendering/assets/invertebrates/invertebrate-emerald-mithrax-crab.glb
  'scarlet-skunk-cleaner-shrimp': 0.0852842, // src/rendering/assets/invertebrates/invertebrate-scarlet-skunk-cleaner-shrimp.glb
  'candy-stripe-pistol-shrimp': 0.08733066, // src/rendering/assets/invertebrates/invertebrate-candy-stripe-pistol-shrimp.glb
  'blood-red-fire-shrimp': 0.08890205, // src/rendering/assets/invertebrates/invertebrate-blood-red-fire-shrimp.glb
  'blue-tuxedo-urchin': 0.06013517, // src/rendering/assets/invertebrates/invertebrate-blue-tuxedo-urchin.glb
})

/** Fallback artwork plane width in world units before species scaling. */
export const SPRITE_PLANE_WIDTH = .95

/**
 * Fraction of each fallback artwork's width covered by the fish (alpha > 0.2),
 * measured from the canonical public/fish/*.webp pixels. Unknown artwork assumes it fills the plane.
 */
export const SPRITE_ARTWORK_LENGTH_FRACTION: Readonly<Record<string, number>> = Object.freeze({
  'ocellaris-clownfish': .926667,
  'yellow-tang': .87,
  'blue-tang': .953333,
  'royal-gramma': .87,
  'banggai-cardinalfish': .865,
  'blue-green-chromis': .928333,
  firefish: .898333,
  'yellow-watchman-goby': .953333,
  'mandarin-dragonet': .913333,
  'tailspot-blenny': .931667,
  'six-line-wrasse': .948333,
  'mccoskers-flasher-wrasse': .94,
  'lyretail-anthias': .92,
  'flame-angelfish': .883333,
  'copperband-butterflyfish': .875,
  'desjardins-sailfin-tang': .898333,
  'flagtail-grouper': .94,
  'spotted-garden-eel': .251667,
  'longnose-hawkfish': .95,
  'banded-trochus-snail': .433333,
  'scarlet-reef-hermit-crab': .451667,
  'emerald-mithrax-crab': .536667,
  'scarlet-skunk-cleaner-shrimp': .458333,
  'candy-stripe-pistol-shrimp': .51,
  'blood-red-fire-shrimp': .445,
  'blue-tuxedo-urchin': .373333,
})

const FALLBACK_LENGTH_INCHES = 3

/** Target nose-to-tail length in world units for a species. */
export function fishRenderLength(speciesId: string): number {
  return (FISH_RENDER_LENGTH_INCHES[speciesId] ?? FALLBACK_LENGTH_INCHES) * TANK_UNITS_PER_INCH
}

function fishClearanceLength(speciesId: string): number {
  return (FISH_RENDER_LENGTH_INCHES[speciesId] ?? FALLBACK_LENGTH_INCHES)
    * Math.max(HABITAT_UNITS_PER_INCH, TANK_UNITS_PER_INCH)
}

/** Uniform scale for a GLB model so its swim-axis extent equals the target length. */
export function fishModelScale(speciesId: string): number {
  const measured = MODEL_SWIM_AXIS_LENGTH[speciesId]
  if (!(measured > 0)) throw new RangeError(`No measured swim-axis length for ${speciesId} model.`)
  return fishRenderLength(speciesId) / measured
}

/** Uniform scale for a fallback artwork plane so the drawn fish matches the target length. */
export function fishSpriteScale(speciesId: string): number {
  const fraction = SPRITE_ARTWORK_LENGTH_FRACTION[speciesId] ?? 1
  return fishRenderLength(speciesId) / (SPRITE_PLANE_WIDTH * fraction)
}

/** Collision radius never smaller than the pre-AQ-60 envelope, and always covering half the body length. */
export const MIN_FISH_CLEARANCE = .5
export function fishClearanceRadius(speciesId: string): number {
  return Math.max(MIN_FISH_CLEARANCE, fishClearanceLength(speciesId) / 2 + .05)
}

/**
 * Physical body radius used for fish-to-fish personal-space separation (AQ-85).
 *
 * This is deliberately NOT `fishClearanceRadius`: clearance is the legacy
 * habitat-obstacle envelope (>= 0.5) and must stay that way for rocks and
 * tank walls, while two fish only need each other's navigation radius plus
 * a small buffer. The radius is species-proportional: the body half-width
 * estimate is 15% of the clearance length, clamped into the
 * AQ-85 body-radius envelope [0.04, 0.08] so a large species (blue tang,
 * 1.44 units long, raw 0.216) cannot reintroduce an oversized separation
 * bubble, and the smallest species stay above the 0.04 floor. Resulting
 * pairwise minimum separations (two radii + the 0.06 AQ-85 buffer) run
 * ~0.14m–0.22m instead of the legacy >= 1.12m.
 */
export const MIN_FISH_BODY_RADIUS_M = .04
export const MAX_FISH_BODY_RADIUS_M = .08
/** Margin added to the physical body radius for anchor-approach clearance (AQ-82). */
export const ANCHOR_APPROACH_MARGIN_M = 0.03
export const FISH_BODY_RADIUS_LENGTH_FRACTION = .15
export function fishBodyRadiusM(speciesId: string): number {
  const raw = fishClearanceLength(speciesId) * FISH_BODY_RADIUS_LENGTH_FRACTION
  return Math.min(MAX_FISH_BODY_RADIUS_M, Math.max(MIN_FISH_BODY_RADIUS_M, raw))
}
