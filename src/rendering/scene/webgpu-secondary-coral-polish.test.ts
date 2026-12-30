import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DataTexture, MeshStandardNodeMaterial } from 'three/webgpu'
import { float, vec3, vec4 } from 'three/tsl'
import { shadeCoralTissue } from './webgpu-coral-tissue'
import { shadeChalice } from './webgpu-chalice'
import { createWebGPUCoralPolypUniforms } from './webgpu-motion'

describe('webgpu secondary coral polish (AQ-70.11.8)', () => {
  const clamSource = readFileSync(resolve(__dirname, 'webgpu-clam.ts'), 'utf8')
  const tissueSource = readFileSync(resolve(__dirname, 'webgpu-coral-tissue.ts'), 'utf8')

  it('lifts Tridacna outer shell flutes to sunlit ivory scutes and enriches electric-turquoise mantle filigree', () => {
    expect(clamSource).toContain('const verticalRib = p.x.mul(22.0)')
    expect(clamSource).toContain('const scuteIvory = vec3(0.99, 0.95, 0.85)')
    expect(clamSource).toContain('const electricTurquoise = vec3(0.04, 0.80, 0.92)')
    expect(clamSource).toContain('const bandBlend = mix(float(0.66), float(0.46), spotHighlight)')
  })

  it('adds relief and oral fluorescence on each chalice whorl without rescaling the source normal map', () => {
    const normalMap = new DataTexture()
    const node = new MeshStandardNodeMaterial({ normalMap })
    const originalScale = node.normalScale.set(.72, -.72)
    for (const phase of [.4, .5, .9]) {
      const shaded = shadeChalice(node, vec3(.1, .42, .6), vec4(.25, .5, .2, .3), float(.28 ** 3), float(phase))
      expect(shaded.color.isNode).toBe(true)
      expect(shaded.scattering.isNode).toBe(true)
      expect(shaded.fluorescence.isNode).toBe(true)
      expect(node.normalNode).not.toBeNull()
      expect(node.roughnessNode).not.toBeNull()
      expect(node.normalMap).toBe(normalMap)
      expect(originalScale.toArray()).toEqual([.72, -.72])
    }
    node.dispose()
    normalMap.dispose()
  })

  it.each(['hammer', 'torch'] as const)('keeps %s relief, transmission and live responses on the existing strand material', tissue => {
    const node = new MeshStandardNodeMaterial({ vertexColors: tissue === 'hammer' })
    const map = new DataTexture()
    const response = createWebGPUCoralPolypUniforms()
    const shaded = shadeCoralTissue(node, tissue, map, vec3(1), float(.3), float(.6), response)
    const references = (graph: typeof shaded.emission) => {
      const objects = new Set<unknown>()
      graph.traverse(child => {
        if ('object' in child) objects.add(child.object)
      })
      return objects
    }
    expect(references(shaded.emission).has(response.feedingPuff)).toBe(true)
    expect(references(shaded.fluorescence).has(response.nightFluoro)).toBe(true)
    expect(node.vertexColors).toBe(false)
    expect(node.opacityNode !== null).toBe(tissue === 'hammer')
    expect(node.normalNode).not.toBeNull()
    expect(node.roughnessNode).not.toBeNull()
    expect(node.map).toBeNull()
    node.dispose()
    map.dispose()
  })

  it('grades Montipora with an ivory rim and Cushion with deep valleys', () => {
    expect(tissueSource).toContain('const velvetBase = base.mul(vec3(0.88, 0.34, 0.30))')
    expect(tissueSource).toContain('const deepValley = mix(vec3(.028, .115, .036)')
    expect(tissueSource).toContain('vec3(.44, .215, .195)')
  })

  it('aligns Acanthastrea polar septa with acan-tissue UVs and preserves live feeding/night responses', () => {
    expect(tissueSource).toContain('let angle = atan2(-disc.y, disc.x + 0.00001);')
    const node = new MeshStandardNodeMaterial({ vertexColors: true })
    const map = new DataTexture()
    const response = createWebGPUCoralPolypUniforms()
    const shaded = shadeCoralTissue(node, 'acan', map, vec3(0.6, 0.2, 0.15), float(0.4), float(0.5), response)
    const references = (graph: typeof shaded.emission) => {
      const objects = new Set<unknown>()
      graph.traverse(child => {
        if ('object' in child) objects.add(child.object)
      })
      return objects
    }
    expect(references(shaded.emission).has(response.feedingPuff)).toBe(true)
    expect(references(shaded.fluorescence).has(response.nightFluoro)).toBe(true)
    expect(node.vertexColors).toBe(false)
    expect(node.normalNode).not.toBeNull()
    expect(node.roughnessNode).not.toBeNull()
    expect(shaded.fluorescence.isNode).toBe(true)
    node.dispose()
    map.dispose()
  })

  it('keeps Rose Bubble-Tip Anemone warm peach-ivory tips and live feeding/night responses', () => {
    expect(tissueSource).toContain('const pearl = mix(vec3(1.0, .74, .62), vec3(.98, .86, .70), warm)')
    const node = new MeshStandardNodeMaterial()
    const map = new DataTexture()
    const response = createWebGPUCoralPolypUniforms()
    const shaded = shadeCoralTissue(node, 'bubble', map, vec3(0.6, 0.3, 0.3), float(0.4), float(0.5), response)
    const references = (graph: typeof shaded.emission) => {
      const objects = new Set<unknown>()
      graph.traverse(child => {
        if ('object' in child) objects.add(child.object)
      })
      return objects
    }
    expect(references(shaded.emission).has(response.feedingPuff)).toBe(true)
    expect(references(shaded.fluorescence).has(response.nightFluoro)).toBe(true)
    expect(node.roughnessNode).not.toBeNull()
    expect(shaded.fluorescence.isNode).toBe(true)
    node.dispose()
    map.dispose()
  })

  it('shades the mounted zoanthid pigment once and adds relief without replacing the shared detail map', () => {
    const node = new MeshStandardNodeMaterial({ vertexColors: true })
    const map = new DataTexture()
    const shaded = shadeCoralTissue(node, 'zoanthid', map, vec3(1), float(.3), float(.6))
    expect(node.vertexColors).toBe(false)
    expect(node.normalNode).not.toBeNull()
    expect(node.roughnessNode).not.toBeNull()
    expect(shaded.fluorescence.isNode).toBe(true)
    expect(node.map).toBeNull()
    node.dispose()
    map.dispose()
  })

  it('builds valid TSL color, emission, and roughness nodes for every WebGPU coral tissue shader', () => {
    const map = new DataTexture(new Uint8Array(16), 2, 2)
    for (const tissue of ['hammer', 'acan', 'zoanthid', 'cushion', 'plate', 'torch', 'bubble'] as const) {
      const node = new MeshStandardNodeMaterial()
      const res = shadeCoralTissue(node, tissue, map, vec3(0.6, 0.4, 0.3), float(0.5), float(0.3))
      expect(res.color, tissue).toBeDefined()
      expect(res.emission, tissue).toBeDefined()
      expect(node.roughnessNode, tissue).not.toBeNull()
    }
    map.dispose()
  })
})
