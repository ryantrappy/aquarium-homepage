import { describe, expect, it } from 'vitest'
import {
  PISTOL_BURROW_CYCLE_SECONDS,
  PISTOL_SHRIMP_SPECIES_ID,
  WATCHMAN_GOBY_SPECIES_ID,
  createPistolBurrowMoundMesh,
  createPistolSandPuffVisual,
  createPistolShrimpSymbiosisController,
  isPistolBurrowClearOfFootprints,
  resolvePistolShrimpBurrowSites,
} from './pistol-shrimp-symbiosis'
import { evaluateAragoniteSandWorldY, type RockFootprint } from './aragonite-sand'
import type { AxisAlignedBox } from '../../simulation/habitat-navigation'

const WIDE_BOUNDS: AxisAlignedBox = { min: { x: -4.0, y: -2.25, z: -4.6 }, max: { x: 4.0, y: 2.35, z: 2.8 } }
const NARROW_BOUNDS: AxisAlignedBox = { min: { x: -1.45, y: -2.25, z: -4.6 }, max: { x: 1.45, y: 2.35, z: 1.15 } }

const SAMPLE_FOOTPRINTS: readonly RockFootprint[] = [
  { x: -1.45, z: -0.42, radiusX: 0.72, radiusZ: 0.45 },
  { x: 1.38, z: -0.35, radiusX: 0.78, radiusZ: 0.48 },
]

describe('pistol-shrimp-symbiosis (AQ-195)', () => {
  it('places rock-edge burrow sites cleanly outside rock footprints at both laptop and mobile viewports', () => {
    for (const [bounds, narrow] of [[WIDE_BOUNDS, false], [NARROW_BOUNDS, true]] as const) {
      const sites = resolvePistolShrimpBurrowSites(2, narrow, SAMPLE_FOOTPRINTS, bounds)
      expect(sites).toHaveLength(2)
      for (const site of sites) {
        expect(isPistolBurrowClearOfFootprints(site.x, site.z, SAMPLE_FOOTPRINTS)).toBe(true)
        expect(site.sandY).toBeCloseTo(evaluateAragoniteSandWorldY(site.x, site.z, narrow, SAMPLE_FOOTPRINTS), 5)
        expect(site.x).toBeGreaterThan(bounds.min.x)
        expect(site.x).toBeLessThan(bounds.max.x)
      }
      expect(Math.hypot(sites[0]!.x - sites[1]!.x, sites[0]!.z - sites[1]!.z)).toBeGreaterThanOrEqual(0.4)
    }
  })

  it('cycles through sand bulldozing with settling aragonite sand puffs and coordinates Yellow watchman goby sentinel pairing', () => {
    const ctrl = createPistolShrimpSymbiosisController()
    const sites = ctrl.syncBurrows(['shrimp-1'], false, SAMPLE_FOOTPRINTS, WIDE_BOUNDS)
    const site = sites.get('shrimp-1')!
    expect(site).toBeDefined()

    const sandAt = (x: number, z: number) => evaluateAragoniteSandWorldY(x, z, false, SAMPLE_FOOTPRINTS)
    const actors = [
      { id: 'shrimp-1', speciesId: PISTOL_SHRIMP_SPECIES_ID, position: { x: site.x, y: site.sandY, z: site.z }, yaw: site.facingYaw, speed: 0, stopped: false, startled: false },
      { id: 'goby-1', speciesId: WATCHMAN_GOBY_SPECIES_ID, position: { x: 0, y: site.sandY + 0.08, z: 0.2 }, yaw: 0, speed: 0.1, stopped: false, startled: false },
    ]

    let sawPuffs = false
    const phasesSeen = new Set<string>()
    for (let i = 0; i < Math.ceil(PISTOL_BURROW_CYCLE_SECONDS * 20); i++) {
      const overrides = ctrl.step(0.05, actors, { paused: false, reducedMotion: false, sandHeightAt: sandAt })
      const shrimpPose = overrides.get('shrimp-1')!
      const gobyPose = overrides.get('goby-1')!
      expect(shrimpPose.role).toBe('pistol-shrimp')
      expect(gobyPose.role).toBe('sentinel-goby')
      expect(shrimpPose.pairedWithId).toBe('goby-1')
      expect(gobyPose.pairedWithId).toBe('shrimp-1')
      expect(shrimpPose.position.y).toBeCloseTo(sandAt(shrimpPose.position.x, shrimpPose.position.z), 5)
      expect(gobyPose.position.y).toBeGreaterThan(sandAt(gobyPose.position.x, gobyPose.position.z))
      phasesSeen.add(shrimpPose.phase)
      if (ctrl.getSnapshot().activeSandPuffs > 0) sawPuffs = true
    }

    expect(sawPuffs).toBe(true)
    expect(phasesSeen.has('bulldoze')).toBe(true)
    expect(phasesSeen.has('pause-antenna')).toBe(true)
    expect(phasesSeen.has('retreat')).toBe(true)
    ctrl.dispose()
  })

  it('freezes cleanly on Pause and settles calmly under prefers-reduced-motion', () => {
    const ctrl = createPistolShrimpSymbiosisController()
    const site = ctrl.syncBurrows(['shrimp-1'], false, SAMPLE_FOOTPRINTS, WIDE_BOUNDS).get('shrimp-1')!
    const sandAt = (x: number, z: number) => evaluateAragoniteSandWorldY(x, z, false, SAMPLE_FOOTPRINTS)
    const actors = [
      { id: 'shrimp-1', speciesId: PISTOL_SHRIMP_SPECIES_ID, position: { x: site.x, y: site.sandY, z: site.z }, yaw: site.facingYaw, speed: 0, stopped: false, startled: false },
      { id: 'goby-1', speciesId: WATCHMAN_GOBY_SPECIES_ID, position: { x: 0, y: site.sandY + 0.08, z: 0.2 }, yaw: 0, speed: 0.1, stopped: false, startled: false },
    ]

    const before = ctrl.step(0, actors, { paused: true, reducedMotion: false, sandHeightAt: sandAt }).get('shrimp-1')!
    const afterPause = ctrl.step(0.5, actors, { paused: true, reducedMotion: false, sandHeightAt: sandAt }).get('shrimp-1')!
    expect(afterPause.position).toEqual(before.position)
    expect(afterPause.phase).toBe(before.phase)

    const reduced = ctrl.step(0.5, actors, { paused: false, reducedMotion: true, sandHeightAt: sandAt }).get('shrimp-1')!
    expect(reduced.phase).toBe('pause-antenna')
    expect(reduced.speed).toBe(0)
    ctrl.dispose()
  })

  it('reacts to glass tap and syncs sand puff instanced visual & mound cleanly', () => {
    const ctrl = createPistolShrimpSymbiosisController()
    const site = ctrl.syncBurrows(['shrimp-1'], false, SAMPLE_FOOTPRINTS, WIDE_BOUNDS).get('shrimp-1')!
    const sandAt = (x: number, z: number) => evaluateAragoniteSandWorldY(x, z, false, SAMPLE_FOOTPRINTS)
    const actors = [
      { id: 'shrimp-1', speciesId: PISTOL_SHRIMP_SPECIES_ID, position: { x: site.x, y: site.sandY, z: site.z }, yaw: site.facingYaw, speed: 0, stopped: false, startled: false },
    ]

    ctrl.notifyGlassTap({ x: site.x + 0.1, y: site.sandY, z: site.z })
    const alertPose = ctrl.step(0.1, actors, { paused: false, reducedMotion: false, sandHeightAt: sandAt }).get('shrimp-1')!
    expect(alertPose.phase).toBe('alert')
    expect(alertPose.behaviorState).toBe('retreat')

    const mound = createPistolBurrowMoundMesh()
    expect(mound.children.length).toBeGreaterThanOrEqual(2)

    const puffVisual = createPistolSandPuffVisual()
    puffVisual.sync(ctrl.getSandPuffParticles())
    expect(puffVisual.mesh.count).toBe(0)
    puffVisual.dispose()
    ctrl.dispose()
  })
})
