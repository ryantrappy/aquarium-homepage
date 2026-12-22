import type { LabelRect } from './fish-label-layout'

export type MousePoint = { x: number; y: number; time: number }
export type MouseDodge = { x: number; y: number; strength: number; age: number }

const DODGE_SECONDS = .48
const REARM_SECONDS = 1.25
const NOTICE_DISTANCE_PX = 90

/** Resolve a single approach in CSS pixels against the last displayed pose.
 * A fresh movement is required even if a fish swims past a parked mouse. */
export function mouseApproach(from: MousePoint, to: MousePoint, body: LabelRect): MouseDodge | undefined {
  const dx = body.x + body.width / 2 - to.x
  const dy = body.y + body.height / 2 - to.y
  const gap = Math.hypot(Math.max(0, Math.abs(dx) - body.width / 2), Math.max(0, Math.abs(dy) - body.height / 2))
  if (gap < 6 || gap > NOTICE_DISTANCE_PX || to.time - from.time > 200) return

  const distance = Math.hypot(dx, dy)
  const mx = to.x - from.x, my = to.y - from.y
  if (dx * mx + dy * my <= .4 * distance * Math.hypot(mx, my)) return
  // The front camera looks down -Z, so only screen Y needs flipping.
  return { x: dx / distance, y: -dy / distance, strength: 1, age: 0 }
}

/** Lock the escape direction for one short stroke. Leave a catch-up window
 * before another stroke, even if the mouse keeps following the same fish. */
export function advanceMouseDodges(dodges: Map<string, MouseDodge>, dt: number) {
  for (const [id, dodge] of dodges) {
    dodge.age += dt
    dodge.strength = Math.min(1, Math.max(0, (DODGE_SECONDS - dodge.age) / (DODGE_SECONDS / 2)))
    if (dodge.age >= REARM_SECONDS) dodges.delete(id)
  }
}
