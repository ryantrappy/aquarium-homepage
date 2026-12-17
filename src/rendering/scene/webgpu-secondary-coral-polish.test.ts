import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('webgpu secondary coral polish (Lagoon Chalice, Montipora Plate, Hammer SSS, Rose BTA foot)', () => {
  const terraceSource = readFileSync(resolve(__dirname, 'webgpu-terrace.ts'), 'utf8')
  const tissueSource = readFileSync(resolve(__dirname, 'webgpu-coral-tissue.ts'), 'utf8')

  it('grades Lagoon Chalice with fleshy indigo folds, aqua vesicles, and heightened SSS', () => {
    expect(terraceSource).toContain('const fleshyFold = vec3(0.09, 0.17, 0.30)')
    expect(terraceSource).toContain('const vesicleAqua = mix(vec3(0.16, 0.56, 0.78)')
    expect(terraceSource).toContain('sssStrength *= 1.15')
  })

  it('adds pale calcifying growth margins on Montipora, juicier Hammer tip SSS, and warm rose BTA base', () => {
    expect(tissueSource).toContain('const marginSignal = base.r.mul(.38).add(base.g.mul(.62)).add(rim.mul(.26))')
    expect(tissueSource).toContain('const tipGlowTint = mix(vec3(.18, .66, .52), vec3(.78, .72, .22)')
    expect(tissueSource).toContain('vec3(.44, .215, .195)')
  })
})
