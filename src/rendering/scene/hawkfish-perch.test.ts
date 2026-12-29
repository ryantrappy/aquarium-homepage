import { describe, expect, it } from 'vitest'
import {
  LONGNOSE_HAWKFISH_SPECIES_ID,
  createHawkfishPerchController,
  resolveHawkfishPerchSites,
} from './hawkfish-perch'
import type { AxisAlignedBox } from '../../simulation/habitat-navigation'

const WIDE_BOUNDS: AxisAlignedBox = { min: { x: -4.0, y: -2.25, z: -4.6 }, max: { x: 4.0, y: 2.35, z: 2.8 } }
const NARROW_BOUNDS: AxisAlignedBox = { min: { x: -1.45, y: -2.25, z: -4.6 }, max: { x: 1.45, y: 2.35, z: 1.15 } }

describe('hawkfish-perch (AQ-196)', () => {
  it('resolves elevated coral-crest perches inside water bounds for both laptop and phone viewports', () => {
    for (const [bounds, narrow] of [[WIDE_BOUNDS, false], [NARROW_BOUNDS, true]] as const) {
      const sites = resolveHawkfishPerchSites(narrow, bounds)
      expect(sites.length).toBeGreaterThanOrEqual(4)
      for (const site of sites) {
        expect(site.position.x).toBeGreaterThan(bounds.min.x)
        expect(site.position.x).toBeLessThan(bounds.max.x)
        expect(site.position.y).toBeGreaterThan(bounds.min.y + 0.3)
        expect(site.position.y).toBeLessThan(bounds.max.y)
      }
    }
  })

  it('holds alert head-up coral perch and executes crisp parabolic hops between coral crests', () => {
    const ctrl = createHawkfishPerchController()
    const sites = ctrl.syncHawks(['hawk-1'], false, WIDE_BOUNDS)
    const startSite = sites[0]!
    const actors = [
      { id: 'hawk-1', speciesId: LONGNOSE_HAWKFISH_SPECIES_ID, position: { ...startSite.position }, yaw: startSite.lookoutYaw, speed: 0, stopped: false, startled: false },
    ]

    const perched = ctrl.step(0.05, actors, { paused: false, reducedMotion: false }).get('hawk-1')!
    expect(perched.phase).toBe('perched')
    expect(perched.pitch).toBeLessThan(-0.1)
    expect(perched.speed).toBe(0)

    const visitedPerches = new Set<string>([perched.perchId])
    let sawHop = false
    for (let i = 0; i < 240; i++) {
      const pose = ctrl.step(0.05, actors, { paused: false, reducedMotion: false }).get('hawk-1')!
      if (pose.phase === 'hop') {
        sawHop = true
        expect(pose.speed).toBeGreaterThan(0.1)
      }
      visitedPerches.add(pose.perchId)
    }

    expect(sawHop).toBe(true)
    expect(visitedPerches.size).toBeGreaterThanOrEqual(2)
    ctrl.dispose()
  })

  it('flushes on glass tap, freezes on Pause, and holds calm perch under prefers-reduced-motion', () => {
    const ctrl = createHawkfishPerchController()
    const sites = ctrl.syncHawks(['hawk-1'], false, WIDE_BOUNDS)
    const actors = [
      { id: 'hawk-1', speciesId: LONGNOSE_HAWKFISH_SPECIES_ID, position: { ...sites[0]!.position }, yaw: sites[0]!.lookoutYaw, speed: 0, stopped: false, startled: false },
    ]

    const p1 = ctrl.step(0, actors, { paused: true, reducedMotion: false }).get('hawk-1')!
    const p2 = ctrl.step(1.0, actors, { paused: true, reducedMotion: false }).get('hawk-1')!
    expect(p2.position).toEqual(p1.position)
    expect(p2.phase).toBe('perched')

    ctrl.notifyGlassTap({ ...sites[0]!.position })
    const hopped = ctrl.step(0.1, actors, { paused: false, reducedMotion: false }).get('hawk-1')!
    expect(hopped.phase).toBe('hop')

    const reduced = ctrl.step(0.1, actors, { paused: false, reducedMotion: true }).get('hawk-1')!
    expect(reduced.phase).toBe('perched')
    expect(reduced.speed).toBe(0)
    ctrl.dispose()
  })
})
