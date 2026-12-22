import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DataTexture, MeshStandardNodeMaterial } from 'three/webgpu'
import { float, vec3 } from 'three/tsl'
import { shadeCoralTissue } from './webgpu-coral-tissue'

describe('webgpu secondary coral polish (AQ-70.11.8)', () => {
  const clamSource = readFileSync(resolve(__dirname, 'webgpu-clam.ts'), 'utf8')
  const terraceSource = readFileSync(resolve(__dirname, 'webgpu-terrace.ts'), 'utf8')
  const tissueSource = readFileSync(resolve(__dirname, 'webgpu-coral-tissue.ts'), 'utf8')

  it('lifts Tridacna outer shell flutes to sunlit ivory scutes and enriches electric-turquoise mantle filigree', () => {
    expect(clamSource).toContain('const verticalRib = p.x.mul(22.0)')
    expect(clamSource).toContain('const scuteIvory = vec3(0.99, 0.95, 0.85)')
    expect(clamSource).toContain('const electricTurquoise = vec3(0.04, 0.80, 0.92)')
    expect(clamSource).toContain('const bandBlend = mix(float(0.66), float(0.46), spotHighlight)')
  })

  it('grades Lagoon Chalice with deep indigo valleys, glossy teal flesh, and glowing mint/gold corallite eyes', () => {
    expect(terraceSource).toContain('const fleshyFold = vec3(0.045, 0.11, 0.24)')
    expect(terraceSource).toContain('const oralEye = mix(vec3(0.38, 0.92, 0.56), vec3(0.96, 0.72, 0.20), mask.b)')
    expect(terraceSource).toContain('sssStrength *= 1.35')
  })

  it('grades Hammer coral as emerald-jade translucent crescents, Montipora as burgundy-terracotta with ivory rim, Cushion with deep polyp valleys, and Zoanthids with colony morphs', () => {
    expect(tissueSource).toContain('const hammerRim = mix(vec3(.06, .58, .44), vec3(.18, .72, .38), seed)')
    expect(tissueSource).toContain('const tipGlowTint = mix(vec3(.12, .76, .54), vec3(.48, .82, .26)')
    expect(tissueSource).toContain('const velvetBase = base.mul(vec3(0.88, 0.34, 0.30))')
    expect(tissueSource).toContain('const deepValley = mix(vec3(.028, .115, .036)')
    expect(tissueSource).toContain('const morphFringe = mix(vec3(.92, .38, .08), vec3(.86, .68, .12), morph)')
    expect(tissueSource).toContain('vec3(.44, .215, .195)')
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
