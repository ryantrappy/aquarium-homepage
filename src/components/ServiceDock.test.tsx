// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ServiceConfig } from '../lib/services'
import type { EatenServiceRecord } from '../lib/predation-settings'
import { DEMO_FISH_SERVICES } from '../lib/demo-services'
import { includeExtraShortcuts, stockReef } from '../lib/reef-stocking'
import { ServiceDock } from './ServiceDock'

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(() => {
  if (root) act(() => root!.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

function renderDock(props: Parameters<typeof ServiceDock>[0]) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => { root!.render(<ServiceDock {...props} />) })
  return container
}

describe('ServiceDock eaten service Easter egg (AQ-151)', () => {
  const services: ServiceConfig[] = [
    { id: 'gramma', name: 'Royal Router', url: 'https://router.home.arpa', fishId: 'royal-gramma', isExample: false },
    { id: 'tang', name: 'Dashboard', url: 'https://dash.home.arpa', fishId: 'yellow-tang', isExample: false },
  ]
  const eatenServices: EatenServiceRecord[] = [
    {
      serviceId: 'gramma',
      serviceName: 'Royal Router',
      url: 'https://router.home.arpa',
      domain: 'router.home.arpa',
      preySpeciesId: 'royal-gramma',
      predatorServiceId: 'grouper',
      predatorName: 'Flagtail grouper',
      eatenAtMs: 1000,
    },
  ]

  it('renders eaten services without an href, shows 410 · Eaten, reveals ERR_FISH_EATEN on click, and restocks', () => {
    const onRestockEatenFish = vi.fn()
    const view = renderDock({ services, eatenServices, onRestockEatenFish })

    const eatenButton = view.querySelector<HTMLButtonElement>('button.service-link.is-eaten')
    expect(eatenButton).not.toBeNull()
    expect(eatenButton!.getAttribute('href')).toBeNull()
    expect(eatenButton!.textContent).toContain('410 · Eaten')
    expect(view.querySelector('a[href="https://router.home.arpa"]')).toBeNull()
    expect(view.querySelector('a[href="https://dash.home.arpa"]')).not.toBeNull()

    expect(view.querySelector('.eaten-dns-banner')).toBeNull()
    act(() => { eatenButton!.click() })

    const banner = view.querySelector('.eaten-dns-banner')
    expect(banner).not.toBeNull()
    expect(banner!.textContent).toContain('ERR_FISH_EATEN')
    expect(banner!.textContent).toContain('router.home.arpa')
    expect(banner!.textContent).toContain('Flagtail grouper')

    const restockBtn = banner!.querySelector<HTMLButtonElement>('.eaten-dns-restock')!
    act(() => { restockBtn.click() })
    expect(onRestockEatenFish).toHaveBeenCalledTimes(1)
  })

  it('offers Follow actions for both linked and display-only fish while omitting eaten fish (AQ-178)', () => {
    const onFollowService = vi.fn()
    const mixedServices: ServiceConfig[] = [
      ...services,
      { id: 'scout', name: 'Reef Scout', url: '', fishId: 'blue-tang', isExample: false },
    ]
    const view = renderDock({ services: mixedServices, eatenServices, onFollowService })

    // Eaten fish has no Follow button; live linked and display-only fish both do.
    const followButtons = Array.from(view.querySelectorAll<HTMLButtonElement>('.service-follow-button'))
    expect(followButtons).toHaveLength(2)
    expect(followButtons[0]!.getAttribute('aria-label')).toBe('Follow Dashboard (Yellow tang)')
    expect(followButtons[1]!.getAttribute('aria-label')).toBe('Follow Reef Scout (Blue tang)')

    // Direct service link stays intact alongside Follow.
    const link = view.querySelector<HTMLAnchorElement>('a.service-link[href="https://dash.home.arpa"]')
    expect(link).not.toBeNull()
    expect(link!.contains(followButtons[0]!)).toBe(false)

    act(() => { followButtons[0]!.click() })
    act(() => { followButtons[1]!.click() })
    expect(onFollowService).toHaveBeenNthCalledWith(1, 'tang')
    expect(onFollowService).toHaveBeenNthCalledWith(2, 'scout')
  })
})

function changeSearchInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('ServiceDock quick-launcher navigation, spotlight, and categories (AQ-179)', () => {
  const uncategorizedServices: ServiceConfig[] = [
    { id: 'dash', name: 'Dashboard', url: 'https://dash.home.arpa', fishId: 'yellow-tang', isExample: false },
    { id: 'plex', name: 'Plex', url: 'https://plex.home.arpa', fishId: 'blue-tang', isExample: false },
    { id: 'mascot', name: 'Reef Mascot', url: '', fishId: 'ocellaris-clownfish', isExample: false },
  ]

  const categorizedServices: ServiceConfig[] = [
    { id: 'plex', name: 'Plex', url: 'https://plex.home.arpa', fishId: 'blue-tang', category: 'Media', isExample: false },
    { id: 'jellyfin', name: 'Jellyfin', url: 'https://jellyfin.home.arpa', fishId: 'yellow-tang', category: 'media', isExample: false },
    { id: 'ha', name: 'Home Assistant', url: 'https://ha.home.arpa', fishId: 'ocellaris-clownfish', category: 'Home', isExample: false },
    { id: 'mascot', name: 'Reef Mascot', url: '', fishId: 'royal-gramma', isExample: false },
  ]

  it('exposes explicit search labeling, combobox/listbox semantics, arrow navigation, scrollIntoView, live spotlight, and Enter launch', () => {
    const onHighlightService = vi.fn()
    const onFocusService = vi.fn()
    const onClose = vi.fn()
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
    const scrollSpy = vi.fn()
    HTMLElement.prototype.scrollIntoView = scrollSpy

    try {
      const view = renderDock({
        services: uncategorizedServices,
        onHighlightService,
        onFocusService,
        onClose,
      })

      // Category pills hide automatically when no service has a category defined.
      expect(view.querySelector('.service-category-filters')).toBeNull()

      const input = view.querySelector<HTMLInputElement>('input[type="search"]')!
      const label = view.querySelector<HTMLLabelElement>(`label[for="${input.id}"]`)
      expect(label?.textContent).toBe('Search services')
      expect(input.getAttribute('role')).toBe('combobox')
      expect(input.getAttribute('aria-expanded')).toBe('true')
      const listbox = view.querySelector<HTMLUListElement>('[role="listbox"]')!
      expect(input.getAttribute('aria-controls')).toBe(listbox.id)

      const options = Array.from(view.querySelectorAll<HTMLElement>('[role="option"]'))
      expect(options).toHaveLength(3)
      expect(input.getAttribute('aria-activedescendant')).toBe(options[0].id)
      expect(options[0].getAttribute('aria-selected')).toBe('true')
      expect(onHighlightService).toHaveBeenLastCalledWith('dash')

      // ArrowDown advances active option, scrolls into view, and updates spotlight.
      act(() => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      })
      expect(input.getAttribute('aria-activedescendant')).toBe(options[1].id)
      expect(options[1].getAttribute('aria-selected')).toBe('true')
      expect(onHighlightService).toHaveBeenLastCalledWith('plex')
      expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest' })

      // IME-composing Enter must NOT launch prematurely.
      const composingEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      Object.defineProperty(composingEnter, 'isComposing', { value: true })
      act(() => { input.dispatchEvent(composingEnter) })
      expect(openSpy).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()

      // Standard Enter launches highlighted linked service in a new tab and closes dialog.
      act(() => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      })
      expect(openSpy).toHaveBeenCalledExactlyOnceWith('https://plex.home.arpa', '_blank', 'noopener,noreferrer')
      expect(onClose).toHaveBeenCalledTimes(1)

      // ArrowDown again selects unlinked display fish; Enter focuses/inspects it and closes dialog.
      act(() => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      })
      expect(onHighlightService).toHaveBeenLastCalledWith('mascot')
      act(() => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      })
      expect(openSpy).toHaveBeenCalledTimes(1)
      expect(onFocusService).toHaveBeenCalledExactlyOnceWith('mascot')
      expect(onClose).toHaveBeenCalledTimes(2)

      // ArrowUp moves back to Plex; pointer hover highlights Dashboard and mouseleave clears spotlight.
      act(() => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
      })
      expect(onHighlightService).toHaveBeenLastCalledWith('plex')

      act(() => {
        options[0].dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      })
      expect(onHighlightService).toHaveBeenLastCalledWith('dash')

      act(() => {
        listbox.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }))
      })
      expect(onHighlightService).toHaveBeenLastCalledWith(undefined)
    } finally {
      openSpy.mockRestore()
    }
  })

  it('renders category filter pills when categories exist, combines category and text filtering, and announces polite counts', () => {
    const onHighlightService = vi.fn()
    const view = renderDock({ services: categorizedServices, onHighlightService })

    const pills = Array.from(view.querySelectorAll<HTMLButtonElement>('.service-category-filters .category-pill'))
    expect(pills.map((pill) => pill.textContent)).toEqual(['All', 'Media', 'Home'])
    expect(pills[0].getAttribute('aria-pressed')).toBe('true')

    const status = view.querySelector<HTMLElement>('[role="status"]')!
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('4 services available.')

    // Category badges appear on categorized rows only.
    const badges = Array.from(view.querySelectorAll('.service-list .category-badge')).map((el) => el.textContent)
    expect(badges).toEqual(['Media', 'media', 'Home'])

    // Clicking "Media" filters case-insensitively to both Plex and Jellyfin.
    act(() => { pills[1].click() })
    expect(pills[1].getAttribute('aria-pressed')).toBe('true')
    expect(view.querySelectorAll('[role="option"]')).toHaveLength(2)
    expect(status.textContent).toBe('2 of 4 services shown in Media.')
    expect(onHighlightService).toHaveBeenLastCalledWith('plex')

    // Combining with search text narrows further.
    const input = view.querySelector<HTMLInputElement>('input[type="search"]')!
    act(() => { changeSearchInput(input, 'jelly') })
    expect(view.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(status.textContent).toBe('1 of 4 service shown in Media.')
    expect(onHighlightService).toHaveBeenLastCalledWith('jellyfin')

    // Zero matches clears highlight and offers Clear filters recovery.
    act(() => { changeSearchInput(input, 'nope') })
    expect(view.querySelectorAll('[role="option"]')).toHaveLength(0)
    expect(onHighlightService).toHaveBeenLastCalledWith(undefined)
    expect(status.textContent).toBe('No matching services in Media.')

    const resetBtn = view.querySelector<HTMLButtonElement>('.empty-search-reset')!
    act(() => { resetBtn.click() })
    expect(view.querySelectorAll('[role="option"]')).toHaveLength(4)
    expect(pills[0].getAttribute('aria-pressed')).toBe('true')
  })

  it('displays native Rio Negro species names, thumbnails, search matches, and Follow labels when habitatPreset is rio-negro (AQ-226)', () => {
    const onFollowService = vi.fn()
    const view = renderDock({
      services: uncategorizedServices,
      habitatPreset: 'rio-negro',
      onFollowService,
    })

    const speciesLabels = Array.from(view.querySelectorAll('.service-species')).map((el) => el.textContent)
    expect(speciesLabels).toEqual([
      'Heckel discus',
      'Rio Negro wild angelfish',
      'Flag cichlid · Display only',
    ])

    const thumbSrcs = Array.from(view.querySelectorAll<HTMLImageElement>('.dock-fish img')).map((el) => el.getAttribute('src'))
    expect(thumbSrcs).toEqual([
      '/fish-freshwater/heckel-discus.webp',
      '/fish-freshwater/rio-negro-angelfish.webp',
      '/fish-freshwater/flag-cichlid.webp',
    ])

    const followLabels = Array.from(view.querySelectorAll<HTMLButtonElement>('.service-follow-button'))
      .map((btn) => btn.getAttribute('aria-label'))
    expect(followLabels).toEqual([
      'Follow Dashboard (Heckel discus)',
      'Follow Plex (Rio Negro wild angelfish)',
      'Follow Reef Mascot (Flag cichlid)',
    ])

    // Searching by Rio Negro species name ("discus") filters cleanly
    const input = view.querySelector<HTMLInputElement>('input[type="search"]')!
    act(() => { changeSearchInput(input, 'discus') })
    expect(view.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(view.querySelector('.service-name')?.textContent).toContain('Dashboard')
  })
})

it('keeps extra links usable without offering hidden fish as follow or highlight targets', () => {
  const original = DEMO_FISH_SERVICES.slice(0, 9)
  const services = includeExtraShortcuts(stockReef(original, 'nemo'), original)
  const onHighlightService = vi.fn()
  const dock = renderDock({ services, onFollowService: vi.fn(), onHighlightService })
  expect(dock.querySelectorAll('a.service-link')).toHaveLength(9)
  expect(dock.querySelectorAll('.service-follow-button')).toHaveLength(6)
  expect(dock.querySelector('[aria-label*="Moorish idol"]')).not.toBeNull()
  const extra = dock.querySelector<HTMLAnchorElement>(`a[href="${original[8].url}"]`)!
  expect(extra.textContent).toContain('Shortcut only')
  act(() => { extra.focus() })
  expect(onHighlightService).toHaveBeenLastCalledWith(undefined)
})
