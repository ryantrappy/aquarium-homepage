// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AquariumScene } from './AquariumScene'
import type { ServiceConfig } from '../lib/services'
import type { Window as HappyWindow } from 'happy-dom'
import { applyFishLinkVisibility } from '../rendering/scene/fish-link-focus'

const mock = vi.hoisted(() => ({
  update: vi.fn(),
  activate: vi.fn(),
  serviceAt: vi.fn<(x: number, y: number) => string | undefined>(),
  canActivate: vi.fn(() => true),
  dispose: vi.fn(),
  focusServiceFish: vi.fn(() => true),
  followServiceFish: vi.fn(() => true),
  stopFollowingFish: vi.fn(),
  getFollowingServiceId: vi.fn<() => string | undefined>(() => undefined),
  getFishInspectionInfo: vi.fn<(id: string) => {
    serviceId: string
    speciesId: string
    activity: 'Cruising' | 'Grazing' | 'Hosting' | 'Schooling' | 'Foraging' | 'Sheltering' | 'Feeding' | 'Resting' | 'Patrolling' | 'Perching' | 'Displaying' | 'Darting' | 'Hunting'
    behaviorState: 'idle' | 'swim' | 'forage' | 'retreat' | 'display' | 'burst'
    following: boolean
    presentInTank: boolean
    eaten: boolean
  } | undefined>(() => undefined),
  setCameraFollowListener: vi.fn<(listener: ((event: {
    followingServiceId: string | undefined
    focusedServiceId: string | undefined
    zoomed: boolean
    reason: string
  }) => void) | undefined) => void>(),
  zoomIn: vi.fn(() => true),
  zoomOut: vi.fn(() => false),
  resetZoom: vi.fn(() => false),
  feedFish: vi.fn(() => true),
  tapClamAt: vi.fn(() => false),
  setPointerReactionsEnabled: vi.fn(),
  setPointerPresence: vi.fn(),
  setWallHeater: vi.fn(),
  setNetworkPump: vi.fn(),
  setDiskReservoir: vi.fn(),
  tapGlass: vi.fn(() => true),
  captureSnapshot: vi.fn<() => Promise<Blob | null>>().mockResolvedValue(new Blob(['png'], { type: 'image/png' })),
}))
const focusHandoff = vi.hoisted(() => ({ get: undefined as (() => HTMLElement | null) | undefined, status: undefined as ((value: string) => void) | undefined }))
const frameRateHandoff = vi.hoisted(() => ({ onFrameRate: undefined as ((sample: { fps: number; frameTimeMs: number } | null) => void) | undefined }))
const qualityHandoff = vi.hoisted(() => ({ quality: undefined as string | undefined, calls: 0 }))
vi.mock('../rendering/scene/webgpu', () => ({ createReefWebGPU: async () => ({ dispose: vi.fn() }) }))
const followHandoff = vi.hoisted(() => ({ listener: undefined as ((event: { followingServiceId: string | undefined; focusedServiceId: string | undefined; zoomed: boolean; reason: string }) => void) | undefined }))
vi.mock('../rendering/scene/aquarium', () => ({ createAquarium: (_canvas: unknown, _overlay: unknown, _services: unknown, _paused: unknown, status: (value: string) => void, fallback: () => HTMLElement | null, _extensions: unknown, onFrameRate?: (sample: { fps: number; frameTimeMs: number } | null) => void, _configReady?: unknown, _gpu?: unknown, reefQuality?: string) => { focusHandoff.get = fallback; focusHandoff.status = status; frameRateHandoff.onFrameRate = onFrameRate; qualityHandoff.quality = reefQuality; qualityHandoff.calls += 1; status('ready'); return mock } }))
const services: ServiceConfig[] = [
  { id: 'clown', fishId: 'ocellaris-clownfish', name: 'Home', url: 'https://home.example.test', isExample: false },
  { id: 'tang', fishId: 'yellow-tang', name: 'Photos', url: 'https://photos.example.test', isExample: false },
]
let container: HTMLDivElement, root: Root, previousChildNavigation: boolean
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  qualityHandoff.quality = undefined
  qualityHandoff.calls = 0
  followHandoff.listener = undefined
  mock.canActivate.mockReturnValue(true)
  mock.serviceAt.mockReturnValue(undefined)
  mock.feedFish.mockReturnValue(true)
  mock.tapClamAt.mockReturnValue(false)
  mock.tapGlass.mockReturnValue(true)
  mock.focusServiceFish.mockReturnValue(true)
  mock.followServiceFish.mockReturnValue(true)
  mock.zoomIn.mockReturnValue(true)
  mock.zoomOut.mockReturnValue(false)
  mock.resetZoom.mockReturnValue(false)
  mock.getFishInspectionInfo.mockReturnValue(undefined)
  mock.setCameraFollowListener.mockImplementation((listener) => { followHandoff.listener = listener })
  mock.captureSnapshot.mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
  // Happy DOM has no layout hit testing; supply the browser's measured stack.
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: vi.fn(() => []) })
  const navigation = (window as unknown as HappyWindow).happyDOM.settings.navigation
  previousChildNavigation = navigation.disableChildPageNavigation
  navigation.disableChildPageNavigation = true
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
  await act(async () => { root.render(<AquariumScene services={services} paused={false} />) })
  await vi.waitFor(() => expect(container.querySelector('.is-rendered')).not.toBeNull())
})
afterEach(async () => { await act(async () => root.unmount()); container.remove(); (window as unknown as HappyWindow).happyDOM.settings.navigation.disableChildPageNavigation = previousChildNavigation; delete (document as Partial<Document>).elementsFromPoint; vi.restoreAllMocks(); vi.unstubAllGlobals() })
function anchor(id: string) { return container.querySelector<HTMLAnchorElement>(`a[data-service-id="${id}"]`)! }
function visibleCaption(id: string, rect = new DOMRect(130, 190, 80, 24)) {
  const caption = anchor(id).querySelector<HTMLElement>('.fish-name')!
  caption.style.visibility = 'visible'; caption.style.display = 'inline-flex'; caption.style.opacity = '1'
  vi.spyOn(caption, 'getBoundingClientRect').mockReturnValue(rect)
  return caption
}
function pointerClick(target: Element, button = 0) {
  const event = new MouseEvent(button === 1 ? 'auxclick' : 'click', { bubbles: true, cancelable: true, detail: 1, button, clientX: 150, clientY: 200 })
  target.dispatchEvent(event); return event
}
describe('native fish links with geometry picking', () => {
  it.each(['Enter', ' '])('inspects a display-only fish with %j and leaves native links alone', async key => {
    const display = { ...services[0], url: '' }
    await act(async () => { root.render(<AquariumScene services={[display, services[1]]} paused />) })
    const fish = anchor('clown')
    expect(fish.getAttribute('role')).toBe('button')
    const press = async (target: HTMLElement) => {
      const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      await act(async () => {
        target.focus()
        target.dispatchEvent(down)
        target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, repeat: true }))
        target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }))
      })
      return down.defaultPrevented
    }
    // A prior overlapping context menu can leave a borrowed destination on this element.
    fish.href = services[1].url
    expect(await press(fish)).toBe(true)
    expect(fish.hasAttribute('href')).toBe(false)
    expect(mock.focusServiceFish).toHaveBeenCalledExactlyOnceWith('clown')
    expect(container.querySelector('.fish-inspect-card')).not.toBeNull()
    mock.canActivate.mockReturnValue(false)
    await press(fish)
    expect(mock.activate).toHaveBeenCalledTimes(1)
    const link = anchor('tang')
    expect(link.hasAttribute('role')).toBe(false)
    expect(await press(link)).toBe(false)
    expect(mock.activate).toHaveBeenCalledTimes(1)
  })

  it('leaves Escape and feed shortcuts to the open demo controls', async () => {
    const panel = document.createElement('section')
    panel.className = 'demo-stocking-popover'
    panel.setAttribute('role', 'dialog')
    document.body.append(panel)
    try {
      await act(async () => {
        for (const key of ['f', 'Escape']) panel.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      })
      expect(mock.resetZoom).not.toHaveBeenCalled()
      expect(mock.feedFish).not.toHaveBeenCalled()
    } finally {
      panel.remove()
    }
  })

  it('resolves the current real Services control for a renderer focus handoff', async () => {
    const getFallback = focusHandoff.get!
    expect(getFallback()).toBeNull()
    const servicesControl = document.createElement('button'); servicesControl.textContent = 'Services'; document.body.append(servicesControl)
    try {
      const ref = { current: servicesControl }
      await act(async () => { root.render(<AquariumScene services={services} paused focusFallbackRef={ref} />) })
      expect(getFallback()).toBe(servicesControl)
      anchor('clown').focus()
      applyFishLinkVisibility(anchor('clown'), false, getFallback())
      expect(document.activeElement).toBe(servicesControl)
      expect(anchor('clown').getAttribute('aria-hidden')).toBe('true')
    } finally { servicesControl.remove() }
  })
  it('keeps a retained focused label keyboard-activatable when no fallback can receive focus', async () => {
    anchor('clown').focus()
    mock.canActivate.mockImplementation(() => applyFishLinkVisibility(anchor('clown'), false, null))
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
    await act(async () => { anchor('clown').dispatchEvent(event) })
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(anchor('clown'))
    expect(anchor('clown').getAttribute('aria-hidden')).toBe('false')
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
    expect(anchor('clown').href).toBe(services[0].url + '/')
    expect(anchor('clown').target).toBe('_blank')
  })
  it('retains the visible fish URL and native default action when DOM rectangles overlap', async () => {
    mock.serviceAt.mockReturnValue('tang')
    let event!: MouseEvent, hrefAtDefault = ''
    await act(async () => { event = pointerClick(anchor('clown')); hrefAtDefault = anchor('clown').href })
    expect(event.defaultPrevented).toBe(false)
    expect(hrefAtDefault).toBe(services[1].url + '/')
    expect(anchor('clown').target).toBe('_blank')
    expect(anchor('clown').rel).toBe('noreferrer')
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('tang')
    expect(document.activeElement).toBe(anchor('tang'))
    expect(anchor('tang').classList.contains('is-acknowledged')).toBe(true)
    expect(anchor('clown').href).toBe(services[1].url + '/')
  })
  it('borrows the new-tab action when a display-only anchor overlaps a linked fish', async () => {
    const displayOnly = { ...services[0], url: '' }
    await act(async () => { root.render(<AquariumScene services={[displayOnly, services[1]]} paused={false} />) })
    mock.serviceAt.mockReturnValue('tang')
    let pointer!: MouseEvent
    await act(async () => { pointer = pointerClick(anchor('clown')) })
    expect(pointer.defaultPrevented).toBe(false)
    expect(anchor('clown').href).toBe(services[1].url + '/')
    expect(anchor('clown').target).toBe('_blank')
    expect(anchor('clown').rel).toBe('noreferrer')
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('tang')

    const keyboard = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
    await act(async () => { anchor('clown').dispatchEvent(keyboard) })
    expect(keyboard.defaultPrevented).toBe(true)
    expect(anchor('clown').hasAttribute('href')).toBe(false)
    expect(anchor('clown').hasAttribute('target')).toBe(false)
    expect(anchor('clown').hasAttribute('rel')).toBe(false)
    expect(mock.focusServiceFish).toHaveBeenLastCalledWith('clown')
  })
  it('blocks covered body points even though a transparent target rectangle is present', async () => {
    mock.serviceAt.mockReturnValue(undefined)
    let event!: MouseEvent
    await act(async () => { event = pointerClick(anchor('clown')) })
    expect(event.defaultPrevented).toBe(true); expect(mock.activate).not.toHaveBeenCalled()
    expect(anchor('clown').href).toBe(services[0].url + '/')
  })
  it.each(['click', 'auxclick', 'contextmenu'])('routes an intercepted caption %s to its native service before body picking', async type => {
    const caption = visibleCaption('tang')
    vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), caption.firstElementChild!, caption, anchor('tang')])
    mock.serviceAt.mockReturnValue(undefined)
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, detail: type === 'contextmenu' ? 0 : 1, button: type === 'auxclick' ? 1 : type === 'contextmenu' ? 2 : 0, clientX: 150, clientY: 200, ctrlKey: true })
    await act(async () => { anchor('clown').dispatchEvent(event) })
    expect(document.elementsFromPoint).toHaveBeenCalledExactlyOnceWith(150, 200)
    expect(mock.canActivate).toHaveBeenCalledExactlyOnceWith('tang')
    expect(mock.serviceAt).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false); expect(event.ctrlKey).toBe(true)
    expect(anchor('clown').href).toBe(services[1].url + '/')
    expect(anchor('clown').target).toBe('_blank'); expect(anchor('clown').rel).toBe('noreferrer')
    if (type === 'contextmenu') expect(mock.activate).not.toHaveBeenCalled()
    else expect(mock.activate).toHaveBeenCalledExactlyOnceWith('tang')
  })
  it('uses native caption paint order rather than service order when captions overlap', async () => {
    const first = visibleCaption('clown'), top = visibleCaption('tang')
    vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), top, first])
    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('tang')
    expect(mock.serviceAt).not.toHaveBeenCalled()
  })
  it.each(['hidden', 'display-none', 'transparent', 'owner-transparent', 'occluded', 'aria-hidden', 'inert', 'hidden-attribute', 'outside-rect', 'empty-rect', 'nonfinite-rect'])('ignores a %s caption and preserves ordinary body picking', async state => {
    const caption = visibleCaption('tang', state === 'outside-rect' ? new DOMRect(300, 300, 80, 24)
      : state === 'empty-rect' ? new DOMRect(150, 200, 0, 0)
        : state === 'nonfinite-rect' ? new DOMRect(Number.NaN, 190, 80, 24) : undefined)
    if (state === 'hidden') caption.style.visibility = 'hidden'
    if (state === 'display-none') caption.style.display = 'none'
    if (state === 'transparent') caption.style.opacity = '0'
    if (state === 'owner-transparent') anchor('tang').style.opacity = '0'
    if (state === 'occluded') anchor('tang').dataset.occluded = 'true'
    if (state === 'aria-hidden') anchor('tang').setAttribute('aria-hidden', 'true')
    if (state === 'inert') anchor('tang').setAttribute('inert', '')
    if (state === 'hidden-attribute') anchor('tang').hidden = true
    vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), caption])
    mock.serviceAt.mockReturnValue('clown')
    let event!: MouseEvent
    await act(async () => { event = pointerClick(anchor('clown')) })
    expect(event.defaultPrevented).toBe(false)
    expect(mock.canActivate).not.toHaveBeenCalled()
    expect(mock.serviceAt).toHaveBeenCalledExactlyOnceWith(150, 200)
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
  })
  it('rejects a visible caption invalidated at activation instead of selecting the body below', async () => {
    const caption = visibleCaption('tang')
    vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), caption])
    mock.canActivate.mockReturnValue(false); mock.serviceAt.mockReturnValue('clown')
    let event!: MouseEvent
    await act(async () => { event = pointerClick(anchor('clown')) })
    expect(event.defaultPrevented).toBe(true)
    expect(mock.canActivate).toHaveBeenCalledExactlyOnceWith('tang')
    expect(mock.serviceAt).not.toHaveBeenCalled(); expect(mock.activate).not.toHaveBeenCalled()
    expect(anchor('clown').href).toBe(services[0].url + '/')
  })
  it('ignores foreign and no-longer-configured caption owners', async () => {
    const caption = visibleCaption('tang')
    const foreign = anchor('tang').cloneNode(true) as HTMLAnchorElement
    document.body.append(foreign)
    const stale = anchor('tang').cloneNode(true) as HTMLAnchorElement
    stale.dataset.serviceId = 'removed-service'; anchor('tang').parentElement!.append(stale)
    try {
      vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), foreign.querySelector('.fish-name')!, stale.querySelector('.fish-name')!, caption])
      await act(async () => { pointerClick(anchor('clown')) })
      expect(mock.canActivate).toHaveBeenCalledExactlyOnceWith('tang')
      expect(mock.activate).toHaveBeenCalledExactlyOnceWith('tang')
    } finally { foreign.remove(); stale.remove() }
  })
  it('preserves fallback pointer and keyboard links without consulting stale scene captions', async () => {
    const caption = visibleCaption('tang')
    vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), caption])
    mock.canActivate.mockReturnValue(false)
    await act(async () => { focusHandoff.status!('failed') })
    let pointer!: MouseEvent
    const keyboard = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
    await act(async () => { pointer = pointerClick(anchor('clown')); anchor('clown').dispatchEvent(keyboard) })
    expect(pointer.defaultPrevented).toBe(false); expect(keyboard.defaultPrevented).toBe(false)
    expect(anchor('clown').href).toBe(services[0].url + '/')
    expect(document.elementsFromPoint).not.toHaveBeenCalled()
    expect(mock.canActivate).not.toHaveBeenCalled(); expect(mock.serviceAt).not.toHaveBeenCalled()
  })
  it('rechecks label visibility at activation and keeps keyboard activation native', async () => {
    mock.canActivate.mockReturnValue(false)
    let covered!: MouseEvent
    await act(async () => { covered = pointerClick(anchor('clown').querySelector('.fish-name')!) })
    expect(covered.defaultPrevented).toBe(true); expect(mock.activate).not.toHaveBeenCalled()
    mock.canActivate.mockReturnValue(true)
    const keyboard = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
    await act(async () => { anchor('clown').dispatchEvent(keyboard) })
    expect(keyboard.defaultPrevented).toBe(false); expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
    expect(mock.serviceAt).not.toHaveBeenCalled()
    expect(document.elementsFromPoint).not.toHaveBeenCalled()
  })
  it('preserves middle-click native behavior and selects only its nearest visible fish', async () => {
    mock.serviceAt.mockReturnValue('tang'); let event!: MouseEvent
    await act(async () => { event = pointerClick(anchor('clown'), 1) })
    expect(event.defaultPrevented).toBe(false); expect(mock.activate).toHaveBeenCalledExactlyOnceWith('tang')
  })
  it('keeps a native context-menu URL stable after timers and resolves the next keyboard action afresh', async () => {
    vi.useFakeTimers()
    try {
      mock.serviceAt.mockReturnValue('tang')
      const context = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 200 })
      await act(async () => { anchor('clown').dispatchEvent(context) })
      expect(context.defaultPrevented).toBe(false)
      expect(anchor('clown').href).toBe(services[1].url + '/')
      await act(async () => { vi.advanceTimersByTime(30_000) })
      expect(anchor('clown').href).toBe(services[1].url + '/')
      expect(mock.activate).not.toHaveBeenCalled()
      const keyboard = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
      await act(async () => { anchor('clown').dispatchEvent(keyboard) })
      expect(keyboard.defaultPrevented).toBe(false)
      expect(anchor('clown').href).toBe(services[0].url + '/')
      expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
    } finally { vi.useRealTimers() }
  })
  it('re-picks the target after a context menu instead of reusing its borrowed URL', async () => {
    mock.serviceAt.mockReturnValue('tang')
    await act(async () => { anchor('clown').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 200 })) })
    mock.serviceAt.mockReturnValue('clown')
    let event!: MouseEvent
    await act(async () => { event = pointerClick(anchor('clown')) })
    expect(event.defaultPrevented).toBe(false)
    expect(anchor('clown').href).toBe(services[0].url + '/')
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
  })
  it('keeps an intercepted caption context URL stable and resolves the next keyboard action afresh', async () => {
    const caption = visibleCaption('tang')
    vi.mocked(document.elementsFromPoint).mockReturnValue([anchor('clown'), caption])
    vi.useFakeTimers()
    try {
      const context = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 200 })
      await act(async () => { anchor('clown').dispatchEvent(context) })
      expect(context.defaultPrevented).toBe(false)
      expect(anchor('clown').href).toBe(services[1].url + '/')
      await act(async () => { vi.advanceTimersByTime(30_000) })
      expect(anchor('clown').href).toBe(services[1].url + '/')
      expect(mock.activate).not.toHaveBeenCalled()
      const keyboard = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
      await act(async () => { anchor('clown').dispatchEvent(keyboard) })
      expect(keyboard.defaultPrevented).toBe(false)
      expect(anchor('clown').href).toBe(services[0].url + '/')
      expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
      expect(document.elementsFromPoint).toHaveBeenCalledOnce()
    } finally { vi.useRealTimers() }
  })
  it('does not expose a native link context menu through foreground reef', async () => {
    mock.serviceAt.mockReturnValue(undefined)
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, detail: 0, clientX: 150, clientY: 200 })
    await act(async () => { anchor('clown').dispatchEvent(event) })
    expect(event.defaultPrevented).toBe(true); expect(mock.activate).not.toHaveBeenCalled()
  })
})

describe('AQ-13 hover/focus affordances', () => {
  it('renders one aria-hidden tooltip per fish link with the same service name as its caption', () => {
    for (const service of services) {
      const link = anchor(service.id)
      const tooltip = link.querySelector<HTMLElement>('.fish-link-tooltip')
      expect(tooltip).not.toBeNull()
      expect(tooltip!.textContent).toBe(service.name)
      expect(tooltip!.getAttribute('aria-hidden')).toBe('true')
      expect(link.querySelector('.fish-name')!.textContent).toContain(service.name)
      // The tooltip is a visual duplicate, not a second accessible name.
      expect(link.getAttribute('aria-label')).toBe(`Open ${service.name} in a new tab`)
    }
  })
  it('leaves the tooltip untouched when a fish is occluded — suppression is CSS-only', () => {
    const link = anchor('clown')
    const tooltip = link.querySelector<HTMLElement>('.fish-link-tooltip')!
    applyFishLinkVisibility(link, false, null)
    expect(link.dataset.occluded).toBe('true')
    expect(link.getAttribute('aria-hidden')).toBe('true')
    expect(link.tabIndex).toBe(-1)
    expect(tooltip.textContent).toBe('Home')
    expect(tooltip.style.visibility).toBe('')
    expect(tooltip.style.display).toBe('')
  })
  it('keeps the native anchor contract with the tooltip present', () => {
    const link = anchor('tang')
    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noreferrer')
    expect(link.href).toBe(services[1].url + '/')
    expect(link.querySelectorAll('.fish-link-tooltip')).toHaveLength(1)
  })
})

describe('debug FPS counter badge (AQ-83 AC #2/#3/#4)', () => {
  function badge() { return container.querySelector<HTMLElement>('.fps-counter-badge') }

  it('renders no badge when the counter is disabled', () => {
    expect(badge()).toBeNull()
  })

  it('renders no badge in server HTML even when the counter is enabled (hydration #418)', async () => {
    // SSR runs no effects, so `mounted` stays false and the badge is
    // absent — exactly what the first client render must produce, or React
    // hydration fails (badge present on the client, absent in SSR HTML).
    const { renderToString } = await import('react-dom/server')
    const html = renderToString(<AquariumScene services={services} paused={false} fpsCounterEnabled />)
    expect(html).not.toContain('fps-counter-badge')
  })

  it('renders a compact badge with a dash before the first sample', async () => {
    await act(async () => { root.render(<AquariumScene services={services} paused={false} fpsCounterEnabled />) })
    expect(badge()).not.toBeNull()
    expect(badge()!.textContent).toBe('—')
    expect(badge()!.getAttribute('aria-hidden')).toBe('true')
  })

  it('updates the badge text from renderer samples without a React re-render', async () => {
    await act(async () => { root.render(<AquariumScene services={services} paused={false} fpsCounterEnabled />) })
    const push = frameRateHandoff.onFrameRate!
    expect(push).toBeDefined()
    act(() => { push({ fps: 60, frameTimeMs: 16.7 }) })
    expect(badge()!.textContent).toBe('60 FPS · 16.7 ms')
    act(() => { push({ fps: 30, frameTimeMs: 33.3 }) })
    expect(badge()!.textContent).toBe('30 FPS · 33.3 ms')
  })

  it('shows Paused when sampling stops while paused', async () => {
    await act(async () => { root.render(<AquariumScene services={services} paused fpsCounterEnabled />) })
    act(() => { frameRateHandoff.onFrameRate!(null) })
    expect(badge()!.textContent).toBe('Paused')
  })

  it('shows Suspended when sampling stops while the tab is hidden', async () => {
    await act(async () => { root.render(<AquariumScene services={services} paused={false} fpsCounterEnabled />) })
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    try {
      act(() => { frameRateHandoff.onFrameRate!(null) })
      expect(badge()!.textContent).toBe('Suspended')
    } finally {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    }
  })

  it('does not interfere with fish-link activation while the badge is mounted', async () => {
    await act(async () => { root.render(<AquariumScene services={services} paused={false} fpsCounterEnabled />) })
    act(() => { frameRateHandoff.onFrameRate!({ fps: 60, frameTimeMs: 16.7 }) })
    mock.serviceAt.mockReturnValue('clown')
    const event = pointerClick(anchor('clown'))
    expect(event.defaultPrevented).toBe(false)
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
    expect(badge()!.textContent).toBe('60 FPS · 16.7 ms')
  })
})

describe('glassmorphic status dot and click-to-focus inspect card (AQ-97 AC #3/#4 & AQ-100 AC #1/#2/#3)', () => {
  it('renders a status indicator dot inside each fish pill and opens/resets the fish inspect card', async () => {
    expect(anchor('clown').querySelector('.fish-name .fish-status-dot')).not.toBeNull()
    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })
    expect(mock.focusServiceFish).toHaveBeenCalledWith('clown')
    const card = container.querySelector<HTMLElement>('.fish-inspect-card')
    expect(card).not.toBeNull()
    expect(card!.textContent).toContain('Home')
    const launch = card!.querySelector<HTMLAnchorElement>('.fish-inspect-launch')!
    expect(launch.href).toBe(services[0].url + '/')

    const resetBtn = card!.querySelector<HTMLButtonElement>('.fish-inspect-reset')!
    await act(async () => { resetBtn.click() })
    expect(mock.resetZoom).toHaveBeenCalled()
    expect(container.querySelector('.fish-inspect-card')).toBeNull()
  })
})

describe('aquarium stick-on LCD thermometer display (AQ-15 AC #1/#2/#3/#4)', () => {
  function thermometer() {
    return container.querySelector<HTMLElement>('.aquarium-thermometer')
  }

  it('defers rendering the thermometer until mount so SSR HTML stays hydration-safe', async () => {
    const { renderToString } = await import('react-dom/server')
    const html = renderToString(
      <AquariumScene
        services={services}
        paused={false}
        thermometerPlacement="front"
        thermometerReading={{
          status: 'fresh',
          sensorId: 'coretemp.0:package-id-0',
          chip: 'coretemp',
          label: 'Package id 0',
          value: 28.1,
          unit: '°C',
          observedAt: '2026-11-14T20:00:00.000Z',
          ageMs: 250,
        }}
      />,
    )
    expect(html).not.toContain('aquarium-thermometer')
  })

  it('switches between front glass, side glass, and hidden while rendering live, stale, and unavailable LCD states', async () => {
    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          thermometerPlacement="front"
          thermometerReading={{
            status: 'fresh',
            sensorId: 'coretemp.0:package-id-0',
            chip: 'coretemp',
            label: 'Package id 0',
            value: 28.1,
            unit: '°C',
            observedAt: '2026-11-14T20:00:00.000Z',
            ageMs: 250,
          }}
        />,
      )
    })
    expect(thermometer()?.dataset.placement).toBe('front')
    expect(thermometer()?.dataset.status).toBe('fresh')
    expect(thermometer()?.querySelector('.sr-only')?.textContent).toContain('28.1°C')
    expect(thermometer()?.querySelector('.thermometer-status-annunciator')).toBeNull()
    expect(thermometer()?.querySelector('.thermometer-metal-block')).not.toBeNull()
    expect(thermometer()?.querySelectorAll('.lcd-segment.is-lit')).toHaveLength(19)

    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          thermometerPlacement="side"
          thermometerReading={{
            status: 'stale',
            sensorId: 'coretemp.0:package-id-0',
            chip: 'coretemp',
            label: 'Package id 0',
            value: 27.5,
            unit: '°C',
            observedAt: '2026-11-14T19:57:00.000Z',
            ageMs: 180_000,
          }}
        />,
      )
    })
    expect(thermometer()?.dataset.placement).toBe('side')
    expect(thermometer()?.dataset.status).toBe('stale')
    expect(thermometer()?.querySelector('.thermometer-status-annunciator')?.textContent).toBe('STALE · 3m')

    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          thermometerPlacement="front"
          thermometerReading={{
            status: 'unavailable',
            sensorId: 'coretemp.0:package-id-0',
            unit: '°C',
            message: 'Sensor offline',
          }}
        />,
      )
    })
    expect(thermometer()?.dataset.status).toBe('unavailable')
    expect(thermometer()?.querySelector('.thermometer-status-annunciator')?.textContent).toBe('UNAVAILABLE')
    expect(thermometer()?.querySelector('.sr-only')?.textContent).toContain('--.-°C')
    expect(thermometer()?.querySelectorAll('.lcd-segment.is-lit')).toHaveLength(8)

    await act(async () => {
      root.render(
        <AquariumScene services={services} paused={false} thermometerPlacement="hidden" />,
      )
    })
    expect(thermometer()).toBeNull()
  })

  it('keeps fish links clickable when the thermometer is displayed on glass', async () => {
    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          thermometerPlacement="front"
          thermometerReading={{
            status: 'fresh',
            sensorId: 'coretemp.0:package-id-0',
            chip: 'coretemp',
            label: 'Package id 0',
            value: 28.1,
            unit: '°C',
            observedAt: '2026-11-14T20:00:00.000Z',
            ageMs: 100,
          }}
        />,
      )
    })
    mock.serviceAt.mockReturnValue('clown')
    let event!: MouseEvent
    await act(async () => {
      event = pointerClick(anchor('clown'))
    })
    expect(event.defaultPrevented).toBe(false)
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
  })

  it('hides the 2D acrylic thermometer markup when inScene is true while preserving accessible live text (AQ-176)', async () => {
    const { AquariumThermometer } = await import('./AquariumThermometer')
    await act(async () => {
      root.render(
        <AquariumThermometer
          placement="front"
          sensorId="coretemp.0:package-id-0"
          inScene
          reading={{
            status: 'fresh',
            sensorId: 'coretemp.0:package-id-0',
            chip: 'coretemp',
            label: 'Package id 0',
            value: 52.3,
            unit: '°C',
            observedAt: '2026-12-26T18:00:00.000Z',
            ageMs: 100,
          }}
        />,
      )
    })
    expect(container.querySelector('.aquarium-thermometer')).toBeNull()
    expect(container.querySelector('svg')).toBeNull()
    const sr = container.querySelector<HTMLElement>('section.sr-only[aria-label="Aquarium CPU thermometer"]')
    expect(sr).not.toBeNull()
    expect(sr?.dataset.status).toBe('fresh')
    expect(sr?.textContent).toContain('52.3°C')
  })
})

describe('unlinked fish label visibility (AQ-89.1)', () => {
  it('omits show-unlinked-labels class by default and applies it when opted in', async () => {
    const scene = container.querySelector('.aquarium-scene')!
    expect(scene.classList.contains('show-unlinked-labels')).toBe(false)

    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} showUnlinkedLabels />)
    })
    expect(scene.classList.contains('show-unlinked-labels')).toBe(true)
  })
})

describe('predation toast and grouper stomach contents (AQ-151)', () => {
  it('shows a dismissible predation toast and stomach contents on the grouper inspect card', async () => {
    const grouperServices: ServiceConfig[] = [
      ...services,
      { id: 'grouper', name: 'Big Red', url: '', fishId: 'flagtail-grouper', isExample: false },
    ]
    const eaten = [{
      serviceId: 'clown',
      serviceName: 'Home',
      url: services[0].url,
      domain: new URL(services[0].url).hostname,
      preySpeciesId: 'ocellaris-clownfish',
      predatorServiceId: 'grouper',
      predatorName: 'Big Red',
      eatenAtMs: 5000,
    }]
    const onRestockEatenFish = vi.fn()
    await act(async () => {
      root.render(
        <AquariumScene
          services={grouperServices}
          paused={false}
          predationEnabled
          eatenServices={eaten}
          onRestockEatenFish={onRestockEatenFish}
        />,
      )
    })

    const toast = container.querySelector('.aquarium-toast')
    expect(toast).not.toBeNull()
    expect(toast!.textContent).toContain('Big Red')
    expect(toast!.textContent).toContain('Home')
    expect(toast!.textContent).toContain('410 Gone')

    mock.serviceAt.mockReturnValue('grouper')
    await act(async () => { pointerClick(anchor('grouper')) })
    const card = container.querySelector('.fish-inspect-card')
    expect(card).not.toBeNull()
    expect(card!.textContent).toContain('Stomach contents: Home')

    const dismissBtn = container.querySelector<HTMLButtonElement>('.aquarium-toast-dismiss')!
    await act(async () => { dismissBtn.click() })
    expect(container.querySelector('.aquarium-toast')).toBeNull()
  })
})

describe('interactive fish feeding controls (AQ-154)', () => {
  it('uses the selected food immediately for F and the Feed signal on WebGPU (AQ-202)', async () => {
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    const available = vi.fn()
    try {
      await act(async () => {
        root.render(<AquariumScene key="aq202-webgpu" services={services} paused={false} foodMode="algae-wafers" onFoodChooserAvailable={available} />)
      })
      await vi.waitFor(() => expect(available).toHaveBeenLastCalledWith(true))
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }))
      })
      expect(mock.feedFish).toHaveBeenLastCalledWith({ mode: 'algae-wafers' })

      await act(async () => {
        root.render(<AquariumScene key="aq202-webgpu" services={services} paused={false} foodMode="plankton" feedSignal={1} onFoodChooserAvailable={available} />)
      })
      expect(mock.feedFish).toHaveBeenLastCalledWith({ mode: 'plankton' })
      await act(async () => {
        root.render(<AquariumScene key="aq202-webgpu" services={services} paused foodMode="plankton" feedSignal={2} onFoodChooserAvailable={available} />)
      })
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }))
      })
      expect(mock.feedFish).toHaveBeenCalledTimes(2)
    } finally {
      Reflect.deleteProperty(navigator, 'gpu')
    }
  })

  it('triggers controller.feedFish and onFeedDropped when feedSignal increments while active, and ignores when paused', async () => {
    const onFeedDropped = vi.fn()
    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} feedSignal={1} onFeedDropped={onFeedDropped} />)
    })
    expect(mock.feedFish).toHaveBeenCalledTimes(1)
    expect(onFeedDropped).toHaveBeenCalledTimes(1)

    await act(async () => {
      root.render(<AquariumScene services={services} paused feedSignal={2} onFeedDropped={onFeedDropped} />)
    })
    expect(mock.feedFish).toHaveBeenCalledTimes(1)
    expect(onFeedDropped).toHaveBeenCalledTimes(1)
  })

  it('supports the F keyboard shortcut with pointer targeting while ignoring modifiers, inputs, open dialogs, and pause', async () => {
    const onFeedDropped = vi.fn()
    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} onFeedDropped={onFeedDropped} />)
    })
    const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 420, clientY: 160 }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }))
    })
    expect(mock.feedFish).toHaveBeenLastCalledWith({ clientX: 420, clientY: 160 })
    expect(onFeedDropped).toHaveBeenCalledTimes(1)

    // Modifier chords (e.g., browser Find) must never drop food.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', metaKey: true, bubbles: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true }))
    })
    expect(mock.feedFish).toHaveBeenCalledTimes(1)

    // Typing inside an input or having an open dialog blocks the shortcut.
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    try {
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }))
      })
      expect(mock.feedFish).toHaveBeenCalledTimes(1)
    } finally {
      input.remove()
    }

    const dialog = document.createElement('dialog')
    dialog.setAttribute('open', '')
    document.body.append(dialog)
    try {
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }))
      })
      expect(mock.feedFish).toHaveBeenCalledTimes(1)
    } finally {
      dialog.remove()
    }
  })

  it('drops food when tapping the upper water-surface zone unzoomed, without breaking lower clicks or zoom reset', async () => {
    const onFeedDropped = vi.fn()
    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} onFeedDropped={onFeedDropped} />)
    })
    const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
    vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))

    // Lower tank click should not drop food.
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
    })
    expect(mock.feedFish).not.toHaveBeenCalled()

    // Upper 20% water-surface tap drops food at cursor coordinates.
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 640, clientY: 90 }))
    })
    expect(mock.feedFish).toHaveBeenCalledExactlyOnceWith({ clientX: 640, clientY: 90 })
    expect(onFeedDropped).toHaveBeenCalledTimes(1)

    // When a fish is focused/zoomed, tapping resets zoom instead of dropping food.
    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 640, clientY: 90 }))
    })
    expect(mock.resetZoom).toHaveBeenCalled()
    expect(mock.feedFish).toHaveBeenCalledTimes(1)
  })

  it('maps upper-water tap-to-feed along the rotated tank top edge inside a +90deg mobile stage (AQ-159)', async () => {
    const onFeedDropped = vi.fn()
    const stage = document.createElement('div')
    stage.className = 'aquarium-stage'
    stage.dataset.stageRotated = 'true'
    container.append(stage)
    const rotatedRoot = createRoot(stage)
    try {
      await act(async () => {
        rotatedRoot.render(<AquariumScene services={services} paused={false} onFeedDropped={onFeedDropped} />)
      })
      const scene = stage.querySelector<HTMLElement>('.aquarium-scene')!
      // Physical 402x874 portrait box for a +90deg-rotated 874x402 landscape stage:
      // tank top (water surface, localY <= 80.4) sits at physical right edge (clientX >= 321.6).
      vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 402, 874))

      // Physical top edge (clientY=40, clientX=150) is left mid-depth (localX=40, localY=252) -> no feed.
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 150, clientY: 40 }))
      })
      expect(mock.feedFish).not.toHaveBeenCalled()

      // Physical right edge (clientX=360, clientY=420) is upper water surface (localX=420, localY=42 <= 80.4) -> feed!
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 360, clientY: 420 }))
      })
      expect(mock.feedFish).toHaveBeenCalledExactlyOnceWith({ clientX: 360, clientY: 420 })
      expect(onFeedDropped).toHaveBeenCalledTimes(1)
    } finally {
      await act(async () => rotatedRoot.unmount())
      stage.remove()
    }
  })

  it('notifies onFishActivated synchronously when a visible fish is clicked while active, and skips when paused (AQ-181)', async () => {
    const onFishActivated = vi.fn()
    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} onFishActivated={onFishActivated} />)
    })

    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })
    expect(onFishActivated).toHaveBeenCalledExactlyOnceWith('clown')

    // Covered / non-visible body point does not fire startle audio cue.
    mock.serviceAt.mockReturnValue(undefined)
    await act(async () => { pointerClick(anchor('clown')) })
    expect(onFishActivated).toHaveBeenCalledTimes(1)

    // While paused, clicking a fish does not fire startle audio cue.
    await act(async () => {
      root.render(<AquariumScene services={services} paused onFishActivated={onFishActivated} />)
    })
    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })
    expect(onFishActivated).toHaveBeenCalledTimes(1)
  })
})

describe('low-priority Tridacna clam tap routing (AQ-173)', () => {
  it('routes lower-tank clicks to tapClamAt only after fish links, inspect cards, HUD buttons, and upper-water feeding', async () => {
    const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
    vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))

    // Lower-right tank click forwards to tapClamAt when unzoomed and active.
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1120, clientY: 720 }))
    })
    expect(mock.tapClamAt).toHaveBeenCalledExactlyOnceWith(1120, 720)
    expect(mock.feedFish).not.toHaveBeenCalled()

    // Upper-water tap-to-feed takes priority over clam taps.
    mock.tapClamAt.mockClear()
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 640, clientY: 90 }))
    })
    expect(mock.feedFish).toHaveBeenCalledTimes(1)
    expect(mock.tapClamAt).not.toHaveBeenCalled()

    // Fish link click takes strict priority over clam taps.
    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })
    expect(mock.activate).toHaveBeenCalledExactlyOnceWith('clown')
    expect(mock.tapClamAt).not.toHaveBeenCalled()

    // While a fish inspect card is active, clicking the background resets view instead of tapping the clam.
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1120, clientY: 720 }))
    })
    expect(mock.resetZoom).toHaveBeenCalled()
    expect(mock.tapClamAt).not.toHaveBeenCalled()

    // While zoomed in without a focused fish, clicking the clam flinches it without resetting zoom;
    // clicking open water resets zoom as usual.
    mock.resetZoom.mockClear()
    const zoomInBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!
    await act(async () => { zoomInBtn.click() })
    expect(mock.tapClamAt).not.toHaveBeenCalled()

    mock.tapClamAt.mockReturnValueOnce(true)
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1120, clientY: 720 }))
    })
    expect(mock.tapClamAt).toHaveBeenCalledExactlyOnceWith(1120, 720)
    expect(mock.resetZoom).not.toHaveBeenCalled()

    mock.tapClamAt.mockReturnValueOnce(false)
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 500 }))
    })
    expect(mock.resetZoom).toHaveBeenCalledTimes(1)

    // Paused state never invokes tapClamAt.
    mock.tapClamAt.mockClear()
    await act(async () => {
      root.render(<AquariumScene services={services} paused />)
    })
    await act(async () => {
      scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1120, clientY: 720 }))
    })
    expect(mock.tapClamAt).not.toHaveBeenCalled()
  })
})

describe('AQ-175 pointer curiosity, glass double-tap ripple, and priority/suspension', () => {
  it('forwards calm open-water pointer presence and clears on HUD/link/equipment hover, upper edge, drag, or leave', async () => {
    const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
    vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))

    // Open mid-tank water -> forwards pointer coordinates.
    await act(async () => {
      scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 480, pointerType: 'mouse', buttons: 0 }))
    })
    expect(mock.setPointerPresence).toHaveBeenLastCalledWith({ clientX: 700, clientY: 480 })

    // Upper surface strip (localY < 16% height) -> clears presence.
    await act(async () => {
      scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 60, pointerType: 'mouse', buttons: 0 }))
    })
    expect(mock.setPointerPresence).toHaveBeenLastCalledWith(null)

    // Hovering a fish link -> clears presence.
    await act(async () => {
      anchor('tang').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 480, pointerType: 'mouse', buttons: 0 }))
    })
    expect(mock.setPointerPresence).toHaveBeenLastCalledWith(null)

    // Active drag (buttons = 1) -> clears presence.
    await act(async () => {
      scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 480, pointerType: 'mouse', buttons: 1 }))
    })
    expect(mock.setPointerPresence).toHaveBeenLastCalledWith(null)

    // Hovering over the circulation pump rect -> clears presence.
    const pump = document.createElement('aside')
    pump.className = 'network-pump'
    document.body.append(pump)
    vi.spyOn(pump, 'getBoundingClientRect').mockReturnValue(new DOMRect(1220, 740, 184, 120))
    try {
      await act(async () => {
        scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 1300, clientY: 790, pointerType: 'mouse', buttons: 0 }))
      })
      expect(mock.setPointerPresence).toHaveBeenLastCalledWith(null)
    } finally {
      pump.remove()
    }

    // Leaving scene clears presence.
    await act(async () => {
      scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 480, pointerType: 'mouse', buttons: 0 }))
      scene.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }))
    })
    expect(mock.setPointerPresence).toHaveBeenLastCalledWith(null)
  })

  it('triggers a concentric glass-tap ripple and tapGlass only on intentional open mid/lower double-taps, keeping higher-priority gestures intact', async () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(10_000)
      const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
      vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))

      // Single click on mid/lower glass -> no glass tap yet.
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 640, clientY: 520 }))
      })
      expect(mock.tapGlass).not.toHaveBeenCalled()
      expect(container.querySelector('.glass-tap-ripple')).toBeNull()

      // Quick second click at the same spot -> triggers glass tap + concentric ripple.
      vi.setSystemTime(10_180)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 644, clientY: 522 }))
      })
      expect(mock.tapGlass).toHaveBeenCalledExactlyOnceWith({ clientX: 644, clientY: 522 })
      const ripple = container.querySelector<HTMLElement>('.glass-tap-ripple')
      expect(ripple).not.toBeNull()
      expect(ripple!.style.transform).toBe('translate3d(644px, 522px, 0)')
      expect(ripple!.querySelectorAll('.glass-tap-ring')).toHaveLength(2)

      // Ripple cleans itself up cleanly after its animation lifetime.
      await act(async () => { vi.advanceTimersByTime(800) })
      expect(container.querySelector('.glass-tap-ripple')).toBeNull()

      // Double-click in the upper 20% feeding zone drops food, NEVER triggers glass tap.
      vi.setSystemTime(12_000)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 640, clientY: 90 }))
      })
      vi.setSystemTime(12_150)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 640, clientY: 90 }))
      })
      expect(mock.feedFish).toHaveBeenCalledTimes(2)
      expect(mock.tapGlass).toHaveBeenCalledTimes(1)

      // Double-click over a fish body (`serviceAt` returns a fish) never triggers glass tap.
      vi.setSystemTime(14_000)
      mock.serviceAt.mockReturnValue('tang')
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 500, clientY: 520 }))
      })
      vi.setSystemTime(14_150)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 500, clientY: 520 }))
      })
      expect(mock.tapGlass).toHaveBeenCalledTimes(1)
      mock.serviceAt.mockReturnValue(undefined)

      // Double-click over the powerhead (`.network-pump`) never triggers glass tap.
      const pump = document.createElement('aside')
      pump.className = 'network-pump'
      document.body.append(pump)
      vi.spyOn(pump, 'getBoundingClientRect').mockReturnValue(new DOMRect(1220, 740, 184, 120))
      try {
        vi.setSystemTime(16_000)
        await act(async () => {
          scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1300, clientY: 790 }))
        })
        vi.setSystemTime(16_150)
        await act(async () => {
          scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 1300, clientY: 790 }))
        })
        expect(mock.tapGlass).toHaveBeenCalledTimes(1)
      } finally {
        pump.remove()
      }

      // Pointer drag (> 10 px) never triggers glass tap.
      vi.setSystemTime(18_000)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 520, clientY: 520 }))
      })
      vi.setSystemTime(18_120)
      await act(async () => {
        scene.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 520, clientY: 520 }))
        scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 560, clientY: 520 }))
        scene.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: 560, clientY: 520 }))
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 560, clientY: 520 }))
      })
      expect(mock.tapGlass).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('positions glass-tap ripples in rotated local stage coordinates on portrait 402x874 mobile (AQ-159)', async () => {
    vi.useFakeTimers()
    const stage = document.createElement('div')
    stage.className = 'aquarium-stage'
    stage.dataset.stageRotated = 'true'
    container.append(stage)
    const rotatedRoot = createRoot(stage)
    try {
      vi.setSystemTime(20_000)
      await act(async () => {
        rotatedRoot.render(<AquariumScene services={services} paused={false} />)
      })
      const scene = stage.querySelector<HTMLElement>('.aquarium-scene')!
      vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 402, 874))

      // Physical (clientX=160, clientY=420) maps under +90deg rotation to localX=420, localY=402-160=242 (60% depth -> open mid/lower glass).
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 160, clientY: 420 }))
      })
      vi.setSystemTime(20_160)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 160, clientY: 420 }))
      })
      expect(mock.tapGlass).toHaveBeenCalledExactlyOnceWith({ clientX: 160, clientY: 420 })
      const ripple = stage.querySelector<HTMLElement>('.glass-tap-ripple')
      expect(ripple).not.toBeNull()
      expect(ripple!.style.transform).toBe('translate3d(420px, 242px, 0)')
    } finally {
      vi.useRealTimers()
      await act(async () => rotatedRoot.unmount())
      stage.remove()
    }
  })

  it('suspends pointer curiosity and glass taps during Pause, Settings toggle off, open dialogs, and prefers-reduced-motion', async () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(30_000)
      const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
      vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))

      // 1. Settings toggle disabled -> blocks pointer presence and glass double-tap.
      await act(async () => {
        root.render(<AquariumScene services={services} paused={false} pointerReactionsEnabled={false} />)
      })
      expect(mock.setPointerReactionsEnabled).toHaveBeenLastCalledWith(false)
      await act(async () => {
        scene.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 480, pointerType: 'mouse', buttons: 0 }))
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
      })
      vi.setSystemTime(30_140)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
      })
      expect(mock.setPointerPresence).toHaveBeenLastCalledWith(null)
      expect(mock.tapGlass).not.toHaveBeenCalled()

      // 2. Paused -> clears any active ripple and suspends reactions.
      await act(async () => {
        root.render(<AquariumScene services={services} paused={false} pointerReactionsEnabled />)
      })
      vi.setSystemTime(32_000)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
      })
      vi.setSystemTime(32_140)
      await act(async () => {
        scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
      })
      expect(container.querySelector('.glass-tap-ripple')).not.toBeNull()

      await act(async () => {
        root.render(<AquariumScene services={services} paused pointerReactionsEnabled />)
      })
      expect(mock.setPointerReactionsEnabled).toHaveBeenLastCalledWith(false)
      expect(container.querySelector('.glass-tap-ripple')).toBeNull()

      // 3. Open <dialog open> -> suspends reactions immediately.
      await act(async () => {
        root.render(<AquariumScene services={services} paused={false} pointerReactionsEnabled />)
      })
      expect(mock.setPointerReactionsEnabled).toHaveBeenLastCalledWith(true)
      const dialog = document.createElement('dialog')
      dialog.setAttribute('open', '')
      document.body.append(dialog)
      try {
        await act(async () => { await Promise.resolve() })
        expect(mock.setPointerReactionsEnabled).toHaveBeenLastCalledWith(false)
        vi.setSystemTime(34_000)
        await act(async () => {
          scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
        })
        vi.setSystemTime(34_140)
        await act(async () => {
          scene.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 500 }))
        })
        expect(mock.tapGlass).toHaveBeenCalledTimes(1)
      } finally {
        dialog.remove()
      }

      // 4. prefers-reduced-motion: reduce -> suspends reactions immediately.
      const listeners = new Set<() => void>()
      const mediaQuery = {
        matches: true,
        addEventListener: (_: string, cb: () => void) => listeners.add(cb),
        removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
      }
      vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery as unknown as MediaQueryList)
      const rmHost = document.createElement('div')
      document.body.append(rmHost)
      const rmRoot = createRoot(rmHost)
      try {
        await act(async () => {
          rmRoot.render(<AquariumScene services={services} paused={false} pointerReactionsEnabled />)
        })
        expect(mock.setPointerReactionsEnabled).toHaveBeenLastCalledWith(false)
      } finally {
        await act(async () => rmRoot.unmount())
        rmHost.remove()
      }
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('follow-cam fish tracking and species field-guide inspection (AQ-178)', () => {
  const rosterServices: ServiceConfig[] = [
    { id: 'clown', fishId: 'ocellaris-clownfish', name: 'Home', url: 'https://home.example.test', isExample: false },
    { id: 'blue-tang', fishId: 'blue-tang', name: 'Reef Scout', url: '', isExample: false },
    { id: 'tang', fishId: 'yellow-tang', name: 'Photos', url: 'https://photos.example.test', isExample: false },
  ]

  it('renders species field-guide metadata, live behavior activity, Follow toggle, and Open service action', async () => {
    mock.getFishInspectionInfo.mockImplementation((id) => ({
      serviceId: id,
      speciesId: id === 'blue-tang' ? 'blue-tang' : id === 'tang' ? 'yellow-tang' : 'ocellaris-clownfish',
      activity: id === 'blue-tang' ? 'Cruising' : id === 'tang' ? 'Grazing' : 'Hosting',
      behaviorState: id === 'tang' ? 'forage' : 'swim',
      following: true,
      presentInTank: true,
      eaten: false,
    }))
    await act(async () => { root.render(<AquariumScene services={rosterServices} paused={false} />) })

    mock.serviceAt.mockReturnValue('clown')
    let clickEvent!: MouseEvent
    await act(async () => { clickEvent = pointerClick(anchor('clown')) })
    // Direct linked fish click retains native navigation without delay.
    expect(clickEvent.defaultPrevented).toBe(false)
    expect(mock.focusServiceFish).toHaveBeenCalledWith('clown')

    const card = container.querySelector<HTMLElement>('.fish-inspect-card')!
    expect(card).not.toBeNull()
    expect(card.classList.contains('is-following')).toBe(true)
    expect(card.querySelector<HTMLImageElement>('.fish-inspect-thumb img')?.getAttribute('src')).toBe('/fish/ocellaris-clownfish.webp')
    expect(card.querySelector('.fish-inspect-species')?.textContent).toBe('Ocellaris clownfish')
    expect(card.querySelector<HTMLElement>('.fish-inspect-scientific')?.textContent).toBe('Amphiprion ocellaris')
    expect(card.querySelector('.fish-inspect-habitat')?.textContent).toContain('anemones')
    expect(card.querySelector('.fish-inspect-activity')?.textContent).toContain('Hosting')

    const launch = card.querySelector<HTMLAnchorElement>('.fish-inspect-launch')!
    expect(launch.href).toBe('https://home.example.test/')
    expect(launch.textContent).toContain('Open service')

    const followBtn = card.querySelector<HTMLButtonElement>('.fish-inspect-follow')!
    expect(followBtn.getAttribute('aria-pressed')).toBe('true')
    expect(followBtn.textContent).toContain('Following')

    // Toggling Following off stops camera tracking without closing the field guide.
    await act(async () => { followBtn.click() })
    expect(mock.stopFollowingFish).toHaveBeenCalledTimes(1)
    expect(followBtn.getAttribute('aria-pressed')).toBe('false')
    expect(followBtn.textContent).toContain('Follow')
    expect(container.querySelector('.fish-inspect-card')).not.toBeNull()

    // Toggling Follow back on re-locks follow-cam tracking.
    await act(async () => { followBtn.click() })
    expect(mock.followServiceFish).toHaveBeenCalledWith('clown')
    expect(followBtn.getAttribute('aria-pressed')).toBe('true')
  })

  it('cycles Previous/Next across non-eaten fish with wrap-around and updates taxonomy, habitat, and live activity', async () => {
    mock.getFishInspectionInfo.mockImplementation((id) => ({
      serviceId: id,
      speciesId: id === 'blue-tang' ? 'blue-tang' : id === 'tang' ? 'yellow-tang' : 'ocellaris-clownfish',
      activity: id === 'blue-tang' ? 'Cruising' : id === 'tang' ? 'Grazing' : 'Hosting',
      behaviorState: id === 'tang' ? 'forage' : 'swim',
      following: true,
      presentInTank: true,
      eaten: false,
    }))
    await act(async () => { root.render(<AquariumScene services={rosterServices} paused={false} />) })

    mock.serviceAt.mockReturnValue('clown')
    await act(async () => { pointerClick(anchor('clown')) })

    const buttons = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.fish-inspect-cycle'))
    const prevBtn = () => buttons()[0]!
    const nextBtn = () => buttons()[1]!

    // Next -> display-only blue tang
    await act(async () => { nextBtn().click() })
    expect(mock.followServiceFish).toHaveBeenLastCalledWith('blue-tang')
    let card = container.querySelector<HTMLElement>('.fish-inspect-card')!
    expect(card.querySelector('.fish-inspect-name')?.textContent).toBe('Reef Scout')
    expect(card.querySelector('.fish-inspect-scientific')?.textContent).toBe('Paracanthurus hepatus')
    expect(card.querySelector('.fish-inspect-activity')?.textContent).toContain('Cruising')
    expect(card.querySelector('.fish-inspect-launch')).toBeNull()
    expect(card.querySelector('.fish-inspect-unlinked')?.textContent).toContain('Display only')

    // Next -> yellow tang
    await act(async () => { nextBtn().click() })
    expect(mock.followServiceFish).toHaveBeenLastCalledWith('tang')
    card = container.querySelector<HTMLElement>('.fish-inspect-card')!
    expect(card.querySelector('.fish-inspect-scientific')?.textContent).toBe('Zebrasoma flavescens')
    expect(card.querySelector('.fish-inspect-activity')?.textContent).toContain('Grazing')

    // Next wraps around to clownfish
    await act(async () => { nextBtn().click() })
    expect(mock.followServiceFish).toHaveBeenLastCalledWith('clown')

    // Prev wraps backwards to yellow tang
    await act(async () => { prevBtn().click() })
    expect(mock.followServiceFish).toHaveBeenLastCalledWith('tang')

    // Skips eaten fish when cycling
    const eaten = [{
      serviceId: 'blue-tang',
      serviceName: 'Reef Scout',
      url: '',
      domain: '',
      preySpeciesId: 'blue-tang',
      predatorServiceId: 'grouper',
      predatorName: 'Flagtail grouper',
      eatenAtMs: 1200,
    }]
    await act(async () => { root.render(<AquariumScene services={rosterServices} paused={false} eatenServices={eaten} />) })
    await act(async () => { prevBtn().click() })
    expect(mock.followServiceFish).toHaveBeenLastCalledWith('clown')
  })

  it('releases follow state cleanly on manual pan, zoom-out to overview, Esc, and handles Services followRequest', async () => {
    vi.useFakeTimers()
    try {
      let currentActivity: 'Cruising' | 'Feeding' = 'Cruising'
      mock.getFishInspectionInfo.mockImplementation((id) => ({
        serviceId: id,
        speciesId: 'blue-tang',
        activity: currentActivity,
        behaviorState: 'swim',
        following: true,
        presentInTank: true,
        eaten: false,
      }))
      await act(async () => {
        root.render(
          <AquariumScene
            services={rosterServices}
            paused={false}
            followRequest={{ serviceId: 'blue-tang', nonce: 1 }}
          />,
        )
      })
      expect(mock.followServiceFish).toHaveBeenCalledWith('blue-tang')
      const followBtn = () => container.querySelector<HTMLButtonElement>('.fish-inspect-follow')!
      expect(followBtn().getAttribute('aria-pressed')).toBe('true')
      expect(container.querySelector('.fish-inspect-activity')?.textContent).toContain('Cruising')

      // Low-frequency polling refreshes live activity when fish starts feeding.
      currentActivity = 'Feeding'
      await act(async () => { vi.advanceTimersByTime(550) })
      expect(container.querySelector('.fish-inspect-activity')?.textContent).toContain('Feeding')

      // Controller emits manual pan release -> Follow toggles off while card stays open.
      await act(async () => {
        followHandoff.listener?.({ followingServiceId: undefined, focusedServiceId: 'blue-tang', zoomed: true, reason: 'pan' })
      })
      expect(followBtn().getAttribute('aria-pressed')).toBe('false')
      expect(container.querySelector('.fish-inspect-card')).not.toBeNull()

      // Re-follow, then zoom-out to overview releases follow cleanly.
      await act(async () => { followBtn().click() })
      expect(followBtn().getAttribute('aria-pressed')).toBe('true')
      await act(async () => {
        followHandoff.listener?.({ followingServiceId: undefined, focusedServiceId: 'blue-tang', zoomed: false, reason: 'zoom-out' })
      })
      expect(followBtn().getAttribute('aria-pressed')).toBe('false')

      // Pressing Esc resets panorama view and closes the inspect card.
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
      expect(mock.resetZoom).toHaveBeenCalled()
      expect(container.querySelector('.fish-inspect-card')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps inspect card controls interactive inside a rotated 402x874 mobile stage without triggering tap-to-feed', async () => {
    const onFeedDropped = vi.fn()
    const stage = document.createElement('div')
    stage.className = 'aquarium-stage'
    stage.dataset.stageRotated = 'true'
    container.append(stage)
    const rotatedRoot = createRoot(stage)
    try {
      await act(async () => {
        rotatedRoot.render(
          <AquariumScene
            services={rosterServices}
            paused={false}
            onFeedDropped={onFeedDropped}
            followRequest={{ serviceId: 'blue-tang', nonce: 1 }}
          />,
        )
      })
      const card = stage.querySelector<HTMLElement>('.fish-inspect-card')!
      expect(card).not.toBeNull()
      const followBtn = card.querySelector<HTMLButtonElement>('.fish-inspect-follow')!
      await act(async () => { followBtn.click() })
      expect(mock.stopFollowingFish).toHaveBeenCalled()
      expect(onFeedDropped).not.toHaveBeenCalled()
    } finally {
      await act(async () => rotatedRoot.unmount())
      stage.remove()
    }
  })
})

describe('live fish spotlight and quick-launcher fish focus (AQ-179)', () => {
  it('applies data-spotlight="true" to the highlighted fish, omits it for eaten fish, clears immediately, and preserves occlusion', async () => {
    expect(anchor('clown').dataset.spotlight).toBeUndefined()
    expect(anchor('tang').dataset.spotlight).toBeUndefined()

    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} highlightedServiceId="tang" />)
    })
    expect(anchor('tang').dataset.spotlight).toBe('true')
    expect(anchor('clown').dataset.spotlight).toBeUndefined()

    // Occluded fish keep hidden label & occlusion flags even if spotlighted.
    applyFishLinkVisibility(anchor('tang'), false, null)
    expect(anchor('tang').dataset.occluded).toBe('true')
    expect(anchor('tang').getAttribute('aria-hidden')).toBe('true')
    expect(anchor('tang').querySelector<HTMLElement>('.fish-name')!.style.visibility).toBe('hidden')

    // Clearing highlightedServiceId removes data-spotlight immediately.
    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} highlightedServiceId={undefined} />)
    })
    expect(anchor('tang').dataset.spotlight).toBeUndefined()

    // Eaten fish are never given data-spotlight.
    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          highlightedServiceId="clown"
          eatenServices={[{
            serviceId: 'clown',
            serviceName: 'Home',
            url: services[0].url,
            domain: 'home.example.test',
            preySpeciesId: 'ocellaris-clownfish',
            predatorServiceId: 'grouper',
            predatorName: 'Big Red',
            eatenAtMs: 1000,
          }]}
        />,
      )
    })
    expect(anchor('clown').dataset.spotlight).toBeUndefined()
  })

  it('focuses and opens the inspect card when focusFishRequest targets an unlinked display fish', async () => {
    const withUnlinked: ServiceConfig[] = [
      ...services,
      { id: 'mascot', fishId: 'royal-gramma', name: 'Tank Mascot', url: '', isExample: false },
    ]
    await act(async () => {
      root.render(
        <AquariumScene
          services={withUnlinked}
          paused={false}
          focusFishRequest={{ serviceId: 'mascot', seq: 1 }}
        />,
      )
    })
    expect(mock.activate).toHaveBeenCalledWith('mascot')
    expect(mock.focusServiceFish).toHaveBeenCalledWith('mascot')
    const card = container.querySelector<HTMLElement>('.fish-inspect-card')
    expect(card).not.toBeNull()
    expect(card!.textContent).toContain('Tank Mascot')
    expect(card!.textContent).toContain('Display only')
    expect(anchor('mascot').classList.contains('is-acknowledged')).toBe(true)
  })
})

describe('Zen display mode & live snapshot wiring in AquariumScene (AQ-180)', () => {
  it('marks scene chrome and link layer inert in Zen mode and defers Escape to the parent Zen exit handler', async () => {
    mock.serviceAt.mockReturnValue('clown')
    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          fpsCounterEnabled
          thermometerPlacement="front"
          zenMode={false}
        />,
      )
    })
    await act(async () => { pointerClick(anchor('clown')) })
    expect(container.querySelector('.fish-inspect-card')).not.toBeNull()

    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          fpsCounterEnabled
          thermometerPlacement="front"
          zenMode
        />,
      )
    })

    const scene = container.querySelector<HTMLElement>('.aquarium-scene')!
    expect(scene.classList.contains('is-zen-mode')).toBe(true)
    expect(container.querySelector('.aquarium-link-layer')?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.aquarium-zoom-controls')?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.fish-inspect-card')?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.aquarium-thermometer')?.hasAttribute('inert')).toBe(true)

    // In Zen mode, Escape must not prematurely reset zoom before Zen exits.
    mock.resetZoom.mockClear()
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(mock.resetZoom).not.toHaveBeenCalled()

    // Once Zen mode exits, inert clears and Escape resets zoom normally.
    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          fpsCounterEnabled
          thermometerPlacement="front"
          zenMode={false}
        />,
      )
    })
    expect(scene.classList.contains('is-zen-mode')).toBe(false)
    expect(container.querySelector('.aquarium-link-layer')?.hasAttribute('inert')).toBe(false)
    expect(container.querySelector('.aquarium-zoom-controls')?.hasAttribute('inert')).toBe(false)
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(mock.resetZoom).toHaveBeenCalledTimes(1)
  })

  it('hides the 3D wall heater, pump, and reservoir on WebGPU in Zen mode and restores them on exit', async () => {
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    const networkPump = {
      enabled: true,
      selection: ':auto',
      sources: [{ id: 'eth0', label: 'eth0' }],
      reading: {
        status: 'fresh' as const,
        sourceId: 'eth0',
        label: 'eth0',
        ingressBytesPerSecond: 12000,
        egressBytesPerSecond: 8000,
        unit: 'B/s' as const,
        observedAt: '2027-01-01T00:00:00Z',
        ageMs: 250,
      },
      select: vi.fn(),
    }
    const diskReservoir = {
      enabled: true,
      scope: 'all',
      sources: [{ id: 'root', label: 'Root' }],
      reading: {
        scopeId: 'all',
        label: 'All configured disks',
        status: 'fresh' as const,
        totalBytes: '100000000000',
        availableBytes: '60000000000',
        availablePercent: 60,
        observedAt: '2027-01-01T00:00:00Z',
      },
      select: vi.fn(),
    }
    try {
      await act(async () => {
        root.render(
          <AquariumScene
            key="zen-equipment-webgpu"
            services={services}
            paused={false}
            thermometerPlacement="front"
            networkPump={networkPump}
            diskReservoir={diskReservoir}
            zenMode={false}
          />,
        )
      })
      await vi.waitFor(() => {
        expect(mock.setWallHeater).toHaveBeenLastCalledWith(expect.objectContaining({ placement: 'front' }))
        expect(mock.setNetworkPump).toHaveBeenLastCalledWith(expect.any(Object))
        expect(mock.setDiskReservoir).toHaveBeenLastCalledWith(expect.any(Object))
      })

      await act(async () => {
        root.render(
          <AquariumScene
            key="zen-equipment-webgpu"
            services={services}
            paused={false}
            thermometerPlacement="front"
            networkPump={networkPump}
            diskReservoir={diskReservoir}
            zenMode
          />,
        )
      })
      expect(mock.setWallHeater).toHaveBeenLastCalledWith(undefined)
      expect(mock.setNetworkPump).toHaveBeenLastCalledWith(undefined)
      expect(mock.setDiskReservoir).toHaveBeenLastCalledWith(undefined)

      await act(async () => {
        root.render(
          <AquariumScene
            key="zen-equipment-webgpu"
            services={services}
            paused={false}
            thermometerPlacement="front"
            networkPump={networkPump}
            diskReservoir={diskReservoir}
            zenMode={false}
          />,
        )
      })
      expect(mock.setWallHeater).toHaveBeenLastCalledWith(expect.objectContaining({ placement: 'front' }))
      expect(mock.setNetworkPump).toHaveBeenLastCalledWith(expect.any(Object))
      expect(mock.setDiskReservoir).toHaveBeenLastCalledWith(expect.any(Object))
    } finally {
      Reflect.deleteProperty(navigator, 'gpu')
    }
  })

  it('exposes controller.captureSnapshot via snapshotCaptureRef when ready and clears it on failure', async () => {
    const snapshotCaptureRef: { current: (() => Promise<Blob | null>) | null } = { current: null }
    const onSceneStatusChange = vi.fn()
    await act(async () => {
      root.render(
        <AquariumScene
          services={services}
          paused={false}
          snapshotCaptureRef={snapshotCaptureRef}
          onSceneStatusChange={onSceneStatusChange}
        />,
      )
    })

    expect(onSceneStatusChange).toHaveBeenLastCalledWith('ready')
    expect(snapshotCaptureRef.current).toBeTypeOf('function')
    const blob = await snapshotCaptureRef.current!()
    expect(mock.captureSnapshot).toHaveBeenCalledTimes(1)
    expect(blob).toBeInstanceOf(Blob)

    await act(async () => { focusHandoff.status!('failed') })
    expect(onSceneStatusChange).toHaveBeenLastCalledWith('failed')
    expect(snapshotCaptureRef.current).toBeNull()
  })

  it('passes resolved reefQuality to createAquarium, tags canvas dataset, and cleanly disposes/remounts when quality changes (AQ-215)', async () => {
    const initialCanvas = container.querySelector<HTMLCanvasElement>('canvas.aquarium-canvas')!
    expect(initialCanvas.dataset.reefQuality).toBe('standard')
    expect(qualityHandoff.quality).toBe('standard')
    const initialCalls = qualityHandoff.calls

    await act(async () => {
      root.render(<AquariumScene services={services} paused={false} reefQuality="max" qualityReady />)
    })
    await vi.waitFor(() => expect(qualityHandoff.calls).toBeGreaterThan(initialCalls))

    expect(mock.dispose).toHaveBeenCalled()
    expect(qualityHandoff.quality).toBe('max')
    const maxCanvas = container.querySelector<HTMLCanvasElement>('canvas.aquarium-canvas')!
    expect(maxCanvas).not.toBe(initialCanvas)
    expect(maxCanvas.dataset.reefQuality).toBe('max')
  })
})
