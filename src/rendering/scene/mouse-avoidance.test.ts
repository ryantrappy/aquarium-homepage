import { describe, expect, it } from 'vitest'
import { advanceMouseDodges, mouseApproach } from './mouse-avoidance'

const body = { x: 250, y: 170, width: 100, height: 60 }
const left = { x: 190, y: 200, time: 50 }

describe('mouse approaches', () => {
  it('responds to movement toward the visible fish in screen coordinates', () => {
    expect(mouseApproach({ ...left, x: 140 }, left, body)).toMatchObject({ x: 1, strength: 1 })
    expect(mouseApproach({ ...left, x: 450 }, { ...left, x: 400 }, body)?.x).toBe(-1)
    expect(mouseApproach({ ...left, x: 300, y: 40 }, { ...left, x: 300, y: 100 }, body)?.y).toBe(-1)
    expect(mouseApproach({ ...left, x: 300, y: 340 }, { ...left, x: 300, y: 260 }, body)?.y).toBe(1)
  })

  it('ignores direct aim, distant, stale, stationary, passing and departing pointers', () => {
    for (const x of [250, 300, 110]) expect(mouseApproach({ ...left, x: 0 }, { ...left, x }, body)).toBeUndefined()
    expect(mouseApproach({ ...left, x: 140 }, { ...left, time: 500 }, body)).toBeUndefined()
    for (const from of [left, { ...left, y: 260 }, { ...left, x: 220 }]) {
      expect(mouseApproach(from, left, body)).toBeUndefined()
    }
  })

  it('fades the stroke and leaves time to catch up before another can begin', () => {
    const dodge = mouseApproach({ ...left, x: 140 }, left, body)!
    const active = new Map([['fish', dodge]])
    advanceMouseDodges(active, .36)
    expect(dodge.strength).toBeCloseTo(.5)
    advanceMouseDodges(active, .14)
    expect(dodge.strength).toBe(0)
    expect(active.has('fish')).toBe(true)
    advanceMouseDodges(active, .8)
    expect(active.size).toBe(0)
  })
})
