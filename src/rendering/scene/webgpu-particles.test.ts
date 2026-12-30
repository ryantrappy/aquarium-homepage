import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PointsMaterial } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { createParticleSprite } from './underwater-optics'
import {
  createWebGPUParticleMaterial,
  createWebGPUPlumeParticleMaterial,
  detectWebGPUParticleKind,
  evaluateBubbleDecompressionScale,
  evaluateBubbleOpacityScale,
  evaluateNocturnalBioluminescencePulse,
} from './webgpu-particles'

describe('webgpu-particles (AQ-43.1)', () => {
  it('distinguishes bubble ring sprites from solid mote disc sprites via DataTexture center alpha', () => {
    const bubbleStyle = new PointsMaterial({ size: 0.06, opacity: 0.6, map: createParticleSprite('bubble') })
    const moteStyle = new PointsMaterial({ size: 0.02, opacity: 0.2, map: createParticleSprite('mote') })
    const fallbackLarge = new PointsMaterial({ size: 0.06, opacity: 0.6 })
    const fallbackSmall = new PointsMaterial({ size: 0.02, opacity: 0.2 })

    expect(detectWebGPUParticleKind(bubbleStyle)).toBe('bubble')
    expect(detectWebGPUParticleKind(moteStyle)).toBe('mote')
    expect(detectWebGPUParticleKind(fallbackLarge)).toBe('bubble')
    expect(detectWebGPUParticleKind(fallbackSmall)).toBe('mote')
  })

  it('builds analytical TSL PointsNodeMaterials and honors style.opacity including zero opacity', () => {
    const bubbleStyle = new PointsMaterial({ size: 0.06, opacity: 0.6, map: createParticleSprite('bubble') })
    const zeroBubbleStyle = new PointsMaterial({ size: 0.06, opacity: 0, map: createParticleSprite('bubble') })
    const moteStyle = new PointsMaterial({ size: 0.03, opacity: 0.25, map: createParticleSprite('mote') })

    const bubbleMat = createWebGPUParticleMaterial(bubbleStyle)
    const zeroBubbleMat = createWebGPUParticleMaterial(zeroBubbleStyle)
    const moteMat = createWebGPUParticleMaterial(moteStyle)

    expect(bubbleMat.positionNode).toBeDefined()
    expect(bubbleMat.scaleNode).toBeDefined()
    expect(bubbleMat.colorNode).toBeDefined()
    expect(bubbleMat.opacityNode).toBeDefined()
    expect(bubbleMat.transparent).toBe(true)
    expect(bubbleMat.depthWrite).toBe(false)

    // Zero style.opacity produces exact 0 scale and constant float(0) opacityNode.
    expect(evaluateBubbleOpacityScale(0)).toBe(0)
    expect(evaluateBubbleOpacityScale(-0.2)).toBe(0)
    expect(evaluateBubbleOpacityScale(Number.NaN)).toBe(0)
    expect(evaluateBubbleOpacityScale(0.6)).toBeCloseTo(1, 6)
    expect(evaluateBubbleOpacityScale(0.3)).toBeCloseTo(0.5, 6)
    expect(zeroBubbleMat.opacity).toBe(0)
    expect((zeroBubbleMat.opacityNode as { value?: number })?.value).toBe(0)

    expect(moteMat.positionNode).toBeDefined()
    expect(moteMat.scaleNode).toBeDefined()
    expect(moteMat.colorNode).toBeDefined()
    expect(moteMat.opacityNode).toBeDefined()
  })

  it('squares signed LED offsets with multiplication instead of pow(2) for portable WGSL', () => {
    const source = readFileSync(resolve(__dirname, 'webgpu-particles.ts'), 'utf8')
    expect(source).toContain('dxLeft.mul(dxLeft)')
    expect(source).toContain('dxCenter.mul(dxCenter)')
    expect(source).toContain('dxRight.mul(dxRight)')
    expect(source).not.toContain('.pow(2)')
  })

  it('scales bubbles smoothly with hydrostatic decompression as they rise', () => {
    const bottom = evaluateBubbleDecompressionScale(0.5, -2.5)
    const mid = evaluateBubbleDecompressionScale(0.5, 0.15)
    const top = evaluateBubbleDecompressionScale(0.5, 2.8)

    expect(bottom).toBeLessThan(mid)
    expect(mid).toBeLessThan(top)
    expect(evaluateBubbleDecompressionScale(0, 0)).toBeLessThan(evaluateBubbleDecompressionScale(1, 0))
    expect(evaluateBubbleDecompressionScale(Number.NaN, 0)).toBe(1)
  })

  it('builds analytical TSL PointsNodeMaterials for WebGPU powerhead discharge micro-bubbles and motes (AQ-172)', () => {
    const bubbleStyle = new PointsMaterial({ size: 0.032, opacity: 0.72, map: createParticleSprite('bubble') })
    const moteStyle = new PointsMaterial({ size: 0.026, opacity: 0.44, map: createParticleSprite('mote') })

    const plumeBubbleMat = createWebGPUPlumeParticleMaterial(bubbleStyle, 'plume-bubble')
    const plumeMoteMat = createWebGPUPlumeParticleMaterial(moteStyle, 'plume-mote')

    for (const mat of [plumeBubbleMat, plumeMoteMat]) {
      expect(mat.positionNode).toBeDefined()
      expect(mat.scaleNode).toBeDefined()
      expect(mat.colorNode).toBeDefined()
      expect(mat.opacityNode).toBeDefined()
      expect(mat.transparent).toBe(true)
      expect(mat.depthWrite).toBe(false)
    }
  })

  it('activates staggered nocturnal bioluminescent plankton pulses on Actinic Night while staying zero in Daylight (AQ-235)', () => {
    expect(evaluateNocturnalBioluminescencePulse(0.4, 12.5, 0)).toBe(0)
    expect(evaluateNocturnalBioluminescencePulse(0.4, 12.5, 0.1)).toBe(0)
    expect(evaluateNocturnalBioluminescencePulse(Number.NaN, 12.5, 1)).toBe(0)

    const samples = Array.from({ length: 12 }, (_, i) =>
      evaluateNocturnalBioluminescencePulse(i / 12, 4.2, 1.0),
    )
    expect(Math.min(...samples)).toBeGreaterThanOrEqual(0.18)
    expect(Math.max(...samples)).toBeLessThanOrEqual(1.0)
    // Staggered phases ensure not all motes flash in lockstep
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.25)

    const moteStyle = new PointsMaterial({ size: 0.03, opacity: 0.34, map: createParticleSprite('mote') })
    const bubbleStyle = new PointsMaterial({ size: 0.06, opacity: 0.6, map: createParticleSprite('bubble') })
    const nocturnalOpts = { fluorescenceGain: uniform(1), timeNode: uniform(3.5) }
    const bioMoteMat = createWebGPUParticleMaterial(moteStyle, 'mote', undefined, nocturnalOpts)
    const bioBubbleMat = createWebGPUParticleMaterial(bubbleStyle, 'bubble', undefined, nocturnalOpts)
    expect(bioMoteMat.scaleNode).toBeDefined()
    expect(bioMoteMat.colorNode).toBeDefined()
    expect(bioMoteMat.opacityNode).toBeDefined()
    expect(bioBubbleMat.colorNode).toBeDefined()
  })
})
