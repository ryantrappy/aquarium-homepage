import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import {
  DEFAULT_WEBGPU_FISH_FIN_PROFILE,
  WEBGPU_FISH_FIN_PROFILES,
  evaluateMedianFinMask,
  evaluatePectoralFinOpacity,
  getWebGPUFishFinProfile,
  getWebGPUFishFinSpecies,
  registerWebGPUFishFins,
  tagWebGPUFishFins,
} from './webgpu-fish-fins'
import type { FishFlexUniforms } from './fish-flex-material'
import { setSurfaceInputs } from './surface-inputs'
import { createSurfaceLibrary } from './webgpu-surfaces'

it.each(['blue-tang', 'yellow-tang', 'royal-gramma', 'banggai-cardinalfish'])(
  'fans rays from the authored %s pectoral joints in bind space',
  async species => {
    const bytes = readFileSync(new URL(`../assets/fish/${species}.glb`, import.meta.url))
    const loader = new GLTFLoader().register(() => ({
      name: 'skipTextures',
      loadMaterial: async () => new MeshStandardMaterial(),
    }))
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
    const profile = getWebGPUFishFinProfile(species)
    for (const side of ['L', 'R']) {
      const root = scene.getObjectByName(`pectoral_${side}`)!.getWorldPosition(new Vector3())
      expect(profile.pectoralRootY).toBeCloseTo(root.y, 4)
      expect(profile.pectoralRootZ).toBeCloseTo(root.z, 4)
    }
  },
)

const ALL_SWIMMING_SPECIES = [
  'yellow-tang',
  'blue-tang',
  'ocellaris-clownfish',
  'royal-gramma',
  'banggai-cardinalfish',
  'blue-green-chromis',
  'firefish',
  'yellow-watchman-goby',
  'mandarin-dragonet',
  'tailspot-blenny',
  'six-line-wrasse',
  'mccoskers-flasher-wrasse',
  'lyretail-anthias',
  'flame-angelfish',
  'copperband-butterflyfish',
  'desjardins-sailfin-tang',
  'flagtail-grouper',
] as const

function makeFishUniforms(): FishFlexUniforms {
  return {
    uFlexTime: { value: 0 },
    uFlexFrequencyHz: { value: 1.2 },
    uFlexWaveNumber: { value: 6.98 },
    uFlexTailAmplitude: { value: 0.04 },
    uFlexEnvelopeA: { value: 0.1 },
    uFlexEnvelopeP: { value: 2.0 },
    uFlexPhase: { value: 0 },
    uFlexSnoutZ: { value: 1.0 },
    uFlexTailZ: { value: -1.0 },
    uFlexBodyLength: { value: 2.0 },
    uFlexBodyHalfHeight: { value: 0.58 },
    uFlexFinRippleAmp: { value: 0 },
    uFlexGillAmplitude: { value: 0 },
    uFlexMouthAmplitude: { value: 0 },
    uFlexEnabled: { value: 1 },
  }
}

describe('webgpu-fish-fins (AQ-72 natural fin optics)', () => {
  it('defines bounded biological fin profiles for all 17 swimming reef species', () => {
    expect(Object.keys(WEBGPU_FISH_FIN_PROFILES).sort()).toEqual([...ALL_SWIMMING_SPECIES].sort())
    for (const speciesId of ALL_SWIMMING_SPECIES) {
      const p = getWebGPUFishFinProfile(speciesId)
      expect(p.pectoralWebAlpha, speciesId).toBeGreaterThan(0.25)
      expect(p.pectoralWebAlpha, speciesId).toBeLessThanOrEqual(p.pectoralBaseAlpha)
      expect(p.pectoralRayFreq, speciesId).toBeGreaterThanOrEqual(20)
      expect(p.dorsalStartY, speciesId).toBeLessThan(p.dorsalEdgeY)
      expect(p.caudalStartS, speciesId).toBeLessThan(p.caudalEdgeS)
      expect(p.dorsalAnalBacklight, speciesId).toBeGreaterThan(0.15)
      expect(p.caudalBacklight, speciesId).toBeGreaterThan(0.2)
      expect(p.iridescenceStrength, speciesId).toBeGreaterThan(0)
      expect(p.iridescenceStrength, speciesId).toBeLessThanOrEqual(0.28)
    }
    expect(getWebGPUFishFinProfile('unknown-species')).toBe(DEFAULT_WEBGPU_FISH_FIN_PROFILE)
  })

  it('keeps crystal-hyaline pectorals sheerer than pigmented pectorals while highlighting rays and feathering tips', () => {
    const hyaline = getWebGPUFishFinProfile('copperband-butterflyfish')
    const yellowTang = getWebGPUFishFinProfile('yellow-tang')
    const grouper = getWebGPUFishFinProfile('flagtail-grouper')
    const blueTang = getWebGPUFishFinProfile('blue-tang')

    expect(hyaline.pectoralWebAlpha).toBeLessThan(grouper.pectoralWebAlpha)
    expect(yellowTang.pectoralWebAlpha).toBeLessThan(blueTang.pectoralWebAlpha)

    // Mid-fan vs trailing tip feathering + ray boost over web.
    const midRay = evaluatePectoralFinOpacity({ y: yellowTang.pectoralRootY, z: yellowTang.pectoralRootZ - 0.16 }, 0.9, yellowTang)
    const tipEdge = evaluatePectoralFinOpacity({ y: yellowTang.pectoralRootY, z: yellowTang.pectoralRootZ - 0.35 }, 0.9, yellowTang)
    expect(midRay.finalAlpha).toBeGreaterThan(tipEdge.finalAlpha)
    expect(midRay.rayStrength).toBeGreaterThan(0.4)
    expect(tipEdge.finalAlpha).toBeGreaterThan(0)

    // Zero texture alpha stays completely transparent outside the fin silhouette.
    const outside = evaluatePectoralFinOpacity({ y: 0, z: 0.3 }, 0, yellowTang)
    expect(outside.finalAlpha).toBe(0)
  })

  it('isolates thin dorsal, anal, and caudal fins on the body mesh while excluding thick flanks and snout', () => {
    const body = { snoutZ: 1.0, bodyLength: 2.0, bodyHalfHeight: 0.65 }
    const tang = getWebGPUFishFinProfile('yellow-tang')

    const thickFlank = evaluateMedianFinMask({ x: 0.16, y: 0.1, z: 0.1 }, body, tang)
    expect(thickFlank.medianMask).toBe(0)
    expect(thickFlank.backlight).toBe(0)

    const snoutTip = evaluateMedianFinMask({ x: 0.005, y: 0.05, z: 0.92 }, body, tang)
    expect(snoutTip.medianMask).toBe(0)

    const dorsalSail = evaluateMedianFinMask({ x: 0.004, y: 0.58, z: -0.1 }, body, tang)
    expect(dorsalSail.dorsalAnalMask).toBeGreaterThan(0.8)
    expect(dorsalSail.backlight).toBeGreaterThan(0.25)

    const caudalTail = evaluateMedianFinMask({ x: 0.004, y: 0.05, z: -0.92 }, body, tang)
    expect(caudalTail.caudalMask).toBeGreaterThan(0.8)
    expect(caudalTail.backlight).toBeGreaterThan(0.3)
  })

  it('tags, registers, and builds WebGPU node materials for body and pectoral primitives across all 17 species', () => {
    const renderer = {
      library: {
        fromMaterial: (mat: MeshStandardMaterial) => {
          const node = new MeshStandardNodeMaterial()
          node.transparent = mat.transparent
          node.defines = { ...mat.defines }
          return node
        },
      },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())

    for (const speciesId of ALL_SWIMMING_SPECIES) {
      const root = new Object3D()
      const bodyMat = new MeshStandardMaterial({ name: `${speciesId}_Mat` })
      const finMat = new MeshStandardMaterial({
        name: `${speciesId}_pectoral_fin_Mat`,
        transparent: true,
        depthWrite: false,
      })
      finMat.defines = { FISH_FIN: 1 }
      if (speciesId === 'banggai-cardinalfish') finMat.defines.CARDINAL_FIN = 1

      const bodyMesh = new Mesh(new BoxGeometry(0.2, 0.4, 2.0), bodyMat)
      const finMesh = new Mesh(new BoxGeometry(0.1, 0.2, 0.3), finMat)
      root.add(bodyMesh, finMesh)

      tagWebGPUFishFins(speciesId, root)
      registerWebGPUFishFins(bodyMesh)
      registerWebGPUFishFins(finMesh)
      expect(getWebGPUFishFinSpecies(bodyMat)).toBe(speciesId)
      expect(getWebGPUFishFinSpecies(finMat)).toBe(speciesId)

      const uniforms = makeFishUniforms()
      setSurfaceInputs(bodyMat, { fish: uniforms })
      setSurfaceInputs(finMat, { fish: uniforms })
      library.bind(bodyMat, { fish: uniforms })
      library.bind(finMat, { fish: uniforms })

      const bodyNode = renderer.library.fromMaterial(bodyMat) as MeshStandardNodeMaterial
      const finNode = renderer.library.fromMaterial(finMat) as MeshStandardNodeMaterial
      expect(bodyNode.colorNode, `${speciesId} body color`).not.toBeNull()
      expect(bodyNode.emissiveNode, `${speciesId} body emission`).not.toBeNull()
      expect(bodyNode.transparent, `${speciesId} body stays opaque depth-writing`).toBe(false)
      expect(finNode.opacityNode, `${speciesId} pectoral opacity`).not.toBeNull()
      expect(finNode.emissiveNode, `${speciesId} pectoral emission`).not.toBeNull()
    }
    library.dispose()
  })
})
