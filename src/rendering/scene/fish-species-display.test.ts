import { expect, it, vi } from 'vitest'
import { createSwimmingFish } from './motion'
import { createFishSpeciesDisplay, isNearGrouperLedge, isTangClosePass, type SpeciesDisplayInput } from './fish-species-display'

const wrasse = 'mccoskers-flasher-wrasse'
const grouper = 'flagtail-grouper'
const position = { x: 0, y: 0.1, z: 1.0 }
const dt = 1 / 60

function setup(speciesId: string, seed = 0) {
  const display = createFishSpeciesDisplay(speciesId, seed)!
  const motion = createSwimmingFish(speciesId, speciesId, position)
  motion.speed = 0.30
  motion.behavior = { ...motion.behavior, state: 'swim' }
  const input: SpeciesDisplayInput = {
    motion, nearby: [], elapsed: dt, stopped: false, interrupted: false, speedNorm: 1,
    sunset: 0, hasOpenWater: () => true, hasShadedLedge: () => false,
  }
  const step = (frames = 1) => Array.from({ length: frames }, () => display.step(input))
  return { display, motion, input, step }
}

it('flashes the male wrasse intermittently after sustained Sunset cruising', () => {
  const { input, step } = setup(wrasse)
  expect(step(320).every(blend => blend === 0)).toBe(true)
  input.sunset = 1
  expect(step(135).every(blend => blend === 0)).toBe(true)
  const flares = step(90)
  expect(Math.max(...flares)).toBe(1)
  expect(flares.at(-1)).toBe(0)
  expect(step(135).every(blend => blend === 0)).toBe(true)
  expect(Math.max(...step(150))).toBe(1)
})

it('permits a daylight dart in open water while rejecting covered or interrupted passes', () => {
  const { input, motion, step } = setup(wrasse)
  motion.behavior = { ...motion.behavior, state: 'display' }
  input.hasOpenWater = () => false
  expect(step(60).every(blend => blend === 0)).toBe(true)
  motion.behavior = { ...motion.behavior, state: 'swim' }
  step(30)
  input.hasOpenWater = () => true
  input.speedNorm = 1.4
  expect(Math.max(...step(18))).toBe(1)
  input.interrupted = true
  expect(step(40).at(-1)).toBe(0)
})

it('lets a partial flare subside smoothly when the fish is startled', () => {
  const { input, step } = setup(wrasse)
  input.speedNorm = 1.4
  const initial = step(3).at(-1)!
  expect(initial).toBeGreaterThan(0)
  expect(initial).toBeLessThan(0.5)
  input.motion.startleSeconds = 1
  const release = step(40)
  expect(release[0]).toBeCloseTo(initial, 2)
  expect(release.every((value, i) => value <= (release[i - 1] ?? initial))).toBe(true)
  expect(release.at(-1)).toBe(0)
})

it.each(['yellow-tang', 'blue-tang', 'desjardins-sailfin-tang'])(
  'raises %s dorsal spines once per close pass and freezes the in-progress pose',
  speciesId => {
    const { input, motion, step } = setup(speciesId)
    motion.yaw = Math.PI / 2
    const peer = createSwimmingFish('peer', wrasse, { ...position, x: 0.65 })
    peer.yaw = motion.yaw
    peer.speed = 0.31
    input.nearby = [{ motion }, { motion: peer }]
    expect(isTangClosePass(motion, peer)).toBe(false)
    expect(step(10).every(blend => blend === 0)).toBe(true)
    peer.yaw += Math.PI
    peer.position = { ...position, x: -0.35 }
    expect(isTangClosePass(motion, peer)).toBe(false)
    peer.position = { ...position, x: 0.65 }
    expect(isTangClosePass(motion, peer)).toBe(true)
    const [started] = step()
    expect(started).toBeGreaterThan(0)
    input.stopped = true
    expect(step(100).every(blend => blend === started)).toBe(true)
    input.stopped = false
    const flares = step(54)
    expect(Math.max(...flares)).toBe(1)
    expect(flares.at(-1)).toBe(0)
    expect(step(245).every(blend => blend === 0)).toBe(true)
    peer.position = { ...peer.position, x: 3 }
    step()
    peer.position = { ...peer.position, x: 0.55 }
    expect(step()[0]).toBeGreaterThan(0)
  },
)

it('darkens a slow grouper only at a shaded ledge, holds its pigment under Pause, then clears while swimming', () => {
  const { display, motion, input, step } = setup(grouper)
  const shade = vi.fn(() => true)
  input.hasShadedLedge = shade
  step(100)
  expect(shade).not.toHaveBeenCalled()
  expect(display.camouflage.value).toBe(0)
  motion.behavior = { ...motion.behavior, state: 'idle' }
  motion.speed = 0.05
  step(80)
  const sheltered = display.camouflage.value
  expect(sheltered).toBeGreaterThan(0.9)
  expect(shade.mock.calls.length).toBeLessThan(8)
  input.stopped = true
  shade.mockReturnValue(false)
  step(100)
  expect(display.camouflage.value).toBe(sheltered)
  input.stopped = false
  step(100)
  expect(display.camouflage.value).toBeLessThan(0.02)
  expect(isNearGrouperLedge(position, [{ id: 'sunlit', anchor: 'foragingPatch', position }])).toBe(false)
  expect(isNearGrouperLedge(position, [{ id: 'ledge', anchor: 'rockCrevice', position }])).toBe(true)
  expect(isNearGrouperLedge(position, [{ id: 'distant', anchor: 'rockCrevice', position: { ...position, x: 2 } }])).toBe(false)
})
