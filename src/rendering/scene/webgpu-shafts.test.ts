import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('webgpu linear-HDR dithered light shafts (AQ-86.2)', () => {
  const source = readFileSync(resolve(__dirname, 'webgpu-lighting.ts'), 'utf8')

  it('applies interleaved gradient noise dithering on the native shaft texel grid', () => {
    expect(source).toContain('let jitter = fract(52.9829189')
    expect(source).toContain('(f32(i) + jitter) * stride')
  })

  it('composites filtered volumetric shafts in linear HDR before renderOutput tone mapping', () => {
    expect(source).toContain('const smoothShafts = shafts.sample(')
    expect(source).toContain('renderOutput(vec4(color.add(smoothShafts), 1)')
    expect(source).not.toContain('image.rgb.add(shafts.rgb)')
  })
})
