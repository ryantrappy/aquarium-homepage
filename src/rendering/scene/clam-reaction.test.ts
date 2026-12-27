import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CLAM_REACTION_CONFIG,
  createClamReactionController,
  evaluateClamFlinchCurve,
  evaluateClamRecoveryCurve,
  evaluateClamShadowTrigger,
  resolveClamDemoMode,
  type ClamShadowSwimmer,
  type ClamWorldTarget,
} from './clam-reaction'

const WIDE_CLAM: ClamWorldTarget = { x: 2.985, y: -1.92, z: -0.18, radius: 0.65 }
const NARROW_CLAM: ClamWorldTarget = { x: 0.95, y: -2.4, z: -1.42, radius: 0.21 }

describe('clam-reaction (AQ-173)', () => {
  describe('evaluateClamShadowTrigger overhead cone math', () => {
    it('triggers when a fish passes directly overhead inside the shadow cone', () => {
      const swimmer: ClamShadowSwimmer = { id: 'tang', x: 3.08, y: -0.92, z: -0.13, radius: 0.30 }
      const hit = evaluateClamShadowTrigger(WIDE_CLAM, [swimmer])
      expect(hit.triggered).toBe(true)
      expect(hit.triggeringId).toBe('tang')
      expect(hit.strongestIntensity).toBeGreaterThan(0.5)
      expect(hit.strongestIntensity).toBeLessThanOrEqual(1)
    })

    it('projects shadows along the overhead LED sun vector onto the clam mantle plane', () => {
      // With a tilted sun vector (+0.4, 0.9, 0.2), a fish displaced in +X/+Z above the clam
      // casts its shadow directly onto the clam center, whereas the opposite offset misses.
      const tiltedSun = { x: 0.4, y: 0.9, z: 0.2 }
      const h = 1.8
      const slopeX = tiltedSun.x / tiltedSun.y
      const slopeZ = tiltedSun.z / tiltedSun.y
      const onSunRay: ClamShadowSwimmer = {
        id: 'on-ray',
        x: WIDE_CLAM.x + h * slopeX,
        y: WIDE_CLAM.y + h,
        z: WIDE_CLAM.z + h * slopeZ,
        radius: 0.22,
      }
      const offSunRay: ClamShadowSwimmer = {
        id: 'off-ray',
        x: WIDE_CLAM.x - h * slopeX - 0.8,
        y: WIDE_CLAM.y + h,
        z: WIDE_CLAM.z - h * slopeZ,
        radius: 0.22,
      }
      expect(evaluateClamShadowTrigger(WIDE_CLAM, [onSunRay], { sunDirection: tiltedSun }).triggered).toBe(true)
      expect(evaluateClamShadowTrigger(WIDE_CLAM, [offSunRay], { sunDirection: tiltedSun }).triggered).toBe(false)
    })

    it('ignores fish outside horizontal cone, below the mantle, too high overhead, or with invalid bounds', () => {
      const cases: ClamShadowSwimmer[] = [
        { id: 'far-left', x: -1.5, y: -0.8, z: -0.18, radius: 0.30 },
        { id: 'below-mantle', x: WIDE_CLAM.x, y: WIDE_CLAM.y - 0.2, z: WIDE_CLAM.z, radius: 0.30 },
        { id: 'too-high', x: WIDE_CLAM.x, y: WIDE_CLAM.y + 3.5, z: WIDE_CLAM.z, radius: 0.30 },
        { id: 'tiny', x: WIDE_CLAM.x, y: WIDE_CLAM.y + 0.5, z: WIDE_CLAM.z, radius: 0.01 },
        { id: 'nan', x: Number.NaN, y: WIDE_CLAM.y + 0.5, z: WIDE_CLAM.z, radius: 0.30 },
      ]
      expect(evaluateClamShadowTrigger(WIDE_CLAM, cases)).toEqual({ triggered: false, strongestIntensity: 0 })
      expect(evaluateClamShadowTrigger(undefined, [{ x: 0, y: 1, z: 0, radius: 0.3 }])).toEqual({
        triggered: false,
        strongestIntensity: 0,
      })
    })

    it('scales cone footprint proportionally for narrow mobile viewports and picks the strongest caster', () => {
      const distantForNarrow: ClamShadowSwimmer = { id: 'far', x: NARROW_CLAM.x + 0.75, y: NARROW_CLAM.y + 0.6, z: NARROW_CLAM.z, radius: 0.14 }
      expect(evaluateClamShadowTrigger(NARROW_CLAM, [distantForNarrow]).triggered).toBe(false)

      const grazing: ClamShadowSwimmer = { id: 'edge', x: WIDE_CLAM.x + 0.7, y: WIDE_CLAM.y + 1.8, z: WIDE_CLAM.z, radius: 0.22 }
      const centered: ClamShadowSwimmer = { id: 'center', x: WIDE_CLAM.x + 0.05, y: WIDE_CLAM.y + 0.5, z: WIDE_CLAM.z, radius: 0.25 }
      const hit = evaluateClamShadowTrigger(WIDE_CLAM, [grazing, centered])
      expect(hit.triggered).toBe(true)
      expect(hit.triggeringId).toBe('center')
    })
  })

  describe('flinch, hold, recovery curves and cooldown damping', () => {
    it('executes a fast protective flinch (~0.24 s), brief hold (~0.80 s), and smooth monotonic C2 recovery (~4.2 s)', () => {
      expect(evaluateClamFlinchCurve(0)).toBe(0)
      expect(evaluateClamFlinchCurve(0.5)).toBeGreaterThan(0.8) // fast initial snap
      expect(evaluateClamFlinchCurve(1)).toBe(1)

      expect(evaluateClamRecoveryCurve(0)).toBe(1)
      expect(evaluateClamRecoveryCurve(0.5)).toBeCloseTo(0.5, 5)
      expect(evaluateClamRecoveryCurve(1)).toBe(0)

      const ctrl = createClamReactionController()
      expect(ctrl.getSnapshot().phase).toBe('relaxed')
      expect(ctrl.getSnapshot().retract).toBe(0)

      expect(ctrl.triggerShadow()).toBe(true)
      expect(ctrl.getSnapshot().phase).toBe('retracting')
      expect(ctrl.getSnapshot().triggerCount).toBe(1)

      // Mid-flinch (~0.12 s): already strongly retracted (> 0.8)
      const midFlinch = ctrl.step(0.12)
      expect(midFlinch.phase).toBe('retracting')
      expect(midFlinch.retract).toBeGreaterThan(0.8)
      expect(midFlinch.retract).toBeLessThan(1)

      // Finish retract (0.12 s more -> 0.24 s total) -> enters holding at retract = 1
      const enteredHold = ctrl.step(0.12)
      expect(enteredHold.phase).toBe('holding')
      expect(enteredHold.retract).toBe(1)

      // Remains held at retract = 1 through hold window (0.60 s into 0.80 s hold)
      const midHold = ctrl.step(0.30)
      expect(midHold.phase).toBe('holding')
      expect(midHold.retract).toBe(1)
      const lateHold = ctrl.step(0.30)
      expect(lateHold.phase).toBe('holding')
      expect(lateHold.retract).toBe(1)

      // Past 0.80 s hold -> enters recovering and smoothly monotonically decreases from 1 to 0
      let prev = 1
      let enteredRecover = false
      for (let i = 0; i < 45; i++) {
        const snap = ctrl.step(0.1)
        if (snap.phase === 'recovering') enteredRecover = true
        expect(snap.retract).toBeLessThanOrEqual(prev + 1e-6)
        expect(snap.retract).toBeGreaterThanOrEqual(0)
        prev = snap.retract
      }
      expect(enteredRecover).toBe(true)
      const finished = ctrl.getSnapshot()
      expect(finished.phase).toBe('relaxed')
      expect(finished.retract).toBe(0)
      expect(finished.shadowCooldownRemaining).toBeGreaterThan(3.5)
    })

    it('prevents rapid strobing under continuous overhead schooling traffic via recovery lock and cooldown damping', () => {
      const ctrl = createClamReactionController()
      const school: ClamShadowSwimmer[] = [
        { id: 'chromis-1', x: WIDE_CLAM.x + 0.08, y: WIDE_CLAM.y + 0.8, z: WIDE_CLAM.z, radius: 0.20 },
        { id: 'chromis-2', x: WIDE_CLAM.x - 0.12, y: WIDE_CLAM.y + 0.9, z: WIDE_CLAM.z + 0.05, radius: 0.20 },
      ]

      // Simulate 9.0 seconds of continuous overhead school traffic at 60 Hz:
      // Cycle (0.24 + 0.80 + 4.20 = 5.24 s) + cooldown (4.20 s) = 9.44 s minimum re-trigger interval.
      const dt = 1 / 60
      for (let i = 0; i < 9 * 60; i++) {
        ctrl.step(dt, { clamTarget: WIDE_CLAM, swimmers: school })
      }
      expect(ctrl.getSnapshot().triggerCount).toBe(1)
      expect(ctrl.getSnapshot().phase).toBe('relaxed')
      expect(ctrl.getSnapshot().shadowCooldownRemaining).toBeGreaterThan(0)

      // After the cooldown finishes (~0.6 s later), overhead traffic cleanly triggers a second flinch.
      for (let i = 0; i < 45; i++) {
        ctrl.step(dt, { clamTarget: WIDE_CLAM, swimmers: school })
      }
      expect(ctrl.getSnapshot().triggerCount).toBe(2)
      expect(ctrl.getSnapshot().phase === 'retracting' || ctrl.getSnapshot().phase === 'holding').toBe(true)
    })

    it('supports direct tap triggering with anti-strobe damping and smooth re-retraction during late recovery', () => {
      const ctrl = createClamReactionController()
      expect(ctrl.triggerTap()).toBe(true)
      expect(ctrl.getSnapshot().triggerCount).toBe(1)

      // Rapid double-tap during retract/hold is ignored.
      expect(ctrl.triggerTap()).toBe(false)
      ctrl.step(0.24)
      expect(ctrl.getSnapshot().phase).toBe('holding')
      expect(ctrl.triggerTap()).toBe(false)

      // Advance well into recovery (past tapCooldownSec and retract <= 0.65).
      for (let i = 0; i < 35; i++) ctrl.step(0.1)
      const recovering = ctrl.getSnapshot()
      expect(recovering.phase).toBe('recovering')
      expect(recovering.retract).toBeLessThanOrEqual(DEFAULT_CLAM_REACTION_CONFIG.tapRetriggerMaxRetract)
      const beforeReFlinch = recovering.retract

      // Deliberate tap smoothly starts retracting from current retract value without dropping to 0 first.
      expect(ctrl.triggerTap()).toBe(true)
      expect(ctrl.getSnapshot().triggerCount).toBe(2)
      expect(ctrl.getSnapshot().retract).toBeCloseTo(beforeReFlinch, 6)
      const afterStep = ctrl.step(0.06)
      expect(afterStep.retract).toBeGreaterThan(beforeReFlinch)
    })
  })

  describe('Pause and prefers-reduced-motion exact freeze + demo mode', () => {
    it('freezes breathing, flinch progression, cooldowns, and triggers identically during Pause and prefers-reduced-motion', () => {
      const overhead: ClamShadowSwimmer[] = [
        { id: 'tang', x: WIDE_CLAM.x + 0.05, y: WIDE_CLAM.y + 0.6, z: WIDE_CLAM.z, radius: 0.30 },
      ]

      const pauseCtrl = createClamReactionController()
      const reducedCtrl = createClamReactionController()

      // Advance both to an identical active mid-flinch state.
      pauseCtrl.triggerShadow()
      reducedCtrl.triggerShadow()
      const pBefore = pauseCtrl.step(0.10)
      const rBefore = reducedCtrl.step(0.10)
      expect(pBefore).toEqual(rBefore)
      expect(pBefore.breathTime).toBeCloseTo(0.10, 6)
      expect(pBefore.retract).toBeGreaterThan(0.5)

      // Step repeatedly under Pause vs reducedMotion -> exact bit-for-bit identical freeze.
      for (let i = 0; i < 30; i++) {
        const pFrozen = pauseCtrl.step(0.1, { paused: true, clamTarget: WIDE_CLAM, swimmers: overhead })
        const rFrozen = reducedCtrl.step(0.1, { reducedMotion: true, clamTarget: WIDE_CLAM, swimmers: overhead })
        expect(pFrozen).toEqual(pBefore)
        expect(rFrozen).toEqual(rBefore)
        expect(pFrozen).toEqual(rFrozen)
      }

      // Unpausing resumes cleanly from the exact frozen state.
      const resumed = pauseCtrl.step(0.05, { paused: false })
      expect(resumed.breathTime).toBeCloseTo(0.15, 6)
      expect(resumed.retract).toBeGreaterThan(pBefore.retract)
    })

    it('keeps a startup prefers-reduced-motion clam completely still at rest', () => {
      const ctrl = createClamReactionController()
      const overhead: ClamShadowSwimmer[] = [
        { id: 'tang', x: WIDE_CLAM.x, y: WIDE_CLAM.y + 0.5, z: WIDE_CLAM.z, radius: 0.30 },
      ]
      for (let i = 0; i < 60; i++) {
        const snap = ctrl.step(0.1, { reducedMotion: true, clamTarget: WIDE_CLAM, swimmers: overhead })
        expect(snap.retract).toBe(0)
        expect(snap.breathTime).toBe(0)
        expect(snap.phase).toBe('relaxed')
        expect(snap.triggerCount).toBe(0)
      }
    })

    it('parses ?clamDemo=retracted / ?clamDemo=relaxed and holds demo poses steadily', () => {
      expect(resolveClamDemoMode(undefined)).toBeUndefined()
      expect(resolveClamDemoMode('')).toBeUndefined()
      expect(resolveClamDemoMode('?reefQuality=max')).toBeUndefined()
      expect(resolveClamDemoMode('?reefQuality=max&clamDemo=retracted')).toBe('retracted')
      expect(resolveClamDemoMode('?clamDemo=FLINCHED')).toBe('retracted')
      expect(resolveClamDemoMode('?clamDemo=relaxed')).toBe('relaxed')
      expect(resolveClamDemoMode('?clamDemo=open')).toBe('relaxed')
      expect(resolveClamDemoMode('?clamDemo=invalid')).toBeUndefined()

      const ctrl = createClamReactionController()
      ctrl.setDemoMode('retracted')
      const retracted = ctrl.step(0.5, { paused: true })
      expect(retracted.retract).toBe(1)
      expect(retracted.breathTime).toBe(0)
      expect(retracted.demoMode).toBe('retracted')

      ctrl.setDemoMode('relaxed')
      const relaxed = ctrl.step(0.5, {
        clamTarget: WIDE_CLAM,
        swimmers: [{ x: WIDE_CLAM.x, y: WIDE_CLAM.y + 0.5, z: WIDE_CLAM.z, radius: 0.3 }],
      })
      expect(relaxed.retract).toBe(0)
      expect(relaxed.breathTime).toBe(0)
      expect(relaxed.demoMode).toBe('relaxed')
    })
  })
})
