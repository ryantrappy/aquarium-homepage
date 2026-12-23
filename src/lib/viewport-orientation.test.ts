// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import {
  clientDeltaToStageDelta,
  clientPointToStage,
  isElementInRotatedStage,
  isNarrowPortraitStage,
  physicalRectToStageRect,
  shouldRotateMobileViewport,
} from './viewport-orientation'

describe('viewport-orientation (AQ-159)', () => {
  it('rotates strictly portrait mobile viewports and leaves landscape and desktop unrotated', () => {
    expect(shouldRotateMobileViewport(402, 874)).toBe(true)
    expect(shouldRotateMobileViewport(375, 667)).toBe(true)
    expect(shouldRotateMobileViewport(430, 932)).toBe(true)
    expect(shouldRotateMobileViewport(640, 900)).toBe(true)

    // Physical mobile landscape must stay unrotated.
    expect(shouldRotateMobileViewport(874, 402)).toBe(false)
    expect(shouldRotateMobileViewport(667, 375)).toBe(false)
    // Square windows gain no landscape aspect ratio from rotating.
    expect(shouldRotateMobileViewport(500, 500)).toBe(false)
    // Tablets and desktops stay unrotated.
    expect(shouldRotateMobileViewport(768, 1024)).toBe(false)
    expect(shouldRotateMobileViewport(1440, 900)).toBe(false)
    // Degenerate values never rotate.
    expect(shouldRotateMobileViewport(0, 800)).toBe(false)
    expect(shouldRotateMobileViewport(Number.NaN, 800)).toBe(false)
  })

  it('treats only genuinely narrow portrait stages as narrow portrait', () => {
    expect(isNarrowPortraitStage(402, 874)).toBe(true)
    expect(isNarrowPortraitStage(874, 402)).toBe(false)
    expect(isNarrowPortraitStage(667, 375)).toBe(false)
    expect(isNarrowPortraitStage(568, 320)).toBe(false)
    expect(isNarrowPortraitStage(1440, 900)).toBe(false)
  })

  it('maps physical viewport points to exact local stage pixels and NDC under +90deg rotation', () => {
    const hostRect = { left: 0, top: 0, width: 402, height: 874 }

    // Tank top-left (water surface, left side) sits at physical top-right (402, 0).
    expect(clientPointToStage(hostRect, 402, 0, true)).toEqual({
      localX: 0,
      localY: 0,
      stageWidth: 874,
      stageHeight: 402,
      ndcX: -1,
      ndcY: 1,
    })

    // Tank top-right sits at physical bottom-right (402, 874).
    expect(clientPointToStage(hostRect, 402, 874, true)).toEqual({
      localX: 874,
      localY: 0,
      stageWidth: 874,
      stageHeight: 402,
      ndcX: 1,
      ndcY: 1,
    })

    // Tank bottom-left (sand bed, left side) sits at physical top-left (0, 0).
    expect(clientPointToStage(hostRect, 0, 0, true)).toEqual({
      localX: 0,
      localY: 402,
      stageWidth: 874,
      stageHeight: 402,
      ndcX: -1,
      ndcY: -1,
    })

    // Tank bottom-right sits at physical bottom-left (0, 874).
    expect(clientPointToStage(hostRect, 0, 874, true)).toEqual({
      localX: 874,
      localY: 402,
      stageWidth: 874,
      stageHeight: 402,
      ndcX: 1,
      ndcY: -1,
    })

    // Center maps to exact (0, 0) NDC.
    const center = clientPointToStage(hostRect, 201, 437, true)
    expect(center.localX).toBe(437)
    expect(center.localY).toBe(201)
    expect(center.ndcX).toBeCloseTo(0, 6)
    expect(center.ndcY).toBeCloseTo(0, 6)

    // Non-finite coordinates fall back cleanly to center.
    const fallback = clientPointToStage({ left: 0, top: 0, width: 0, height: 0 }, Number.NaN, Number.NaN, true, { width: 874, height: 402 })
    expect(fallback.ndcX).toBeCloseTo(0, 6)
    expect(fallback.ndcY).toBeCloseTo(0, 6)
  })

  it('converts physical pointer drag deltas to rotated stage pan axes', () => {
    expect(clientDeltaToStageDelta(24, -12, false)).toEqual({ dx: 24, dy: -12 })
    // Physically moving down (+clientY) moves right (+dx) in the +90deg stage.
    expect(clientDeltaToStageDelta(0, 30, true)).toEqual({ dx: 30, dy: 0 })
    // Physically moving left (-clientX) moves down (+dy) in the +90deg stage.
    expect(clientDeltaToStageDelta(-18, 0, true)).toEqual({ dx: 0, dy: 18 })
  })

  it('maps physical HUD element bounding rects back to rotated stage coordinates', () => {
    const hostRect = { left: 0, top: 0, width: 402, height: 874 }
    // Top-right aquarium controls in 874x402 stage (x=670..864, y=10..54, 194x44)
    // appear in physical 402x874 space at left=348..392 (width 44), top=670..864 (height 194).
    const controlsPhysical = { left: 348, top: 670, width: 44, height: 194 }
    expect(physicalRectToStageRect(controlsPhysical, hostRect, true)).toEqual({
      x: 670,
      y: 10,
      width: 194,
      height: 44,
    })

    // Bottom-left zoom controls in 874x402 stage (x=8..178, y=350..394, 170x44)
    // appear in physical 402x874 space at left=8..52 (width 44), top=8..178 (height 170).
    const zoomPhysical = { left: 8, top: 8, width: 44, height: 170 }
    expect(physicalRectToStageRect(zoomPhysical, hostRect, true)).toEqual({
      x: 8,
      y: 350,
      width: 170,
      height: 44,
    })
  })

  it('detects stage rotation via ancestor dataset, CSS custom property, or computed transform', () => {
    const stage = document.createElement('div')
    stage.className = 'aquarium-stage'
    const child = document.createElement('section')
    stage.append(child)
    document.body.append(stage)
    try {
      expect(isElementInRotatedStage(child)).toBe(false)

      stage.dataset.stageRotated = 'true'
      expect(isElementInRotatedStage(child)).toBe(true)

      stage.dataset.stageRotated = 'false'
      expect(isElementInRotatedStage(child)).toBe(false)

      delete stage.dataset.stageRotated
      stage.style.setProperty('--aquarium-stage-rotated', '1')
      expect(isElementInRotatedStage(child)).toBe(true)

      stage.style.removeProperty('--aquarium-stage-rotated')
      stage.style.transform = 'matrix(0, 1, -1, 0, 402, 0)'
      expect(isElementInRotatedStage(child)).toBe(true)
    } finally {
      stage.remove()
    }
  })
})
