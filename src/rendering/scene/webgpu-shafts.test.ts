import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  WEBGPU_SHAFT_FILTER_OFFSET_TEXELS,
  computeShaftTargetSize,
  evaluateShaftBayerJitter,
  evaluateWebGPUShaftSampleDensity,
} from './webgpu-lighting'

describe('webgpu linear-HDR dithered light shafts (AQ-86.2)', () => {
  const source = readFileSync(resolve(__dirname, 'webgpu-lighting.ts'), 'utf8')

  it('uses exact 2x2 Bayer strata paired with a +/-0.5-texel bilinear box filter to eliminate diagonal striping', () => {
    expect(WEBGPU_SHAFT_FILTER_OFFSET_TEXELS).toBe(0.5)
    expect(source).toContain('let cell = vec2u(floor(st * shaftSize)) & vec2u(1u);')
    expect(source).toContain('(f32(i) + jitter) * stride')
    expect(source).toContain('const shaftTexel = vec2(WEBGPU_SHAFT_FILTER_OFFSET_TEXELS).div(shaftTargetSize)')
    expect(source).toContain('shaftTargetSize.value.set(target.width, target.height)')
    expect(source).not.toContain('0.06711056')
    expect(source).not.toContain('vec2(1.25).div(shaftTargetSize)')
    expect(source).not.toContain('vec2f(720.0, 450.0)')

    // Every 2x2 block partitions [0, 1) evenly with exact mean 0.5 -> zero variance under +/-0.5 bilinear tent.
    const samples = [
      evaluateShaftBayerJitter(0, 0),
      evaluateShaftBayerJitter(1, 0),
      evaluateShaftBayerJitter(0, 1),
      evaluateShaftBayerJitter(1, 1),
    ]
    expect([...samples].sort((a, b) => a - b)).toEqual([0.125, 0.375, 0.625, 0.875])
    expect(samples.reduce((a, b) => a + b, 0) / 4).toBeCloseTo(0.5, 10)
    // Periodic tiling across arbitrary coordinates:
    expect(evaluateShaftBayerJitter(17, 42)).toBe(evaluateShaftBayerJitter(1, 0))
  })

  it('computes matching RTT dimensions for both 1440x900 laptop and 402x874 portrait viewports', () => {
    const laptopMax = computeShaftTargetSize(2880, 1800)
    expect(laptopMax).toEqual({ scale: 0.25, width: 720, height: 450 })

    const laptopStd = computeShaftTargetSize(2160, 1350)
    expect(laptopStd.width).toBe(720)
    expect(laptopStd.height).toBe(450)

    const phoneMax = computeShaftTargetSize(1206, 2622)
    expect(phoneMax).toEqual({ scale: 0.5, width: 603, height: 1311 })
    const xSpanPx = (WEBGPU_SHAFT_FILTER_OFFSET_TEXELS / phoneMax.width) * 1206
    const ySpanPx = (WEBGPU_SHAFT_FILTER_OFFSET_TEXELS / phoneMax.height) * 2622
    expect(xSpanPx).toBeCloseTo(ySpanPx, 4)
  })

  it('composites filtered volumetric shafts in linear HDR before renderOutput tone mapping', () => {
    expect(source).toContain('const smoothShafts = shafts.sample(')
    expect(source).toContain('renderOutput(vec4(color.add(smoothShafts)')
    expect(source).not.toContain('image.rgb.add(shafts.rgb)')
  })

  it('gates raymarched shaft scatter strictly to LED panel footprints with deep oceanic aqua tint', () => {
    expect(evaluateWebGPUShaftSampleDensity(0, 1)).toBe(0)
    expect(evaluateWebGPUShaftSampleDensity(-0.2, 1)).toBe(0)
    expect(evaluateWebGPUShaftSampleDensity(Number.NaN, 1)).toBe(0)
    expect(evaluateWebGPUShaftSampleDensity(0.8, 0.5)).toBeGreaterThan(0)
    expect(source).not.toContain('0.58 + 5.4*panel')
    expect(source).not.toContain('vec3f(0.38,0.86,1.08)')
    expect(source).toContain('sum += (beam * (${WEBGPU_SHAFT_PANEL_BEAM_GAIN.toFixed(1)} * panel) + ${WEBGPU_SHAFT_PANEL_CORE_GLOW.toFixed(3)} * panel) * fade * stride;')
    expect(source).toContain('vec3f(${WEBGPU_SHAFT_TINT_RGB.map(c => c.toFixed(2)).join(\',\')})')
  })
})
