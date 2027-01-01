import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  Color,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  type NodeBuilder,
  type WebGPURenderer,
} from 'three/webgpu'
import { float, vec3 } from 'three/tsl'
import { WEBGPU_FIXTURE } from './webgpu-fixture'
import {
  WEBGPU_PHOTOPERIOD_PRESETS,
  createWebGPUPhotoperiodUniforms,
  evaluateWebGPUPhotoperiod,
} from './webgpu-photoperiod'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { shadeCoralTissue } from './webgpu-coral-tissue'
import { shadeWebGPUClam } from './webgpu-clam'
import { shadeWebGPUAnemone } from './webgpu-anemone'
import { shadeWebGPUAcropora } from './webgpu-acropora'
import { shadeWebGPUTerraceCoral } from './webgpu-terrace'
import { applyCoralRawMaskMaterial } from './coral-material'
import { getSurfaceInputs } from './surface-inputs'

describe('webgpu-photoperiod (AQ-171)', () => {
  it('preserves the calibrated base daylight preset before reef light transport', () => {
    const day = evaluateWebGPUPhotoperiod({ daylight: 1, sunset: 0, actinic: 0 })

    expect(day.exposure).toBe(WEBGPU_FIXTURE.exposure)
    expect(day.hemiIntensity).toBe(WEBGPU_FIXTURE.hemisphere)
    expect(day.rimIntensity).toBe(WEBGPU_FIXTURE.rim)
    expect(day.fixtureShade).toEqual([0.32, 0.41, 0.60])
    expect(day.fixtureCrown).toEqual([0.99, 1.10, 1.28])
    expect(day.fixtureFishShade).toEqual([0.63, 0.69, 0.83])
    expect(day.fixtureFishCrown).toEqual([0.99, 1.10, 1.28])
    expect(day.rearBottom).toEqual([0.0085, 0.028, 0.062])
    expect(day.rearMid).toEqual([0.010, 0.048, 0.096])
    expect(day.rearUpper).toEqual([0.013, 0.075, 0.122])
    expect(day.rearCrown).toEqual([0.014, 0.095, 0.145])
    expect(day.rearArch).toEqual([0.010, 0.044, 0.088])
    expect(day.rearEmissiveGain).toBe(0)
    expect(day.shaftTintScale).toEqual([1, 1, 1])
    expect(day.ledTint).toEqual([1, 1, 1])
    expect(day.causticShoulderTint).toEqual([0.82, 0.96, 1.06])
    expect(day.causticPeakTint).toEqual([1.09, 1.05, 0.95])
    expect(day.causticGainScale).toBe(1)
    expect(day.rockBounceScale).toEqual([1, 1, 1])
    expect(day.sandEdgeTint).toEqual([1, 1, 1])
    expect(day.particleTint).toEqual([1, 1, 1])
    expect(day.fluorescenceGain).toBe(0)
    expect(day.keyIntensityScale).toBe(1)
    expect(day.fillIntensityScale).toBe(1)
    expect(day.keyPositionOffset).toEqual([0, 0, 0])

    const expectedKey = new Color(WEBGPU_FIXTURE.keyColor)
    expect(day.keyColorLinear[0]).toBeCloseTo(expectedKey.r, 6)
    expect(day.keyColorLinear[1]).toBeCloseTo(expectedKey.g, 6)
    expect(day.keyColorLinear[2]).toBeCloseTo(expectedKey.b, 6)
  })

  it('grades Sunset with warm golden-amber overhead light, sapphire shadows, and gentle early fluorescence', () => {
    const sunset = evaluateWebGPUPhotoperiod({ daylight: 0, sunset: 1, actinic: 0 })

    // Warm golden-amber key light & crown
    expect(sunset.fixtureCrown[0]).toBeGreaterThan(sunset.fixtureCrown[1])
    expect(sunset.fixtureCrown[1]).toBeGreaterThan(sunset.fixtureCrown[2])
    expect(sunset.keyColorLinear[0]).toBeGreaterThan(sunset.keyColorLinear[2])
    // Tilted sunset key angle
    expect(sunset.keyPositionOffset[0]).toBeGreaterThan(0.5)
    expect(sunset.keyPositionOffset[1]).toBeLessThan(0)
    // Cool royal-sapphire shadow fill contrasting with golden key
    expect(sunset.fixtureShade[2]).toBeGreaterThan(sunset.fixtureShade[0] * 2.5)
    // Warm golden-peach caustic peaks and shafts
    expect(sunset.causticPeakTint[0]).toBeGreaterThan(sunset.causticPeakTint[2] * 1.8)
    expect(sunset.shaftTintScale[0]).toBeGreaterThan(2)
    // Gentle early coral fluorescence
    expect(sunset.fluorescenceGain).toBeGreaterThan(0.1)
    expect(sunset.fluorescenceGain).toBeLessThan(0.5)
  })

  it('grades Actinic Night with deep dark royal-blue rock, readable fish, restrained caustics, and full coral fluorescence', () => {
    const actinic = evaluateWebGPUPhotoperiod({ daylight: 0, sunset: 0, actinic: 1 })
    const daylight = evaluateWebGPUPhotoperiod({ daylight: 1, sunset: 0, actinic: 0 })

    // Live rock stays dark royal-indigo in shadow (not flat bright cyan)
    expect(actinic.fixtureShade[2]).toBeGreaterThan(actinic.fixtureShade[1] * 3)
    expect(actinic.fixtureShade[1]).toBeLessThan(0.06)
    expect(actinic.fixtureCrown[2]).toBeGreaterThan(actinic.fixtureCrown[1] * 3)
    expect(actinic.fixtureCrown[2]).toBeGreaterThan(actinic.fixtureCrown[0] * 6)
    // Fish receive broader moonlight readability than dark rock
    expect(actinic.fixtureFishCrown[0]).toBeGreaterThan(actinic.fixtureCrown[0] * 3)
    expect(actinic.fixtureFishCrown[1]).toBeGreaterThan(actinic.fixtureCrown[1] * 2)
    // Restrained deep-blue night caustics & royal-blue rear water
    expect(actinic.causticGainScale).toBeLessThan(daylight.causticGainScale)
    expect(actinic.rearCrown[2]).toBeGreaterThan(actinic.rearCrown[1] * 3)
    expect(actinic.rearBottom[2]).toBeGreaterThan(actinic.rearBottom[0] * 8)
    // Full biofluorescence gain
    expect(actinic.fluorescenceGain).toBe(1)
  })

  it('mutates TSL uniform instances in-place across mode transitions with zero shader recompilation', () => {
    const uniforms = createWebGPUPhotoperiodUniforms()
    const crownRef = uniforms.fixtureCrown.value
    const shaftRef = uniforms.shaftTintScale.value
    const ledRef = uniforms.ledTint.value

    expect(uniforms.fluorescenceGain.value).toBe(0)
    expect(crownRef.x).toBeCloseTo(WEBGPU_PHOTOPERIOD_PRESETS.daylight.fixtureCrown[0], 6)

    uniforms.apply({ daylight: 0, sunset: 0, actinic: 1 })
    // Identical Vector3 references mutated in-place (no new uniform nodes)
    expect(uniforms.fixtureCrown.value).toBe(crownRef)
    expect(uniforms.shaftTintScale.value).toBe(shaftRef)
    expect(uniforms.ledTint.value).toBe(ledRef)
    expect(uniforms.fluorescenceGain.value).toBe(1)
    expect(crownRef.z).toBeGreaterThan(crownRef.x * 6)

    // Transitional auto blend lies strictly between presets
    uniforms.apply({ daylight: 0, sunset: 0.5, actinic: 0.5 })
    expect(uniforms.fluorescenceGain.value).toBeCloseTo(0.68, 6)
  })

  it('crossfades the reef daylight contribution with Auto weights and excludes blackwater', () => {
    const uniforms = createWebGPUPhotoperiodUniforms({ daylight: 2, sunset: 1, actinic: 1 })
    const light = uniforms.reefDaylight
    expect(light.value).toBe(.5)
    uniforms.apply({ daylight: 3, sunset: 1, actinic: 0 })
    expect(light.value).toBe(.75)
    uniforms.apply({ daylight: 1, sunset: 0, actinic: 0 }, undefined, 'rio-negro')
    expect(light.value).toBe(0)
    uniforms.apply({ daylight: 0, sunset: 0, actinic: 1 })
    expect(light.value).toBe(0)
    uniforms.apply({ daylight: 1, sunset: 0, actinic: 0 })
    expect(light.value).toBe(1)
  })

  it('marks rear backdrop and sandEdge materials as live uniform observers and produces biofluorescence nodes for corals', () => {
    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const uniforms = createWebGPUPhotoperiodUniforms()
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture(), undefined, uniforms)
    const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial())

    const rearMat = new MeshStandardMaterial()
    library.bind(rearMat, { layer: 'rear' })
    const rearNode = renderer.library.fromMaterial(rearMat) as MeshStandardNodeMaterial
    expect(rearNode.colorNode).not.toBeNull()
    expect(rearNode.emissiveNode).not.toBeNull()
    const rearObserver = rearNode.setupObserver({ material: rearMat, object: mesh, context: {} } as unknown as NodeBuilder)
    expect(rearObserver.hasNode).toBe(true)

    const sandEdgeMat = new MeshStandardMaterial()
    library.bind(sandEdgeMat, { layer: 'sandEdge' })
    const sandEdgeNode = renderer.library.fromMaterial(sandEdgeMat) as MeshStandardNodeMaterial
    const sandEdgeObserver = sandEdgeNode.setupObserver({ material: sandEdgeMat, object: mesh, context: {} } as unknown as NodeBuilder)
    expect(sandEdgeObserver.hasNode).toBe(true)

    const map = new DataTexture(new Uint8Array(16), 2, 2)
    for (const tissue of ['hammer', 'acan', 'zoanthid', 'cushion', 'plate', 'torch', 'bubble'] as const) {
      const res = shadeCoralTissue(new MeshStandardNodeMaterial(), tissue, map, vec3(0.6, 0.4, 0.3), float(0.5), float(0.3))
      expect(res.fluorescence, tissue).toBeDefined()
    }
    const clamMantle = shadeWebGPUClam(new MeshStandardNodeMaterial(), vec3(0.1, 0.4, 0.8), float(0.6), float(0.3), vec3(0, 0, 0), 'mantle')
    const clamShell = shadeWebGPUClam(new MeshStandardNodeMaterial(), vec3(0.7, 0.65, 0.55), float(0.6), float(0.3), vec3(0, 0, 0), 'shell')
    expect(clamMantle.fluorescence).toBeDefined()
    expect(clamShell.fluorescence).toBeDefined()

    const anemone = shadeWebGPUAnemone(new MeshStandardNodeMaterial(), float(0.5), float(0.4), vec3(0, 0, 0))
    expect(anemone.fluorescence).toBeDefined()

    const acro = shadeWebGPUAcropora(new MeshStandardNodeMaterial(), map, vec3(0.3, 0.7, 0.5), 0.25, float(0.5), float(0.7), float(0.3), vec3(0, 0, 0))
    expect(acro.fluorescence).toBeDefined()

    const terraceMat = new MeshStandardMaterial()
    const { depthMaterial } = applyCoralRawMaskMaterial(terraceMat, {
      role: 'coral-rigid',
      subsurfaceStrength: 0.14,
      fluorescenceStrength: 0.08,
      paletteOverride: { surfaceMode: 'baked-pbr', regradeStrength: 0, baseColor: '#ffffff', tipColor: '#ffb453' },
    })
    const terraceInputs = getSurfaceInputs(terraceMat)!
    for (const colonyId of [
      'reef-turbinaria-honeycomb',
      'reef-caulastraea-mint',
      'reef-echinophyllia-lagoon',
      'reef-acropora-citrine',
    ] as const) {
      const terrace = shadeWebGPUTerraceCoral(
        new MeshStandardNodeMaterial(),
        terraceInputs.coralMask!,
        map,
        vec3(0.3, 0.6, 0.5),
        float(0.6),
        float(0.3),
        vec3(0, 0, 0),
        colonyId,
      )
      expect(terrace.fluorescence, colonyId).toBeDefined()
    }

    map.dispose()
    terraceMat.dispose()
    depthMaterial.dispose()
    library.dispose()
  })
})
