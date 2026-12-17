import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  WEBGPU_FISH_SHADOW_SLOTS,
  evaluateFishSandShadowFactor,
  selectWebGPUFishShadowCasters,
} from './webgpu-sand'

describe('webgpu wave-coupled fish caustics & analytical sand shadows', () => {
  const causticsSource = readFileSync(resolve(__dirname, 'webgpu-caustics.ts'), 'utf8')
  const fishShadingSource = readFileSync(resolve(__dirname, 'webgpu-fish-shading.ts'), 'utf8')
  const aquariumSource = readFileSync(resolve(__dirname, 'aquarium.ts'), 'utf8')

  it('drives fish dorsal caustics from the wave-coupled caustic field while preserving #98 sand tuning', () => {
    expect(causticsSource).toContain('isSand ? 2.95 : inputs.fish ? 0.96 : 0.85')
    expect(causticsSource).toContain('const effectiveUp = inputs.fish')
    expect(fishShadingSource).not.toContain('shimmerA')
    expect(fishShadingSource).not.toContain('shimmerB')
  })

  it('computes soft height-attenuated fish cast shadows on the sand bed without slot-swap popping', () => {
    expect(WEBGPU_FISH_SHADOW_SLOTS).toBe(12)
    // Never drop a fish shadow on transient label raycast occlusion or hard Y cutoff.
    expect(aquariumSource).not.toContain('!item.visible || item.root.position.y <= -2.1')

    const empty = evaluateFishSandShadowFactor(0, -2.6, 0, [])
    expect(empty).toBe(1)

    // Selection order is invariant across frames and breaks radius ties deterministically by id.
    const crowded = Array.from({ length: 16 }, (_, i) => ({
      id: `fish-${String(15 - i).padStart(2, '0')}`,
      x: i * 0.2,
      y: 0.5,
      z: 0,
      radius: i < 8 ? 0.14 : 0.08,
    }))
    const first = selectWebGPUFishShadowCasters(crowded)
    const reversed = selectWebGPUFishShadowCasters([...crowded].reverse())
    expect(first).toHaveLength(WEBGPU_FISH_SHADOW_SLOTS)
    expect(reversed.map(c => c.id)).toEqual(first.map(c => c.id))

    // A tang swimming above sand casts a subtle soft shadow offset slightly along -sunDir.
    const tang = [{ id: 'tang', x: 1.5, y: 0.4, z: 0.2, radius: 0.28 }]
    const projectedX = 1.5 - (0.4 - -2.6) * (0.1027 / 0.9947)
    const beneath = evaluateFishSandShadowFactor(projectedX, -2.6, 0.0, tang)
    const farAway = evaluateFishSandShadowFactor(-4.0, -2.6, 0.0, tang)
    expect(beneath).toBeLessThan(0.92)
    expect(beneath).toBeGreaterThan(0.45)
    expect(farAway).toBeCloseTo(1, 3)

    // Higher fish cast softer, fainter penumbras than lower fish.
    const lowFish = evaluateFishSandShadowFactor(1.4, -2.6, 0.1, [{ x: 1.5, y: -1.6, z: 0.15, radius: 0.28 }])
    const highFish = evaluateFishSandShadowFactor(1.4, -2.6, 0.1, [{ x: 1.5, y: 2.0, z: 0.15, radius: 0.28 }])
    expect(lowFish).toBeLessThan(highFish)
  })
})
