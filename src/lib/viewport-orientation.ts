/**
 * Mobile landscape rotation and coordinate-mapping helpers (AQ-159).
 *
 * Portrait mobile viewports (width <= 640px and strictly portrait aspect)
 * rotate `.aquarium-stage` +90deg clockwise around its top-left corner placed
 * at `left: 100%; top: 0` so the aquarium remains in its natural landscape tank
 * orientation with logical dimensions `W = physicalHeight`, `H = physicalWidth`.
 *
 * Forward mapping from local stage coordinates `(u, v)` to physical viewport
 * coordinates `(clientX, clientY)` under `+90deg` clockwise rotation:
 *   clientX = hostRect.right - v
 *   clientY = hostRect.top + u
 *
 * Inverse mapping from physical viewport coordinates to local stage `(u, v)`:
 *   u = clientY - hostRect.top       (0 .. stageWidth  = hostRect.height)
 *   v = hostRect.right - clientX     (0 .. stageHeight = hostRect.width)
 */

export const MOBILE_ROTATE_MAX_WIDTH_PX = 640
export const MOBILE_COMPACT_MAX_HEIGHT_PX = 540
export const MOBILE_ROTATE_MEDIA_QUERY = `(max-width: ${MOBILE_ROTATE_MAX_WIDTH_PX}px) and (max-aspect-ratio: 9999/10000)`

export type RectLike = Readonly<{
  left: number
  top: number
  width: number
  height: number
}>

export type StagePoint = Readonly<{
  localX: number
  localY: number
  stageWidth: number
  stageHeight: number
  ndcX: number
  ndcY: number
}>

export type StageDelta = Readonly<{
  dx: number
  dy: number
}>

export type StageRect = Readonly<{
  x: number
  y: number
  width: number
  height: number
}>

/** True when a physical viewport is mobile-sized and strictly portrait. */
export function shouldRotateMobileViewport(width: number, height: number): boolean {
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
    && width <= MOBILE_ROTATE_MAX_WIDTH_PX && height > width
}

/**
 * True only for genuinely narrow portrait stage dimensions (e.g. unrotated
 * synthetic portrait containers in unit tests). Rotated or physical mobile
 * landscape stages (`width >= height`, such as `874x402` or `568x320`) always
 * render the full wide reef aquascape.
 */
export function isNarrowPortraitStage(width: number, height: number): boolean {
  return width < 600 && width < height
}

function isClockwise90TransformMatrix(transform: string): boolean {
  const match = /^matrix\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),/.exec(transform.trim())
  if (!match) return false
  const a = Number(match[1])
  const b = Number(match[2])
  const c = Number(match[3])
  const d = Number(match[4])
  return Math.abs(a) < 0.01 && b > 0.99 && c < -0.99 && Math.abs(d) < 0.01
}

/**
 * Detects whether `element` sits inside a `+90deg`-rotated `.aquarium-stage`.
 * Honors an explicit `data-stage-rotated="true"|"false"` attribute first (for
 * deterministic testing and overrides), then falls back to the computed CSS
 * custom property `--aquarium-stage-rotated` and computed `transform` matrix.
 */
export function isElementInRotatedStage(element: Element | null | undefined): boolean {
  if (!element) return false
  const stage = typeof element.closest === 'function'
    ? (element.closest('.aquarium-stage') ?? element)
    : element
  const explicit = (stage as Partial<HTMLElement>).dataset?.stageRotated
  if (explicit === 'true') return true
  if (explicit === 'false') return false
  if (typeof getComputedStyle === 'function') {
    const style = getComputedStyle(stage)
    const token = style.getPropertyValue('--aquarium-stage-rotated').trim()
    if (token === '1') return true
    if (token === '0') return false
    if (style.transform && style.transform !== 'none' && isClockwise90TransformMatrix(style.transform)) {
      return true
    }
  }
  return false
}

/**
 * Maps a physical viewport pointer coordinate `(clientX, clientY)` into local
 * stage pixel coordinates and Three.js normalized device coordinates (`ndcX`,
 * `ndcY`), inverting the `+90deg` mobile rotation when active.
 */
export function clientPointToStage(
  rect: RectLike,
  clientX: number,
  clientY: number,
  rotated: boolean,
  fallbackSize?: Readonly<{ width: number; height: number }>,
): StagePoint {
  const hasRect = Number.isFinite(rect.width) && Number.isFinite(rect.height) && rect.width > 0 && rect.height > 0
  if (!rotated) {
    const stageWidth = hasRect ? rect.width : Math.max(1, fallbackSize?.width ?? 1)
    const stageHeight = hasRect ? rect.height : Math.max(1, fallbackSize?.height ?? 1)
    const left = hasRect && Number.isFinite(rect.left) ? rect.left : 0
    const top = hasRect && Number.isFinite(rect.top) ? rect.top : 0
    const localX = Number.isFinite(clientX) ? clientX - left : stageWidth / 2
    const localY = Number.isFinite(clientY) ? clientY - top : stageHeight / 2
    return {
      localX,
      localY,
      stageWidth,
      stageHeight,
      ndcX: (localX / stageWidth) * 2 - 1,
      ndcY: 1 - (localY / stageHeight) * 2,
    }
  }

  const stageWidth = hasRect ? rect.height : Math.max(1, fallbackSize?.width ?? 1)
  const stageHeight = hasRect ? rect.width : Math.max(1, fallbackSize?.height ?? 1)
  const top = hasRect && Number.isFinite(rect.top) ? rect.top : 0
  const right = hasRect && Number.isFinite(rect.left) ? rect.left + rect.width : stageHeight
  const localX = Number.isFinite(clientY) ? clientY - top : stageWidth / 2
  const localY = Number.isFinite(clientX) ? right - clientX : stageHeight / 2
  return {
    localX,
    localY,
    stageWidth,
    stageHeight,
    ndcX: (localX / stageWidth) * 2 - 1,
    ndcY: 1 - (localY / stageHeight) * 2,
  }
}

/** Converts a physical pointer drag delta into local stage drag axes. */
export function clientDeltaToStageDelta(dxClient: number, dyClient: number, rotated: boolean): StageDelta {
  if (!rotated) return { dx: dxClient, dy: dyClient }
  return {
    dx: dyClient,
    dy: dxClient === 0 ? 0 : -dxClient,
  }
}

/**
 * Converts a physical `getBoundingClientRect()` (e.g. a HUD element) into the
 * aquarium host's local coordinate system so label de-confliction matches the
 * rendered HUD positions under `+90deg` rotation.
 */
export function physicalRectToStageRect(rect: RectLike, hostRect: RectLike, rotated: boolean): StageRect {
  if (!rotated) {
    return {
      x: rect.left - hostRect.left,
      y: rect.top - hostRect.top,
      width: rect.width,
      height: rect.height,
    }
  }
  const hostRight = hostRect.left + hostRect.width
  const rectRight = rect.left + rect.width
  return {
    x: rect.top - hostRect.top,
    y: hostRight - rectRight,
    width: rect.height,
    height: rect.width,
  }
}
