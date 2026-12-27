import { describe, expect, it } from 'vitest'
import { DataTexture, MeshPhysicalNodeMaterial } from 'three/webgpu'
import { float, materialRoughness, vec3 } from 'three/tsl'
import { POLISHED_FISH_SPECIES, applyWebGPUSpeciesPolish, type PolishedFishSpeciesId } from './webgpu-species-polish'
import {
  WEBGPU_FISH_EYE_ROUGHNESS_RANGE,
  WEBGPU_FISH_FIN_ROUGHNESS_RANGE,
  WEBGPU_FISH_SKIN_ROUGHNESS_RANGE,
  evaluateWebGPUFishRoughness,
  shadeWebGPUFish,
} from './webgpu-fish-shading'

// Run both passes in surface-library order. A later pigment adjustment must
// not turn the whole atlas, including the cornea, into a constant roughness.
function shadeBody(species: string, role?: 'FISH_FIN' | 'FISH_EYE', mapped = true) {
  const node = new MeshPhysicalNodeMaterial()
  if (role) node.defines = { ...node.defines, [role]: 1 }
  if (mapped) node.roughnessMap = new DataTexture()
  node.normalMap = node.clearcoatNormalMap = new DataTexture()
  node.normalScale.set(.85, -.85)
  const up = float(.8), rim = float(.2)
  const { color, emission } = shadeWebGPUFish(node, {}, vec3(.4), up, rim, float(1), vec3(0), species)
  if (POLISHED_FISH_SPECIES.has(species)) {
    applyWebGPUSpeciesPolish(node, species as PolishedFishSpeciesId, color, up, rim, emission)
  }
  return node
}

it.each([
  'flame-angelfish', 'copperband-butterflyfish', 'six-line-wrasse', 'yellow-watchman-goby',
  'blue-green-chromis', 'mandarin-dragonet', 'lyretail-anthias', 'mccoskers-flasher-wrasse',
  'firefish', 'tailspot-blenny', 'ocellaris-clownfish', 'desjardins-sailfin-tang',
])('preserves mapped %s eye and scale roughness through the species pass', species => {
  const node = shadeBody(species)
  expect(node.roughnessNode).toBe(materialRoughness)
  expect(node.normalNode).not.toBeNull()
  expect(node.clearcoatNormalNode).toBe(node.normalNode)
  expect(node.specularIntensityNode).not.toBeNull()
  expect(node.normalScale.toArray()).toEqual([.85, -.85])
})

it('excludes separate eyes, membranes, unmapped bodies and studio models from scale calibration', () => {
  const nodes = [
    shadeBody('flame-angelfish', 'FISH_FIN'),
    shadeBody('flame-angelfish', 'FISH_EYE'),
    shadeBody('flame-angelfish', undefined, false),
    ...['blue-tang', 'yellow-tang', 'royal-gramma', 'banggai-cardinalfish', 'flagtail-grouper'].map(id => shadeBody(id)),
  ]
  for (const node of nodes) {
    expect(node.roughnessNode).not.toBe(materialRoughness)
    expect(node.normalNode).toBeNull()
    expect(node.clearcoatNormalNode).toBeNull()
    expect(node.specularIntensityNode).toBeNull()
  }
})

describe('webgpu-fish-shading (AQ-70.8.4)', () => {
  it('replaces the chalky 0.54 matte floor with wet mucus specular roughness while keeping eyes glossy', () => {
    // Glassy eyes stay clamped within [0.04, 0.14] matching shadeWebGPUFish.
    expect(evaluateWebGPUFishRoughness(0.08, true, false)).toBeCloseTo(0.08, 4)
    expect(evaluateWebGPUFishRoughness(0.3, true, false)).toBeCloseTo(WEBGPU_FISH_EYE_ROUGHNESS_RANGE[1], 4)
    expect(evaluateWebGPUFishRoughness(0.01, true, false)).toBeCloseTo(WEBGPU_FISH_EYE_ROUGHNESS_RANGE[0], 4)

    // Scaled fish flanks drop well below the legacy 0.54 matte floor into [0.24, 0.38].
    const flank = evaluateWebGPUFishRoughness(0.65, false, false)
    expect(flank).toBeGreaterThanOrEqual(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[0])
    expect(flank).toBeLessThanOrEqual(WEBGPU_FISH_SKIN_ROUGHNESS_RANGE[1])
    expect(flank).toBeLessThan(0.54)

    // Fin membranes stay sleek and translucent within [0.18, 0.34].
    const fin = evaluateWebGPUFishRoughness(0.50, false, true)
    expect(fin).toBeGreaterThanOrEqual(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[0])
    expect(fin).toBeLessThanOrEqual(WEBGPU_FISH_FIN_ROUGHNESS_RANGE[1])

    // Non-finite input falls back safely.
    expect(evaluateWebGPUFishRoughness(Number.NaN, false, false)).toBe(0.34)
  })
})
