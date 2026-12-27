// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ServiceConfig } from '../lib/services'
import type { EatenServiceRecord } from '../lib/predation-settings'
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
