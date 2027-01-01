import { Bone, Euler } from 'three'
import { expect, it } from 'vitest'
import { bindRowingGait } from './webgpu-rowing'

function swimmer(species = 'banggai-cardinalfish', cruise = .4) {
  const left = new Bone(), right = new Bone()
  left.position.set(.12, .01, -.05)
  right.position.set(-.12, .01, -.05)
  const stroke = bindRowingGait(species, {
    pectoralLeft: left, pectoralRight: right, spineJoints: [], archetype: 'banner_hoverer',
  })!
  const e = new Euler(0, 0, 0, 'ZXY')
  const sweep = () => [-e.setFromQuaternion(left.quaternion).z, e.setFromQuaternion(right.quaternion).z]
  const sample = (frames: number, speed: number, turn = 0, escape = false, perched = false, dt = 1 / 60) => {
    const steering = {
      pectoralLeftFlareRad: .42 * turn, pectoralRightFlareRad: -.42 * turn,
      pectoralLeftPitchRad: Math.max(0, .24 * turn), pectoralRightPitchRad: Math.max(0, -.24 * turn),
    }
    return Array.from({ length: frames }, () => {
      stroke.afterClip!(speed, escape, dt, cruise, perched)
      stroke.advance(dt, steering)
      return sweep()
    })
  }
  return { stroke, sample, sweep }
}

function range(frames: number[][], side: number) {
  const path = frames.map(f => f[side])
  return Math.max(...path) - Math.min(...path)
}

it('alternates short hover strokes, converges at cruise and tucks the blades during a dart', () => {
  const { sample } = swimmer()
  const hover = sample(180, .025).slice(-90)
  expect(hover.some(([l, r]) => l > r + .15)).toBe(true)
  expect(hover.some(([l, r]) => r > l + .15)).toBe(true)
  const cruise = sample(180, .4).slice(-60)
  expect(range(cruise, 0)).toBeGreaterThan(1.5 * range(hover, 0))
  expect(cruise.every(([l, r]) => Math.abs(l - r) < .001)).toBe(true)
  const escape = sample(90, .8, 0, true).slice(-45)
  expect(range(escape, 0)).toBeLessThan(.16)
  expect(range(sample(120, .4).slice(-60), 0)).toBeGreaterThan(.60)
})

it.each([1, -1])('braces the inside fin without stopping the outside stroke on turn %i', turn => {
  const { sample } = swimmer()
  const inside = turn > 0 ? 0 : 1
  const pivot = sample(160, .28, turn).slice(-90)
  expect(range(pivot, inside)).toBeLessThan(.13)
  expect(range(pivot, 1 - inside)).toBeGreaterThan(.5)
  expect(pivot.every(f => f[inside] > .5 && f[inside] < .78)).toBe(true)
})

it('catches an abrupt stop with both blades and settles onto the perch only on contact', () => {
  const { sample } = swimmer('longnose-hawkfish')
  sample(30, .4)
  const braking = sample(18, 0)
  expect(braking.some(([l, r]) => Math.min(l, r) > .5)).toBe(true)
  expect(range(sample(120, 0).slice(-60), 0)).toBeGreaterThan(.18)
  const rest = sample(120, 0, 0, false, true).slice(-30)
  expect(range(rest, 0)).toBeLessThan(.00001)
  expect(range(rest, 1)).toBeLessThan(.00001)
  expect(rest[0][0]).toBeCloseTo(.51, 4)
  expect(range(sample(90, .4).slice(-60), 1)).toBeGreaterThan(.55)
})

it('uses individual cruise speeds, ignores stopped steps and clears steering history on seek', () => {
  const a = swimmer('mandarin-dragonet', .35), b = swimmer('mandarin-dragonet', .7)
  expect(a.sample(45, .18)).toEqual(b.sample(45, .36))
  const before = a.sweep()
  a.sample(8, 1.8, 1, true, false, 0)
  expect(a.sweep()).toEqual(before)
  a.sample(75, .12, 1)
  b.sample(21, .93, -1, true)
  a.stroke.seek(2.75)
  b.stroke.seek(2.75)
  expect(a.sweep()).toEqual(b.sweep())
  expect(a.sample(72, .035)).toEqual(b.sample(72, .07))
})

it('leaves incomplete shoulders, unknown species and specialist drives alone', () => {
  const rig = { spineJoints: [], archetype: 'subcarangiform_schooler' as const, pectoralLeft: new Bone() }
  expect(bindRowingGait('royal-gramma', rig)).toBeUndefined()
  for (const id of ['unknown', 'blue-tang', 'yellow-tang', 'flagtail-grouper', 'ocellaris-clownfish']) {
    expect(bindRowingGait(id, { ...rig, pectoralRight: new Bone() })).toBeUndefined()
  }
})
