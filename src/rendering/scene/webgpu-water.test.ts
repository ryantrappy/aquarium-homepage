import { describe, expect, it } from 'vitest'
import { CubeTexture, ShaderMaterial } from 'three/webgpu'
import { createLedReflection, ledProjectionShader } from './webgpu-led-reflection'
import { waterMaterial } from './webgpu-water'

describe('webgpu-water and diffused LED reflections (AQ-70.6.4)', () => {
  it('tapers outer fixture corners smoothly instead of stamping full-brightness rectangular edges', () => {
    const texture = createLedReflection()
    const { data, width, height } = texture.image
    if (!data) throw new Error('Missing LED reflection texture data')

    const sampleLuma = (u: number, v: number) => {
      const i = (Math.floor(v * height) * width + Math.floor(u * width)) * 4
      return 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!
    }

    const center = sampleLuma(0.5, 0.5)
    // Former hard rectangle corner around x = ±0.96, z = ±0.24 -> u = 0.80, v = 0.60
    const outerCorner = sampleLuma(0.80, 0.60)
    const interPanelGap = sampleLuma(0.02, 0.5)

    expect(center).toBeGreaterThan(140)
    expect(outerCorner).toBeLessThan(center * 0.45)
    expect(interPanelGap).toBeLessThanOrEqual(2)
    texture.dispose()
  })

  it('uses stronger wave-slope refraction dispersion in ledProjectionShader', () => {
    expect(ledProjectionShader).toContain('slopeWarpX')
    expect(ledProjectionShader).toContain('slopeWarpZ')
  })

  it('builds a WebGPU NodeMaterial water surface with displaced position and fragment shading', () => {
    const source = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFrontZ: { value: 1.5 },
        uBackZ: { value: -5.5 },
        uHalfWidth: { value: 4.5 },
      },
    })
    const led = createLedReflection()
    const probe = new CubeTexture()

    const nodeMat = waterMaterial(source, 'water', probe, led)
    expect(nodeMat.positionNode).not.toBeNull()
    expect(nodeMat.fragmentNode).not.toBeNull()

    nodeMat.dispose()
    source.dispose()
    led.dispose()
    probe.dispose()
  })
})
