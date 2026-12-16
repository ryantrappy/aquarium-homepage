import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { computeShaftTargetSize } from './webgpu-lighting'

describe('webgpu linear-HDR dithered light shafts (AQ-86.2)', () => {
  const source = readFileSync(resolve(__dirname, 'webgpu-lighting.ts'), 'utf8')

  it('derives IGN jitter and 4-tap filter offsets from the active shaft target uniform', () => {
    expect(source).toContain('let jitter = fract(52.9829189 * fract(dot(floor(st * shaftSize)')
    expect(source).toContain('(f32(i) + jitter) * stride')
    expect(source).toContain('const shaftTexel = vec2(1.25).div(shaftTargetSize)')
    expect(source).toContain('shaftTargetSize.value.set(target.width, target.height)')
    expect(source).not.toContain('vec2f(720.0, 450.0)')
    expect(source).not.toContain('1.25 / 720')
    expect(source).not.toContain('1.25 / 450')
  })

  it('computes matching RTT dimensions for both 1440x900 laptop and 402x874 portrait viewports', () => {
    const laptopMax = computeShaftTargetSize(2880, 1800)
    expect(laptopMax).toEqual({ scale: 0.25, width: 720, height: 450 })

    const laptopStd = computeShaftTargetSize(2160, 1350)
    expect(laptopStd.width).toBe(720)
    expect(laptopStd.height).toBe(450)

    const phoneMax = computeShaftTargetSize(1206, 2622)
    expect(phoneMax).toEqual({ scale: 0.5, width: 603, height: 1311 })
    // 1.25 texels in UV spans identical physical pixel counts on both axes:
    const xSpanPx = (1.25 / phoneMax.width) * 1206
    const ySpanPx = (1.25 / phoneMax.height) * 2622
    expect(xSpanPx).toBeCloseTo(ySpanPx, 4)
  })

  it('composites filtered volumetric shafts in linear HDR before renderOutput tone mapping', () => {
    expect(source).toContain('const smoothShafts = shafts.sample(')
    expect(source).toContain('renderOutput(vec4(color.add(smoothShafts)')
    expect(source).not.toContain('image.rgb.add(shafts.rgb)')
  })
})
