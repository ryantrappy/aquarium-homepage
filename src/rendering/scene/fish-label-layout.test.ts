import { describe, expect, it } from 'vitest'
import {
  HUD_OBSTACLE_ID_PREFIX,
  HUD_OBSTACLE_MARGIN_PX,
  HUD_OBSTACLE_SELECTOR,
  collectHudObstacleRects,
  estimateCaptionRect,
  labelLiftPx,
  resolveLabelDeconflicts,
  type FishLabelBodyObstacle,
  type FishLabelPlacement,
  type LabelDeconflictResult,
  type LabelRect,
} from './fish-label-layout'

const VIEWPORTS = [{ width: 1440, height: 900 }, { width: 402, height: 874 }]
function placement(id: string, body: LabelRect, depth = 0, width = 100, height = 24): FishLabelPlacement {
  return { id, body, depth, caption: { x: body.x + (body.width - width) / 2, y: body.y + body.height + 1, width, height } }
}
function resolved(item: FishLabelPlacement, result: LabelDeconflictResult): LabelRect {
  return { ...item.caption, x: item.caption.x + result.dx, y: item.caption.y + result.dy }
}
function overlaps(a: LabelRect, b: LabelRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}
function verifyVisible(
  items: readonly FishLabelPlacement[], results: readonly LabelDeconflictResult[],
  viewport: { width: number; height: number }, extras: readonly FishLabelBodyObstacle[] = [],
) {
  expect(results.map(result => result.id)).toEqual(items.map(item => item.id))
  const bodies = [...items.map(({ id, body }) => ({ id, body })), ...extras]
  const visible = results.flatMap((result, i) => result.faded ? [] : [{ id: result.id, rect: resolved(items[i], result) }])
  for (let i = 0; i < visible.length; i++) {
    const { id, rect } = visible[i]
    expect(rect.x).toBeGreaterThanOrEqual(4); expect(rect.y).toBeGreaterThanOrEqual(4)
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width - 4)
    expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height - 4)
    for (const other of bodies) if (other.id !== id) expect(overlaps(rect, other.body), `${id} covers body ${other.id}`).toBe(false)
    for (const other of visible.slice(i + 1)) expect(overlaps(rect, other.rect), `${id} covers caption ${other.id}`).toBe(false)
  }
}

describe('caption measurements and legacy caller compatibility', () => {
  it('retains the old estimate while accepting measured width and height verbatim', () => {
    const box = { x: 100, y: 200, width: 120, height: 80 }
    expect(labelLiftPx(80)).toBe(20)
    expect(labelLiftPx(0)).toBe(0); expect(labelLiftPx(NaN)).toBe(0)
    expect(estimateCaptionRect(box, 20)).toEqual({ x: 100, y: 260, width: 120, height: 28 })
    expect(estimateCaptionRect(box, 20, 'a long name with an example badge', { width: 123, height: 37 }))
      .toEqual({ x: 98.5, y: 260, width: 123, height: 37 })
  })
  it('returns offsets from the supplied caption origin, never from the native hitbox centre', () => {
    const initial = placement('measured', { x: 200, y: 100, width: 200, height: 70 }, 0, 80, 31)
    const item = { ...initial, caption: { ...initial.caption, x: 230 } }
    const result = resolveLabelDeconflicts([item], VIEWPORTS[0])[0]
    expect(result).toEqual({ id: 'measured', dx: 0, dy: 0, faded: false, align: 'center' })
    expect(resolved(item, result)).toEqual(item.caption)
  })
  it('still accepts estimated captions and the original two-argument call', () => {
    const body = { x: 100, y: 200, width: 120, height: 80 }
    const item = { id: 'legacy', body, depth: 1, caption: estimateCaptionRect(body, labelLiftPx(body.height), 'Home') }
    expect(resolveLabelDeconflicts([item], VIEWPORTS[0])[0].faded).toBe(false)
  })
})

for (const viewport of VIEWPORTS) describe(`${viewport.width}x${viewport.height} bounded caption layout`, () => {
  it('keeps separated measured captions at their tight supplied anchors', () => {
    const items = [placement('first', { x: 40, y: 120, width: 110, height: 70 }, 2),
      placement('second', { x: viewport.width - 150, y: 350, width: 110, height: 70 }, 1)]
    const before = structuredClone(items)
    const results = resolveLabelDeconflicts(items, viewport)
    expect(results.every(result => !result.faded && result.dx === 0 && result.dy === 0)).toBe(true)
    expect(items).toEqual(before)
    verifyVisible(items, results, viewport)
  })
  it('hides an impossible crowded caption instead of leaving it over another fish or detaching it downward', () => {
    const near = placement('near', { x: viewport.width * .35, y: viewport.height * .4, width: viewport.width * .3, height: viewport.height * .16 }, 2)
    const far = placement('far', { x: viewport.width * .4, y: viewport.height * .42, width: viewport.width * .18, height: viewport.height * .08 }, 1)
    const items = [far, near], results = resolveLabelDeconflicts(items, viewport)
    expect(results[0].faded).toBe(true)
    expect(results[1].faded).toBe(false)
    verifyVisible(items, results, viewport)
  })
  it('separates overlapping wide captions horizontally while staying under their own bodies', () => {
    const items = [placement('a', { x: 100, y: 200, width: 80, height: 50 }, 2, 120),
      placement('b', { x: 220, y: 200, width: 80, height: 50 }, 1, 120)]
    const results = resolveLabelDeconflicts(items, viewport)
    expect(results.every(result => !result.faded && result.dy === 0)).toBe(true)
    expect(results[1].dx).toBeGreaterThan(0)
    verifyVisible(items, results, viewport)
  })
  it('moves a bottom-edge caption immediately beside its fish and keeps the full measured pill in frame', () => {
    const item = placement('bottom', { x: 100, y: viewport.height - 70, width: 80, height: 60 }, 1, 90, 28)
    const result = resolveLabelDeconflicts([item], viewport)[0], rect = resolved(item, result)
    expect(result.faded).toBe(false)
    expect(result.dy).toBeLessThan(0)
    expect(rect.x + rect.width === item.body.x - 1 || rect.x === item.body.x + item.body.width + 1).toBe(true)
    expect(rect.y < item.body.y + item.body.height && item.body.y < rect.y + rect.height).toBe(true)
    verifyVisible([item], [result], viewport)
  })
  it('places a long right-edge pill beside the body when clamping below would detach its centre', () => {
    const item = placement('edge', { x: viewport.width - 42, y: 200, width: 38, height: 50 }, 1, 120)
    const result = resolveLabelDeconflicts([item], viewport)[0], rect = resolved(item, result)
    expect(result.faded).toBe(false)
    expect(rect.x + rect.width).toBe(item.body.x - 1)
    verifyVisible([item], [result], viewport)
  })
  it('treats an ambient body as an obstacle without adding a caption or a native link', () => {
    const item = placement('service', { x: 100, y: 100, width: 120, height: 70 }, 1)
    const ambient = [{ id: 'ambient-anthias', body: { x: 90, y: 165, width: 150, height: 100 } }]
    const results = resolveLabelDeconflicts([item], viewport, ambient)
    expect(results).toHaveLength(1); expect(results[0].id).toBe('service'); expect(results[0].faded).toBe(true)
    verifyVisible([item], results, viewport, ambient)
  })
  it('checks every obstacle after an escape rather than clearing one and covering the next', () => {
    const item = placement('service', { x: 80, y: 100, width: 240, height: 60 }, 1, 120)
    const obstacles = [
      { id: 'middle', body: { x: 170, y: 160, width: 80, height: 100 } },
      { id: 'left', body: { x: 40, y: 160, width: 100, height: 100 } },
      { id: 'right', body: { x: 290, y: 160, width: 110, height: 100 } },
    ]
    const results = resolveLabelDeconflicts([item], viewport, obstacles)
    expect(results[0].faded).toBe(true)
    verifyVisible([item], results, viewport, obstacles)
  })
  it('finds a safe attached horizontal escape around a local body obstacle', () => {
    const item = placement('service', { x: 80, y: 100, width: 240, height: 60 }, 1, 90)
    const obstacles = [{ id: 'other-fish', body: { x: 170, y: 155, width: 60, height: 90 } }]
    const result = resolveLabelDeconflicts([item], viewport, obstacles)[0]
    expect(result.faded).toBe(false); expect(result.dy).toBe(0); expect(result.dx).not.toBe(0)
    verifyVisible([item], [result], viewport, obstacles)
  })
  it('hides a caption when a zoomed fish leaves no in-frame attached position', () => {
    const item = placement('fills-view', { x: 4, y: 4, width: viewport.width - 8, height: viewport.height - 8 }, 1, 110)
    expect(resolveLabelDeconflicts([item], viewport)[0].faded).toBe(true)
  })
  it('keeps all visible results clear across deterministic mixed-size clusters', () => {
    let seed = 89014
    const random = () => { seed = Math.imul(seed, 1664525) + 1013904223 | 0; return (seed >>> 0) / 0x1_0000_0000 }
    let visibleCount = 0
    for (let frame = 0; frame < 16; frame++) {
      const items = Array.from({ length: 12 }, (_, index) => placement(`fish-${index}`, {
        x: random() * (viewport.width - 70), y: random() * (viewport.height - 70),
        width: 25 + random() * 100, height: 15 + random() * 75,
      }, random(), 44 + random() * 110, 24 + random() * 14))
      const extras = Array.from({ length: 3 }, (_, index) => ({ id: `ambient-${index}`, body: {
        x: random() * (viewport.width - 70), y: random() * (viewport.height - 70), width: 60, height: 50,
      } }))
      const results = resolveLabelDeconflicts(items, viewport, extras)
      visibleCount += results.filter(result => !result.faded).length
      verifyVisible(items, results, viewport, extras)
      expect(resolveLabelDeconflicts(items, viewport, extras)).toEqual(results)
    }
    expect(visibleCount).toBeGreaterThan(16)
  })
  it('keeps side-placed bottom-edge captions stable without left/right oscillation under floating-point jitter', () => {
    for (let step = 0; step < 30; step++) {
      const jitter = (step % 2 === 0 ? 1e-13 : -1e-13) * (step + 1)
      const item = placement('crawler', { x: 240 + jitter, y: viewport.height - 54, width: 44, height: 44 }, 1, 88, 28)
      const result = resolveLabelDeconflicts([item], viewport)[0]
      expect(result.faded).toBe(false)
      expect(result.dx).toBeLessThan(0)
    }
  })
})

describe('determinism and conservative invalid input handling', () => {
  it('uses near-first then stable-id priority independently of input/ambient ordering', () => {
    const a = placement('a', { x: 120, y: 100, width: 90, height: 50 }, 2, 100)
    const b = placement('b', { x: 120, y: 100, width: 90, height: 50 }, 2, 100)
    const far = placement('far', { x: 500, y: 400, width: 90, height: 50 }, 1)
    const extras = [{ id: 'x', body: { x: 700, y: 20, width: 30, height: 30 } }, { id: 'y', body: { x: 900, y: 20, width: 30, height: 30 } }]
    const first = resolveLabelDeconflicts([b, far, a], VIEWPORTS[0], extras)
    const second = resolveLabelDeconflicts([a, b, far], VIEWPORTS[0], [...extras].reverse())
    expect(first.find(result => result.id === 'a')!.faded).toBe(false)
    expect(first.find(result => result.id === 'b')!.faded).toBe(true)
    for (const result of first) expect(second.find(other => other.id === result.id)).toEqual(result)
    verifyVisible([b, far, a], first, VIEWPORTS[0], extras)
  })
  it('ignores its own duplicate body obstacle but not a different fish with the same rectangle', () => {
    const item = placement('own', { x: 100, y: 100, width: 100, height: 50 }, 1)
    expect(resolveLabelDeconflicts([item], VIEWPORTS[0], [{ id: 'own', body: item.body }])[0].faded).toBe(false)
    const foreign = { id: 'foreign', body: { ...item.caption } }
    const result = resolveLabelDeconflicts([item], VIEWPORTS[0], [foreign])[0]
    expect(result.faded).toBe(true)
  })
  it('does not emit visible captions for invalid viewports, metrics, identities or unknown body bounds', () => {
    const item = placement('valid', { x: 100, y: 100, width: 100, height: 50 }, 1)
    expect(resolveLabelDeconflicts([item], { width: NaN, height: 900 })[0].faded).toBe(true)
    expect(resolveLabelDeconflicts([{ ...item, caption: { ...item.caption, width: Infinity } }], VIEWPORTS[0])[0].faded).toBe(true)
    expect(resolveLabelDeconflicts([item, item], VIEWPORTS[0]).every(result => result.faded)).toBe(true)
    expect(resolveLabelDeconflicts([item], VIEWPORTS[0], [{ id: 'unknown', body: { x: NaN, y: 0, width: 30, height: 30 } }])[0].faded).toBe(true)
  })
  it('does not accept a position lost by finite offset cancellation', () => {
    const initial = placement('overflowed-projection', { x: 100, y: 100, width: 100, height: 50 }, 1)
    const item = { ...initial, caption: { ...initial.caption, x: Number.MAX_VALUE } }
    expect(resolveLabelDeconflicts([item], VIEWPORTS[0])[0].faded).toBe(true)
  })
})

describe('HUD-aware service label deconfliction', () => {
  it('collects fixed HUD chrome rectangles with breathing padding and skips zero-sized elements', () => {
    const rects = [
      { left: 24, top: 842, width: 186, height: 42 }, // .aquarium-zoom-controls
      { left: 1210, top: 24, width: 216, height: 44 }, // .aquarium-controls
      { left: 30, top: 28, width: 186, height: 64 }, // .aquarium-thermometer
      { left: 0, top: 0, width: 0, height: 0 }, // hidden element ignored
    ]
    let queriedSelector = ''
    const scope = {
      querySelectorAll: (selector: string) => {
        queriedSelector = selector
        return rects.map(rect => ({ getBoundingClientRect: () => rect })) as unknown as NodeListOf<Element>
      },
    }
    const obstacles = collectHudObstacleRects(scope, { left: 10, top: 10, width: 1440, height: 900 })
    expect(queriedSelector).toBe(HUD_OBSTACLE_SELECTOR)
    for (const token of ['.aquarium-zoom-controls', '.aquarium-controls', '.aquarium-thermometer', '.fish-inspect-card', '.fps-counter-badge', '.disk-reservoir', '.network-pump']) {
      expect(HUD_OBSTACLE_SELECTOR).toContain(token)
    }
    expect(obstacles).toHaveLength(3)
    expect(obstacles[0]).toEqual({
      id: `${HUD_OBSTACLE_ID_PREFIX}0`,
      body: {
        x: 14 - HUD_OBSTACLE_MARGIN_PX,
        y: 832 - HUD_OBSTACLE_MARGIN_PX,
        width: 186 + HUD_OBSTACLE_MARGIN_PX * 2,
        height: 42 + HUD_OBSTACLE_MARGIN_PX * 2,
      },
    })
  })

  it('keeps a bottom-left invertebrate caption clear of the zoom controls by placing it on the clear side', () => {
    for (const viewport of VIEWPORTS) {
      const zoomBar: FishLabelBodyObstacle = {
        id: `${HUD_OBSTACLE_ID_PREFIX}0`,
        body: { x: 4, y: viewport.height - 64, width: 206, height: 60 },
      }
      const crab = placement('emerald-crab', { x: 224, y: viewport.height - 46, width: 44, height: 40 }, 1, 68, 28)
      const result = resolveLabelDeconflicts([crab], viewport, [zoomBar])[0]
      const rect = resolved(crab, result)
      expect(result.faded).toBe(false)
      expect(overlaps(rect, zoomBar.body)).toBe(false)
      expect(rect.x).toBeGreaterThanOrEqual(crab.body.x + crab.body.width)
      verifyVisible([crab], [result], viewport, [zoomBar])
    }
  })

  it('escapes beside or above a fish when a fixed HUD control blocks its preferred below-body caption', () => {
    const viewport = VIEWPORTS[0]
    const zoomBar: FishLabelBodyObstacle = {
      id: `${HUD_OBSTACLE_ID_PREFIX}0`,
      body: { x: 4, y: 822, width: 240, height: 74 },
    }
    // Fish hovering above the wide zoom bar: side placement keeps caption clear without hiding it.
    const hover = placement('above-zoom', { x: 88, y: 780, width: 64, height: 42 }, 1, 84, 28)
    const hoverResult = resolveLabelDeconflicts([hover], viewport, [zoomBar])[0]
    const hoverRect = resolved(hover, hoverResult)
    expect(hoverResult.faded).toBe(false)
    expect(overlaps(hoverRect, zoomBar.body)).toBe(false)
    verifyVisible([hover], [hoverResult], viewport, [zoomBar])

    // When both sides also overlap the wide zoom bar, above-body fallback keeps the caption readable.
    const lowHover = placement('low-above-zoom', { x: 88, y: 800, width: 64, height: 42 }, 1, 84, 28)
    const lowResult = resolveLabelDeconflicts([lowHover], viewport, [zoomBar])[0]
    const lowRect = resolved(lowHover, lowResult)
    expect(lowResult.faded).toBe(false)
    expect(overlaps(lowRect, zoomBar.body)).toBe(false)
    expect(lowRect.y + lowRect.height).toBeLessThanOrEqual(lowHover.body.y)
    verifyVisible([lowHover], [lowResult], viewport, [zoomBar])
  })

  it('keeps top-right captions clear of the controls pill and hides captions fully behind the pill', () => {
    const viewport = VIEWPORTS[0]
    const controlsPill: FishLabelBodyObstacle = {
      id: `${HUD_OBSTACLE_ID_PREFIX}1`,
      body: { x: 1200, y: 4, width: 236, height: 64 },
    }
    // Fish near the left edge of the controls pill dodges left instead of touching the pill.
    const nearPill = placement('near-controls', { x: 1185, y: 20, width: 70, height: 40 }, 1, 88, 28)
    const nearResult = resolveLabelDeconflicts([nearPill], viewport, [controlsPill])[0]
    const nearRect = resolved(nearPill, nearResult)
    expect(nearResult.faded).toBe(false)
    expect(overlaps(nearRect, controlsPill.body)).toBe(false)
    verifyVisible([nearPill], [nearResult], viewport, [controlsPill])

    // Fish completely behind the controls pill suppresses its caption instead of overlapping buttons.
    const behindPill = placement('behind-controls', { x: 1260, y: 12, width: 70, height: 36 }, 1, 88, 28)
    const behindResult = resolveLabelDeconflicts([behindPill], viewport, [controlsPill])[0]
    expect(behindResult.faded).toBe(true)
    verifyVisible([behindPill], [behindResult], viewport, [controlsPill])
  })

  it('transforms physical HUD bounding rects into +90deg rotated stage coordinates (AQ-159)', () => {
    const fakeScope = {
      querySelectorAll: () => [
        // Top-right controls bar in an 874x402 stage (x=666..866, y=8..50, 200x42)
        // sits at left=352..394, top=666..866 in physical 402x874 space.
        { getBoundingClientRect: () => ({ left: 352, top: 666, width: 42, height: 200 }) },
      ],
    } as unknown as Element
    const hostRect = { left: 0, top: 0, width: 402, height: 874 }
    const obstacles = collectHudObstacleRects(fakeScope, hostRect, 10, true)
    expect(obstacles).toEqual([
      {
        id: `${HUD_OBSTACLE_ID_PREFIX}0`,
        body: { x: 656, y: -2, width: 220, height: 62 },
      },
    ])

    // Verify label de-confliction uses the rotated local obstacle in an 874x402 stage.
    const stageViewport = { width: 874, height: 402 }
    const nearControls = placement('rotated-controls', { x: 635, y: 18, width: 62, height: 34 }, 1, 80, 22)
    const result = resolveLabelDeconflicts([nearControls], stageViewport, obstacles)[0]
    expect(result.faded).toBe(false)
    expect(overlaps(resolved(nearControls, result), obstacles[0].body)).toBe(false)
  })
})
