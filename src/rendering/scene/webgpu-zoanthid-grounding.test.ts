import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { evaluateZoanthidSunGate } from './webgpu-coral-tissue'

describe('webgpu vertical-wall zoanthid patch grounding', () => {
  const tissueSource = readFileSync(resolve(__dirname, 'webgpu-coral-tissue.ts'), 'utf8')

  it('sun-gates zoanthid fluorescence and stalk bounce on shadowed vertical rock faces while preserving baked sky exposure', () => {
    const shadedWall = evaluateZoanthidSunGate(-0.2)
    const verticalWall = evaluateZoanthidSunGate(0.0)
    const sunlitCrest = evaluateZoanthidSunGate(0.6)

    expect(shadedWall).toBeLessThan(0.28)
    expect(verticalWall).toBeLessThan(0.50)
    expect(sunlitCrest).toBe(1)
    expect(sunlitCrest).toBeGreaterThan(shadedWall * 3.5)

    // Remove the un-gated stalk self-emission floor so shaded wall patches integrate into rock.
    expect(tissueSource).not.toContain('column.oneMinus().mul(.62)')
    expect(tissueSource).not.toContain('column.oneMinus().mul(.37)')
    expect(tissueSource).toContain('column.oneMinus().mul(.14).mul(sunGate)')
    expect(tissueSource).toContain('const sunGate = sun.mul(.78).add(.22)')
    // Preserve #96 baked crown sky exposure and corallite grain map.
    expect(tissueSource).toContain("const sky = attribute('exposure', 'float')")
    expect(tissueSource).toContain('corallites(map, .014)')
  })
})
