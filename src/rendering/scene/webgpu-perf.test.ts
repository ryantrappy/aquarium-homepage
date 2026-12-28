import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { freezeStaticMatrixSubtree } from './aquarium'
import { shouldUseWebGPUMSAA } from './webgpu'
import {
  WEBGPU_FISH_SHADOW_SLOTS,
  selectWebGPUFishShadowCasters,
  selectWebGPUFishShadowCastersInto,
  type WebGPUFishShadowCaster,
} from './webgpu-sand'
import { WEBGPU_SHAFT_RAYMARCH_STEPS } from './webgpu-lighting'

describe('AQ-182 WebGPU performance optimizations', () => {
  it('disables 4x MSAA on Retina WebGPU displays while keeping MSAA on 1x displays', () => {
    expect(shouldUseWebGPUMSAA(1)).toBe(true)
    expect(shouldUseWebGPUMSAA(1.25)).toBe(true)
    expect(shouldUseWebGPUMSAA(1.5)).toBe(false)
    expect(shouldUseWebGPUMSAA(2)).toBe(false)
    expect(shouldUseWebGPUMSAA(3)).toBe(false)
    expect(shouldUseWebGPUMSAA(Number.NaN)).toBe(true)
  })

  it('freezes static subtree matrices after composing current world transforms', () => {
    const root = new THREE.Group()
    root.position.set(1, 2, 3)
    const child = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    child.position.set(0.5, -0.25, 1)
    root.add(child)

    freezeStaticMatrixSubtree(root)
    expect(root.matrixAutoUpdate).toBe(false)
    expect(child.matrixAutoUpdate).toBe(false)
    const worldPos = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld)
    expect(worldPos.x).toBeCloseTo(1.5, 6)
    expect(worldPos.y).toBeCloseTo(1.75, 6)
    expect(worldPos.z).toBeCloseTo(4.0, 6)

    // Subsequent layout updates re-compose cleanly before freezing again.
    root.position.set(-2, 0, 1)
    freezeStaticMatrixSubtree(root)
    worldPos.setFromMatrixPosition(child.matrixWorld)
    expect(worldPos.x).toBeCloseTo(-1.5, 6)
    expect(worldPos.y).toBeCloseTo(-0.25, 6)
    expect(worldPos.z).toBeCloseTo(2.0, 6)
  })

  it('reuses a scratch array for fish shadow caster selection with identical ordering', () => {
    const casters: WebGPUFishShadowCaster[] = Array.from({ length: 18 }, (_, i) => ({
      id: `fish-${String(18 - i).padStart(2, '0')}`,
      x: i * 0.1,
      y: 0.2,
      z: -0.3,
      radius: i % 5 === 0 ? 0.001 : 0.06 + (i % 4) * 0.03,
    }))
    const scratch: WebGPUFishShadowCaster[] = []
    const out = selectWebGPUFishShadowCastersInto(casters, scratch, WEBGPU_FISH_SHADOW_SLOTS)
    expect(out).toBe(scratch)
    expect(out).toEqual(selectWebGPUFishShadowCasters(casters, WEBGPU_FISH_SHADOW_SLOTS))
  })

  it('retains shaft early-skip, single 3D visibility fetch, and depth-optics open-water early-out', () => {
    const lightingSource = readFileSync(resolve(__dirname, 'webgpu-lighting.ts'), 'utf8')
    const surfacesSource = readFileSync(resolve(__dirname, 'webgpu-surfaces.ts'), 'utf8')
    const causticsSource = readFileSync(resolve(__dirname, 'webgpu-caustics.ts'), 'utf8')
    const depthOpticsSource = readFileSync(resolve(__dirname, 'webgpu-depth-optics.ts'), 'utf8')

    expect(WEBGPU_SHAFT_RAYMARCH_STEPS).toBeGreaterThanOrEqual(12)
    expect(WEBGPU_SHAFT_RAYMARCH_STEPS).toBeLessThanOrEqual(16)
    expect(lightingSource).toContain('if (panel <= 0.001) { continue; }')
    expect(lightingSource).toContain('if (fade <= 0.001) { continue; }')
    expect(surfacesSource.match(/texture3D\(grid,/g)).toHaveLength(1)
    expect(surfacesSource).toContain('visibilitySample = visibility')
    expect(surfacesSource).toContain('applyWebGPUCaustics(inputs, light, up, photoperiod, gatedFluorescence, visibilitySample, flank)')
    expect(causticsSource).toContain('evaluateCausticMono(green, accent)')
    expect(depthOpticsSource).toContain('If(centerDist.lessThan(13.4)')
    expect(depthOpticsSource).toContain('textureLoad(depth')
  })
})
