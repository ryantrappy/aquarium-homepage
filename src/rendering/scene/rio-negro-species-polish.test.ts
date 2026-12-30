import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshPhysicalNodeMaterial,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { float, materialRoughness, vec3 } from 'three/tsl'
import { RIO_NEGRO_SPECIES } from '../../lib/rio-negro-species'
import type { FishFlexUniforms } from './fish-flex-material'
import { setSurfaceInputs } from './surface-inputs'
import {
  getWebGPUFishFinProfile,
  getWebGPUFishFinSpecies,
  registerWebGPUFishFins,
  tagWebGPUFishFins,
} from './webgpu-fish-fins'
import { shadeWebGPUFish } from './webgpu-fish-shading'
import {
  POLISHED_FISH_SPECIES,
  applyWebGPUSpeciesPolish,
  getWebGPUFishSpecies,
  registerWebGPUFishSpecies,
  tagWebGPUFishSpecies,
} from './webgpu-species-polish'
import { createSurfaceLibrary } from './webgpu-surfaces'
import {
  RIO_NEGRO_FISH_FIN_PROFILES,
  RIO_NEGRO_HYALINE_WATER_TINT,
  RIO_NEGRO_POLISHED_SPECIES,
  RIO_NEGRO_SCALE_RELIEF,
  applyRioNegroSpeciesPolish,
} from './rio-negro-species-polish'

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

async function loadFreshwaterSwimmer(speciesId: string) {
  const bytes = readFileSync(new URL(`../assets/freshwater/${speciesId}.glb`, import.meta.url))
  const loader = new GLTFLoader().register(parser => ({
    name: 'skipTextures',
    loadMaterial: async (index: number) => new MeshStandardMaterial({
      transparent: parser.json.materials[index].alphaMode === 'BLEND',
    }),
  }))
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  scene.updateMatrixWorld(true)
  const meshes: Mesh[] = []
  scene.traverse(node => { if (node instanceof Mesh) meshes.push(node) })
  const fin = meshes.find(mesh => !Array.isArray(mesh.material) && mesh.material.transparent)!
  const indices = [...new Set(fin.geometry.index!.array)]
  return { scene, fin, indices }
}

describe('rio-negro-species-polish (AQ-230)', () => {
  it('registers all 13 Rio Negro species in POLISHED_FISH_SPECIES and RIO_NEGRO_FISH_FIN_PROFILES with warm blackwater tints', () => {
    const allIds = RIO_NEGRO_SPECIES.map(sp => sp.id)
    expect([...RIO_NEGRO_POLISHED_SPECIES].sort()).toEqual([...allIds].sort())
    expect(Object.keys(RIO_NEGRO_FISH_FIN_PROFILES).sort()).toEqual([...allIds].sort())

    for (const id of allIds) {
      expect(POLISHED_FISH_SPECIES.has(id), id).toBe(true)
      const profile = getWebGPUFishFinProfile(id)
      expect(profile, id).toBe(RIO_NEGRO_FISH_FIN_PROFILES[id])
      expect(profile.hyalineWaterTint, id).toEqual(RIO_NEGRO_HYALINE_WATER_TINT)
      expect(profile.pectoralWebAlpha, id).toBeGreaterThan(0.25)
      expect(profile.pectoralWebAlpha, id).toBeLessThanOrEqual(profile.pectoralBaseAlpha)
      expect(profile.iridescenceStrength, id).toBeGreaterThan(0)
      expect(profile.iridescenceStrength, id).toBeLessThanOrEqual(0.28)
    }
  })

  it.each(RIO_NEGRO_POLISHED_SPECIES)('aligns %s pectoral fin profile precisely to its GLB shoulder bone and indexed fan radius', async speciesId => {
    const { scene, fin, indices } = await loadFreshwaterSwimmer(speciesId)
    const p = fin.geometry.attributes.position
    const profile = getWebGPUFishFinProfile(speciesId)
    for (const side of [1, -1]) {
      const root = scene.getObjectByName(side > 0 ? 'pectoral_L' : 'pectoral_R')!.getWorldPosition(new Vector3())
      expect(profile.pectoralRootY).toBeCloseTo(root.y, 4)
      expect(profile.pectoralRootZ).toBeCloseTo(root.z, 4)
      const span = indices
        .filter(i => side * p.getX(i) > 0)
        .map(i => Math.hypot(p.getY(i) - root.y, p.getZ(i) - root.z))
      expect(profile.pectoralRadius).toBeCloseTo(Math.max(...span), 4)
    }
  })

  it('preserves mapped ORM cornea/scale roughness through both shadeWebGPUFish and applyWebGPUSpeciesPolish', () => {
    for (const speciesId of Object.keys(RIO_NEGRO_SCALE_RELIEF)) {
      const node = new MeshPhysicalNodeMaterial()
      node.roughnessMap = new DataTexture()
      node.normalMap = node.clearcoatNormalMap = new DataTexture()
      node.normalScale.set(0.9, -0.9)
      const up = float(0.6)
      const rim = float(0.35)
      const shaded = shadeWebGPUFish(node, {}, vec3(0.45, 0.55, 0.65), up, rim, float(1), vec3(0), speciesId)
      applyWebGPUSpeciesPolish(node, speciesId as Parameters<typeof applyWebGPUSpeciesPolish>[1], shaded.color, up, rim, shaded.emission)
      expect(node.roughnessNode, speciesId).toBe(materialRoughness)
      expect(node.normalNode, speciesId).not.toBeNull()
      expect(node.clearcoatNormalNode, speciesId).toBe(node.normalNode)
      expect(node.normalScale.toArray()).toEqual([0.9, -0.9])
    }
  })

  it('builds body, fin, and eye WebGPU node materials across all 13 Rio Negro species cleanly', () => {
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

    for (const speciesId of RIO_NEGRO_POLISHED_SPECIES) {
      const root = new Object3D()
      const bodyMat = new MeshStandardMaterial({ name: `${speciesId}_body_Mat` })
      const finMat = new MeshStandardMaterial({ name: `${speciesId}_fin_Mat`, transparent: true, depthWrite: false })
      finMat.defines = { FISH_FIN: 1 }

      const bodyMesh = new Mesh(new BoxGeometry(0.2, 0.4, 2.0), bodyMat)
      const finMesh = new Mesh(new BoxGeometry(0.1, 0.2, 0.3), finMat)
      root.add(bodyMesh, finMesh)

      tagWebGPUFishSpecies(speciesId, root)
      tagWebGPUFishFins(speciesId, root)
      registerWebGPUFishSpecies(bodyMesh)
      registerWebGPUFishSpecies(finMesh)
      registerWebGPUFishFins(bodyMesh)
      registerWebGPUFishFins(finMesh)

      expect(getWebGPUFishSpecies(bodyMat)).toBe(speciesId)
      expect(getWebGPUFishFinSpecies(bodyMat)).toBe(speciesId)
      expect(getWebGPUFishFinSpecies(finMat)).toBe(speciesId)

      const uniforms = makeFishUniforms()
      setSurfaceInputs(bodyMat, { fish: uniforms })
      setSurfaceInputs(finMat, { fish: uniforms })
      library.bind(bodyMat, { fish: uniforms })
      library.bind(finMat, { fish: uniforms })

      const bodyNode = renderer.library.fromMaterial(bodyMat) as MeshStandardNodeMaterial
      const finNode = renderer.library.fromMaterial(finMat) as MeshStandardNodeMaterial
      expect(bodyNode.colorNode, `${speciesId} body`).not.toBeNull()
      expect(bodyNode.emissiveNode, `${speciesId} body emission`).not.toBeNull()
      expect(finNode.opacityNode, `${speciesId} fin opacity`).not.toBeNull()
      expect(finNode.emissiveNode, `${speciesId} fin emission`).not.toBeNull()

      const eyeNode = new MeshStandardNodeMaterial()
      eyeNode.defines = { FISH_EYE: 1 }
      const eyeRes = applyRioNegroSpeciesPolish(eyeNode, speciesId, vec3(0.08, 0.08, 0.08), float(0.6), float(0.5), vec3(0))
      expect(eyeNode.roughnessNode).not.toBeNull()
      expect(eyeRes.emission).not.toBeNull()
    }
    library.dispose()
  })
})
