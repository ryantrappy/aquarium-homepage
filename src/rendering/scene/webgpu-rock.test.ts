import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  WEBGPU_ROCK_SHADOW_FLOOR,
  WEBGPU_ROCK_UNDERSIDE_BOUNCE,
  evaluateWebGPURockTone,
} from './webgpu-rock'

describe('webgpu coralline limestone live rock shading', () => {
  const rockSource = readFileSync(resolve(__dirname, 'webgpu-rock.ts'), 'utf8')
  const surfaceSource = readFileSync(resolve(__dirname, 'webgpu-surfaces.ts'), 'utf8')

  it('replaces dark rusty brown rock channels with porous calcareous limestone and plum-violet coralline', () => {
    expect(WEBGPU_ROCK_SHADOW_FLOOR).toBeGreaterThanOrEqual(0.08)
    const [cr, cg, cb] = evaluateWebGPURockTone(0.35, 1, 0)
    // Coralline encrustation reads plum-violet/magenta (blue & red dominate green).
    expect(cb).toBeGreaterThan(cg * 1.8)
    expect(cr).toBeGreaterThan(cg * 1.8)

    // Deep crevices keep a lifted non-crushed calcareous tone rather than near-zero charcoal mud.
    const [dr, dg, db] = evaluateWebGPURockTone(0.02, 0, 1)
    expect(Math.min(dr, dg, db)).toBeGreaterThan(0.04)

    expect(rockSource).not.toContain('vec3f(1.18,0.58,0.33)')
    expect(rockSource).not.toContain('vec3f(2.22,1.31,0.55)')
  })

  it('uses cool cyan-aqua aragonite sand bounce instead of muddy brown on rock overhangs', () => {
    const [br, bg, bb] = WEBGPU_ROCK_UNDERSIDE_BOUNCE
    expect(bb).toBeGreaterThan(bg)
    expect(bg).toBeGreaterThan(br)
    expect(surfaceSource).toContain('WEBGPU_ROCK_UNDERSIDE_BOUNCE')
    expect(surfaceSource).not.toContain('vec3(.28, .19, .11)')
  })
})
