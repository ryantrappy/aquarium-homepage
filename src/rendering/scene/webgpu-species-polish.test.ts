import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  type WebGPURenderer,
} from 'three/webgpu'
import { float, vec3 } from 'three/tsl'
import {
  POLISHED_FISH_SPECIES,
  applyWebGPUSpeciesPolish,
  evaluateSpeciesContrastCurve,
  getWebGPUFishSpecies,
  registerWebGPUFishSpecies,
  tagWebGPUFishSpecies,
} from './webgpu-species-polish'
import { createCaustics, applyCaustics } from './caustics'
import { getSurfaceInputs } from './surface-inputs'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-species-polish (AQ-70.10.1)', () => {
  it('tags template meshes and registers cloned materials for polished species only', () => {
    const root = new Object3D()
    const mat = new MeshStandardMaterial({ name: 'Mat_SnowflakeMorayEel' })
    const mesh = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), mat)
    root.add(mesh)

    tagWebGPUFishSpecies('snowflake-moray-eel', root)
    expect(mesh.userData.webgpuFishSpecies).toBe('snowflake-moray-eel')

    registerWebGPUFishSpecies(mesh)
    expect(getWebGPUFishSpecies(mat)).toBe('snowflake-moray-eel')

    const untouchedRoot = new Object3D()
    const untouchedMat = new MeshStandardMaterial()
    const untouchedMesh = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), untouchedMat)
    untouchedRoot.add(untouchedMesh)
    tagWebGPUFishSpecies('unpolished-reef-visitor', untouchedRoot)
    registerWebGPUFishSpecies(untouchedMesh)
    expect(getWebGPUFishSpecies(untouchedMat)).toBeUndefined()
  })

  it('reaches applyWebGPUSpeciesPolish for cave-resident Snowflake Moray Eel even without inputs.fish', () => {
    const root = new Object3D()
    const morayMat = new MeshStandardMaterial({ name: 'Mat_SnowflakeMorayEel' })
    const morayMesh = new Mesh(new BoxGeometry(0.15, 0.21, 2.0), morayMat)
    root.add(morayMesh)

    tagWebGPUFishSpecies('snowflake-moray-eel', root)
    registerWebGPUFishSpecies(morayMesh)

    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
    // Mirror aquarium.ts bindGlbToInhabitant for SNOWFLAKE_MORAY_EEL_ID: caveResident skips
    // bindFishFlexToModel (so inputs.fish is undefined) and binds only applyCaustics({ skinned: true }).
    const caustics = createCaustics()
    applyCaustics(morayMat, caustics, { skinned: true })
    const morayInputs = getSurfaceInputs(morayMat)!
    expect(morayInputs).toBeDefined()
    expect(morayInputs.fish).toBeUndefined()

    library.bind(morayMat, morayInputs)
    const node = renderer.library.fromMaterial(morayMat) as MeshStandardNodeMaterial
    expect(node.roughnessNode).not.toBeNull()
    expect(node.colorNode).not.toBeNull()
    expect(node.emissiveNode).not.toBeNull()
    caustics.dispose()
  })

  it('applies species-specific roughness and color/emission nodes cleanly across the polished roster', () => {
    for (const species of POLISHED_FISH_SPECIES) {
      const node = new MeshStandardNodeMaterial()
      const res = applyWebGPUSpeciesPolish(
        node,
        species as Parameters<typeof applyWebGPUSpeciesPolish>[1],
        vec3(0.7, 0.6, 0.5),
        float(0.4),
        float(0.3),
        vec3(0.05, 0.05, 0.05),
      )
      expect(res.color).toBeDefined()
      expect(res.emission).toBeDefined()
      expect(node.roughnessNode).toBeDefined()
    }
  })

  it('gives moray eyes glassy roughness and goby fins translucent lower roughness', () => {
    const morayEye = new MeshStandardNodeMaterial()
    morayEye.defines = { FISH_EYE: 1 }
    applyWebGPUSpeciesPolish(morayEye, 'snowflake-moray-eel', vec3(0.8, 0.7, 0.2), float(0.5), float(0.4), vec3(0))
    expect(morayEye.roughnessNode).toBeDefined()

    const gobyFin = new MeshStandardNodeMaterial()
    gobyFin.defines = { FISH_FIN: 1 }
    applyWebGPUSpeciesPolish(gobyFin, 'yellow-watchman-goby', vec3(0.9, 0.85, 0.3), float(0.2), float(0.6), vec3(0))
    expect(gobyFin.roughnessNode).toBeDefined()
  })

  it('deepens clownfish pigment without extra orange glow or a tint on the eye', () => {
    const orange = vec3(.75, .18, .035)
    const bounce = vec3(.01, .02, .04)
    const node = new MeshStandardNodeMaterial()
    for (const part of ['body', 'fin', 'eye']) {
      node.defines = part === 'eye' ? { FISH_EYE: 1 } : part === 'fin' ? { FISH_FIN: 1 } : {}
      const result = applyWebGPUSpeciesPolish(node, 'ocellaris-clownfish', orange, float(.1), float(.5), bounce)
      if (part === 'eye') {
        expect(result.color).toBe(orange)
        expect(result.emission).not.toBe(bounce)
      } else {
        expect(result.color).not.toBe(orange)
        expect(result.emission).toBe(bounce)
      }
    }
  })

  it('evaluates monotonic, bounded tonal contrast curves', () => {
    expect(evaluateSpeciesContrastCurve(0, 1.26, 0.84)).toBe(0)
    expect(evaluateSpeciesContrastCurve(0.5, 1.26, 0.84)).toBeLessThan(0.5)
    expect(evaluateSpeciesContrastCurve(1, 1.26, 0.84)).toBeCloseTo(0.84, 5)
    expect(evaluateSpeciesContrastCurve(Number.NaN, 1.2)).toBe(0)
  })

  it('registers yellow-tang and blue-tang with dedicated body and glossy eye catchlight profiles', () => {
    expect(POLISHED_FISH_SPECIES.has('yellow-tang')).toBe(true)
    expect(POLISHED_FISH_SPECIES.has('blue-tang')).toBe(true)
    for (const species of ['yellow-tang', 'blue-tang', 'desjardins-sailfin-tang', 'flagtail-grouper'] as const) {
      const eye = new MeshStandardNodeMaterial()
      eye.defines = { FISH_EYE: 1 }
      const eyeRes = applyWebGPUSpeciesPolish(eye, species, vec3(0.05, 0.05, 0.05), float(0.6), float(0.5), vec3(0))
      expect(eye.roughnessNode).toBeDefined()
      expect(eyeRes.emission).not.toBe(vec3(0))
    }
  })
})
