import { describe, expect, it } from 'vitest'
import {
  CUPID_EARTHEATER_SIFT_DIP_PITCH_RAD,
  DWARF_CICHLID_LEAF_INSPECT_PITCH_RAD,
  FLAG_CICHLID_CANOPY_POISE_PITCH_RAD,
  HOCKEYSTICK_FAST_SWIM_PITCH_RAD,
  HOCKEYSTICK_OBLIQUE_HOVER_PITCH_RAD,
  TWIG_CATFISH_BRANCH_CLING_PITCH_RAD,
  TWIG_CATFISH_GLIDE_PITCH_RAD,
  createRioNegroSandSiftController,
  evaluateRioNegroPosturePitchRad,
} from './rio-negro-behaviors'

describe('rio-negro-behaviors (AQ-216)', () => {
  it('applies ~42-deg head-up oblique hover pitch to Hockeystick pencilfish and relaxes slightly on darts', () => {
    const hoverPitch = evaluateRioNegroPosturePitchRad('hockeystick-pencilfish', 0.04, 0.27, 0)
    expect(hoverPitch).toBeCloseTo(HOCKEYSTICK_OBLIQUE_HOVER_PITCH_RAD, 2)
    expect(hoverPitch).toBeLessThan(-0.68) // Negative = nose up in Three.js YXZ

    const dartPitch = evaluateRioNegroPosturePitchRad('hockeystick-pencilfish', 0.40, 0.27, 0)
    expect(dartPitch).toBeCloseTo(HOCKEYSTICK_FAST_SWIM_PITCH_RAD, 2)
    expect(dartPitch).toBeGreaterThan(hoverPitch)

    // Flag cichlid holds a gentle canopy poise (~11 deg head-up) while calm
    const flagPitch = evaluateRioNegroPosturePitchRad('flag-cichlid', 0.05, 0.66, 0)
    expect(flagPitch).toBeCloseTo(FLAG_CICHLID_CANOPY_POISE_PITCH_RAD, 2)

    // Natterer's twig catfish clings at ~30 deg diagonal branch angle when calm and relaxes during glides (AQ-218)
    const twigCling = evaluateRioNegroPosturePitchRad('natterers-twig-catfish', 0.04, 0.78, 0)
    expect(twigCling).toBeCloseTo(TWIG_CATFISH_BRANCH_CLING_PITCH_RAD, 2)
    const twigGlide = evaluateRioNegroPosturePitchRad('natterers-twig-catfish', 0.62, 0.78, 0)
    expect(twigGlide).toBeCloseTo(TWIG_CATFISH_GLIDE_PITCH_RAD, 2)

    // Dwarf cichlids tilt gently nose-down while inspecting leaf-litter margins
    const checkerInspect = evaluateRioNegroPosturePitchRad('checkerboard-cichlid', 0.03, 0.33, 1.3)
    const apistoInspect = evaluateRioNegroPosturePitchRad('rio-negro-dwarf-cichlid', 0.03, 0.30, 1.3)
    expect(checkerInspect).toBeGreaterThan(0)
    expect(checkerInspect).toBeLessThanOrEqual(DWARF_CICHLID_LEAF_INSPECT_PITCH_RAD + 1e-4)
    expect(apistoInspect).toBeGreaterThan(0)
  })

  it('cycles Cupid eartheater through snout-down quartz sand-sifting dips and emits micro-puffs that settle cleanly', () => {
    const controller = createRioNegroSandSiftController()
    const actor = {
      id: 'cupid-1',
      speciesId: 'cupid-eartheater' as const,
      x: 0.2,
      y: -2.15,
      z: -1.1,
      yaw: 0.4,
      speed: 0.12,
      renderLength: 0.57,
      sandY: -2.55,
    }

    let sawDip = false
    let sawWinnow = false
    let maxDipPitch = 0
    let maxActiveParticles = 0

    for (let step = 0; step < 160; step++) {
      const overrides = controller.step(0.08, [actor], {
        paused: false,
        reducedMotion: false,
        elapsedSeconds: step * 0.08,
      })
      const ov = overrides.get('cupid-1')
      if (ov?.phase === 'dip') {
        sawDip = true
        maxDipPitch = Math.max(maxDipPitch, ov.pitchOffsetRad)
      }
      if (ov?.phase === 'winnow') sawWinnow = true
      const active = controller.getSandPuffParticles().filter(p => p.active).length
      maxActiveParticles = Math.max(maxActiveParticles, active)
    }

    expect(sawDip).toBe(true)
    expect(sawWinnow).toBe(true)
    expect(maxDipPitch).toBeGreaterThan(CUPID_EARTHEATER_SIFT_DIP_PITCH_RAD * 0.8)
    expect(maxActiveParticles).toBeGreaterThanOrEqual(11)

    // Reset clears all active particles cleanly on habitat switch
    controller.reset()
    expect(controller.getSandPuffParticles().every(p => !p.active)).toBe(true)
  })
})
