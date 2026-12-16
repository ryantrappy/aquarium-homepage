import { describe, expect, it } from 'vitest'
import { PointsMaterial } from 'three/webgpu'
import { createParticleSprite } from './underwater-optics'
import {
  createWebGPUParticleMaterial,
  detectWebGPUParticleKind,
  evaluateBubbleDecompressionScale,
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

  it('builds analytical TSL PointsNodeMaterials with per-instance scale, color, and opacity nodes', () => {
    const bubbleStyle = new PointsMaterial({ size: 0.06, opacity: 0.6, map: createParticleSprite('bubble') })
    const moteStyle = new PointsMaterial({ size: 0.03, opacity: 0.25, map: createParticleSprite('mote') })

    const bubbleMat = createWebGPUParticleMaterial(bubbleStyle)
    const moteMat = createWebGPUParticleMaterial(moteStyle)

    expect(bubbleMat.positionNode).toBeDefined()
    expect(bubbleMat.scaleNode).toBeDefined()
    expect(bubbleMat.colorNode).toBeDefined()
    expect(bubbleMat.opacityNode).toBeDefined()
    expect(bubbleMat.transparent).toBe(true)
    expect(bubbleMat.depthWrite).toBe(false)

    expect(moteMat.positionNode).toBeDefined()
    expect(moteMat.scaleNode).toBeDefined()
    expect(moteMat.colorNode).toBeDefined()
    expect(moteMat.opacityNode).toBeDefined()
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
})
