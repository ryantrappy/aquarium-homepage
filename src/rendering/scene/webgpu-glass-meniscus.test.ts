import { describe, expect, it } from 'vitest'
import { CubeTexture, DataTexture, Mesh, PerspectiveCamera, type ShaderMaterial, WebGPURenderer, WGSLNodeBuilder } from 'three/webgpu'
import { createGlassEnclosure, glassEnclosureLayout } from './glass-enclosure'
import { createWaterDisturbances } from './water-disturbances'
import { createWaterSurface } from './water-surface'
import {
  evaluateGlassMeniscusPalette,
  evaluateSideGlassTirAlpha,
  REEF_MENISCUS_TINT,
  RIO_NEGRO_MENISCUS_TINT,
} from './webgpu-glass-meniscus'
import { WEBGPU_PHOTOPERIOD_PRESETS } from './webgpu-photoperiod'
import { createSurfaceLibrary } from './webgpu-surfaces'

type ShaderBuilder = WGSLNodeBuilder & { build(): void; vertexShader: string; fragmentShader: string }

describe('WebGPU low-iron glass meniscus & side TIR optics (AQ-219)', () => {
  it('tints meniscus silver-cyan in Reef daylight, warm honey-gold in Rio Negro, and dims cleanly in Actinic', () => {
    const reefDay = evaluateGlassMeniscusPalette(0, WEBGPU_PHOTOPERIOD_PRESETS.daylight.surfaceLampTint, WEBGPU_PHOTOPERIOD_PRESETS.daylight.ledTint)
    const rioNegro = evaluateGlassMeniscusPalette(1, [1.0, 0.85, 0.55], [0.95, 0.72, 0.36])
    const actinic = evaluateGlassMeniscusPalette(0, WEBGPU_PHOTOPERIOD_PRESETS.actinic.surfaceLampTint, WEBGPU_PHOTOPERIOD_PRESETS.actinic.ledTint)

    expect(reefDay.meniscusTint[2]).toBeCloseTo(REEF_MENISCUS_TINT[2], 4)
    expect(reefDay.meniscusTint[2]).toBeGreaterThan(reefDay.meniscusTint[0])
    expect(rioNegro.meniscusTint[0]).toBeGreaterThan(rioNegro.meniscusTint[2])
    expect(rioNegro.meniscusTint[0]).toBeCloseTo(RIO_NEGRO_MENISCUS_TINT[0], 4)
    expect(actinic.intensityScale).toBeLessThan(reefDay.intensityScale)
    expect(actinic.intensityScale).toBeGreaterThanOrEqual(0.24)
  })

  it('increases side-pane internal reflection at grazing angles, feathers top/bottom seams, and attenuates in blackwater', () => {
    const headOnReef = evaluateSideGlassTirAlpha(0.95, 0.5, 0)
    const grazingReef = evaluateSideGlassTirAlpha(0.12, 0.5, 0)
    const grazingBlackwater = evaluateSideGlassTirAlpha(0.12, 0.5, 1)
    const topSeam = evaluateSideGlassTirAlpha(0.12, 1.0, 0)
    const bottomSeam = evaluateSideGlassTirAlpha(0.12, 0.0, 0)

    expect(grazingReef).toBeGreaterThan(headOnReef * 2.2)
    expect(grazingReef).toBeLessThan(0.32)
    expect(grazingBlackwater).toBeLessThan(grazingReef)
    expect(topSeam).toBe(0)
    expect(bottomSeam).toBe(0)
  })

  it('compiles the native WebGPU glass meniscus and water-surface meniscus shaders cleanly via WGSLNodeBuilder', () => {
    const canvas = { width: 1, height: 1 } as HTMLCanvasElement
    const renderer = new WebGPURenderer({ canvas })
    renderer.hasFeature = () => false
    Object.assign(renderer, { _bindings: { getSharedBindGroup: (group: unknown) => group } })
    const probe = new CubeTexture()
    const led = new DataTexture()
    const library = createSurfaceLibrary(renderer, probe, led)
    const waterDisturbances = createWaterDisturbances().uniforms
    const surface = createWaterSurface(glassEnclosureLayout(false, 2.85))
    const enclosure = createGlassEnclosure({ surfaceY: 2.85, waterDisturbances })
    enclosure.setLayout(false)
    try {
      library.bind(surface.mesh.material, { layer: 'water', waterDisturbances })
      const frontGlass = enclosure.group.children.find(
        (child): child is Mesh => child instanceof Mesh && child.name === 'FrontClearGlass',
      )!
      library.bind(frontGlass.material as ShaderMaterial, { layer: 'glass', waterDisturbances })

      const camera = new PerspectiveCamera()
      const waterBuilder = new WGSLNodeBuilder(surface.mesh, renderer) as ShaderBuilder
      waterBuilder.camera = camera
      waterBuilder.build()

      const glassBuilder = new WGSLNodeBuilder(frontGlass, renderer) as ShaderBuilder
      glassBuilder.camera = camera
      glassBuilder.build()

      expect(waterBuilder.fragmentShader).toContain('frontMeniscus')
      expect(waterBuilder.fragmentShader).toContain('nearCapillary')
      expect(glassBuilder.fragmentShader).toContain('lowIronPane')
      expect(glassBuilder.fragmentShader).toContain('meniscusWave')
    } finally {
      surface.dispose()
      enclosure.dispose()
      library.dispose()
      probe.dispose()
      led.dispose()
    }
  })
})
