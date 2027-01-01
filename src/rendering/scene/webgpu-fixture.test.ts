import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createLedReflection } from './webgpu-led-reflection'
import { REAR_SAND, WEBGPU_FIXTURE, rearWaterShader } from './webgpu-fixture'
import { createAragoniteSandBed } from './aragonite-sand'
import { DEFAULT_AQUARIUM_OPTICS_CONFIG } from './underwater-optics'

describe('WebGPU overhead lighting', () => {
  it('tracks the actual rear edge of the sand at grazing angles', () => {
    const bed = createAragoniteSandBed({ textureSize: 32 })
    try {
      for (const narrow of [false, true]) {
        bed.setLayout(narrow)
        const mesh = bed.sandMesh
        mesh.updateWorldMatrix(true, false)
        const pos = mesh.geometry.getAttribute('position')
        const point = new THREE.Vector3()
        let count = 0
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
          if (Math.abs(point.z - REAR_SAND.z) > .001) continue
          const height = REAR_SAND.ripples.reduce((y, { amplitude, frequency, phase }) =>
            y + amplitude * Math.sin(point.x * frequency + phase), REAR_SAND.y)
          expect(height).toBeCloseTo(point.y, 4)
          count++
        }
        expect(count).toBeGreaterThan(100)
      }
    } finally {
      bed.dispose()
    }
  })

  it('keeps the new lighting separate from the fallback optics', () => {
    const { optics, spacing } = WEBGPU_FIXTURE
    expect(spacing).toBeGreaterThan(0)
    expect(optics).not.toBe(DEFAULT_AQUARIUM_OPTICS_CONFIG)
    expect(optics.depthHazeMaxAlpha).toBeLessThan(DEFAULT_AQUARIUM_OPTICS_CONFIG.depthHazeMaxAlpha)
    expect(optics.shaftRaymarchAlpha).toBeLessThan(DEFAULT_AQUARIUM_OPTICS_CONFIG.shaftRaymarchAlpha)
  })

  it('filters the projected LED banks and keeps the space between panels dark', () => {
    const texture = createLedReflection()
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    const { data, width, height } = texture.image
    if (!data) throw new Error('Missing LED texture pixels')
    const sample = (u: number, v: number) => {
      const i = (Math.floor(v * height) * width + Math.floor(u * width)) * 4
      return Array.from(data.slice(i, i + 3))
    }
    const white = sample(0.5, 0.5)
    const blue = sample(0.55, 0.5)
    expect(Math.min(...white)).toBeGreaterThan(100)
    expect(blue[2]).toBeGreaterThan(blue[0] * 4)
    // Compare white lenses at the center, fourth column and outermost
    // column. A flat bank would project the same bright grid to its edge.
    const inner = sample(0.70, 0.5)
    const outer = sample(0.80, 0.5)
    expect(inner[1]).toBeLessThan(white[1] * 0.7)
    expect(outer[1]).toBeLessThan(inner[1] * 0.6)
    // Between lenses the diffuser should still contribute blue spill.
    const spill = sample(0.525, 0.5)
    expect(spill[2]).toBeGreaterThan(25)
    expect(spill[2]).toBeLessThan(white[2] * 0.4)
    expect(spill[2]).toBeGreaterThan(spill[1])
    expect(sample(0, 0.5)).toEqual([0, 0, 0])
    expect(sample(0.999, 0.5)).toEqual([0, 0, 0])
    texture.dispose()
  })

  it('defines a lit sapphire-teal rear water gradient with portable Gaussian arch fill', () => {
    expect(rearWaterShader).toContain('deepNavy')
    expect(rearWaterShader).toContain('midSapphire')
    expect(rearWaterShader).toContain('upperTeal')
    expect(rearWaterShader).toContain('archDepth')
    expect(rearWaterShader).toContain('exp(-dot(d, d))')
    expect(rearWaterShader).not.toContain('pow(p.x')
    expect(rearWaterShader).not.toContain('pow((h -')
  })
})
