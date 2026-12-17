import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { WEBGPU_CAUSTIC_SAND_SCALE } from './webgpu-caustics'

describe('webgpu sand caustics, organic rock apron, and softened front sand edge', () => {
  const sandSource = readFileSync(resolve(__dirname, 'webgpu-sand.ts'), 'utf8')
  const surfaceSource = readFileSync(resolve(__dirname, 'webgpu-surfaces.ts'), 'utf8')

  it('tightens sand caustic spatial frequency closer to the reef guide target', () => {
    expect(WEBGPU_CAUSTIC_SAND_SCALE).toBeGreaterThanOrEqual(6.2)
  })

  it('modulates rock contact footprints with organic apron noise instead of an unmodulated oval puddle', () => {
    expect(sandSource).toContain('const apronNoise = p.x.mul(3.4).sin()')
    expect(sandSource).toContain('smoothstep(0.58, 1.24, radius).mul(0.36).add(0.64)')
    expect(sandSource).not.toContain('smoothstep(0.55, 1.55, radius).mul(0.56).add(0.44)')
  })

  it('softens the front sandEdge cross-section into warm compacted aragonite without a dark bezel bar', () => {
    expect(surfaceSource).toContain("rgb('#726c62')")
    expect(surfaceSource).not.toContain("rgb('#262936')")
  })
})
