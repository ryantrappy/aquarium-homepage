// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveSignInUrl } from '../lib/auth'
import { HABITAT_PRESET_STORAGE_KEY, type HabitatPreset } from '../lib/habitat-preset'
import type { ServiceConfig } from '../lib/services'
import type { SceneStatus } from '../rendering/scene/aquarium'

const mockController = vi.hoisted(() => ({
  update: vi.fn(),
  activate: vi.fn(),
  serviceAt: vi.fn(),
  canActivate: vi.fn(() => true),
  dispose: vi.fn(),
  zoomIn: vi.fn(() => true),
  zoomOut: vi.fn(() => false),
  zoomToFocalArea: vi.fn(() => true),
  resetZoom: vi.fn(() => false),
  isZoomed: vi.fn(() => false),
  getCameraZoom: vi.fn(() => ({ targetX: 0, targetY: 0, targetZ: 0, distance: 6 })),
  focusServiceFish: vi.fn(() => true),
  setPredation: vi.fn(),
  restockEatenFish: vi.fn(),
  feedFish: vi.fn(() => true),
  captureSnapshot: vi.fn<() => Promise<Blob | null>>(),
}))

const mockServices: ServiceConfig[] = [
  { id: 'home', name: 'Home Assistant', url: 'https://home.example.test', fishId: 'ocellaris-clownfish', isExample: false },
]

const renderedHabitats = vi.hoisted(() => [] as HabitatPreset[])

vi.mock('../components/AquariumScene', () => ({
  AquariumScene: ({ habitatPreset }: { habitatPreset?: HabitatPreset }) => {
    if (habitatPreset) renderedHabitats.push(habitatPreset)
    return <div data-testid="mock-aquarium-scene" data-habitat={habitatPreset} />
  },
}))

vi.mock('../rendering/scene/aquarium', () => ({
  createAquarium: (
    _canvas: unknown,
    _overlay: unknown,
    _services: unknown,
    _paused: unknown,
    status: (value: SceneStatus) => void,
  ) => {
    status('ready')
    return mockController
  },
}))

vi.mock('../lib/useServices', () => ({
  useServices: () => ({
    services: mockServices,
    isLoaded: true,
    loadError: undefined,
    retryLoad: vi.fn().mockResolvedValue(undefined),
    addService: vi.fn().mockResolvedValue(undefined),
    updateService: vi.fn().mockResolvedValue(undefined),
    deleteService: vi.fn().mockResolvedValue(undefined),
    importServices: vi.fn().mockResolvedValue(undefined),
    resetServices: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('../lib/useAuth', () => ({
  useAuth: () => ({
    authStatus: {
      authEnabled: true,
      readOnly: false,
      authenticated: false,
      canEdit: false,
      loginUrl: '/login',
    },
    authLoaded: true,
  }),
}))

vi.mock('../components/DiskReservoir', () => ({
  useDiskReservoir: () => ({ scope: 'all', sources: [], reading: undefined, select: vi.fn() }),
  DiskReservoirSettings: () => null,
  DiskReservoir: () => null,
}))

vi.mock('../components/NetworkPump', () => ({
  useNetworkPump: () => ({ enabled: false, selection: 'auto', sources: [], reading: undefined, select: vi.fn() }),
  NetworkPumpSettings: () => null,
  NetworkPump: () => null,
}))

import { ReefHome } from './index'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  renderedHabitats.length = 0
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
})

describe('resolveSignInUrl', () => {
  it('appends the active tank route for local /login endpoints and preserves /', () => {
    expect(resolveSignInUrl('/login')).toBe('/login')
    expect(resolveSignInUrl('/login', 'reef')).toBe('/login/reef')
    expect(resolveSignInUrl('/login/', 'rio-negro')).toBe('/login/rio-negro')
    expect(resolveSignInUrl('/aquarium/login', 'rio-negro')).toBe('/aquarium/login/rio-negro')
    expect(resolveSignInUrl(undefined, 'rio-negro')).toBe('/login/rio-negro')
  })

  it('updates root rd parameters on external Authelia login URLs for dedicated tank routes', () => {
    expect(resolveSignInUrl('https://auth.example.com/?rd=https://aquarium.example.com', 'rio-negro'))
      .toBe('https://auth.example.com/?rd=https%3A%2F%2Faquarium.example.com%2Frio-negro')
    expect(resolveSignInUrl('https://auth.example.com/?rd=https://aquarium.example.com/custom', 'rio-negro'))
      .toBe('https://auth.example.com/?rd=https://aquarium.example.com/custom')
  })
})

describe('ReefHome habitat routes and server default', () => {
  it('honors serverDefaultHabitat on / when no localStorage preference exists and keeps /login', async () => {
    await act(async () => {
      root.render(<ReefHome serverDefaultHabitat="rio-negro" />)
    })

    const scene = container.querySelector('[data-testid="mock-aquarium-scene"]')
    expect(scene?.getAttribute('data-habitat')).toBe('rio-negro')

    const demoButton = container.querySelector('.demo-fish-control') as HTMLButtonElement | null
    await act(async () => {
      demoButton?.click()
    })
    expect(container.querySelector('.demo-popover-signin')?.getAttribute('href')).toBe('/login')
  })

  it('locks /rio-negro to Rio Negro even if localStorage has reef and routes sign-in to /login/rio-negro', async () => {
    window.localStorage.setItem(HABITAT_PRESET_STORAGE_KEY, 'reef')
    window.history.replaceState(null, '', '/rio-negro')

    await act(async () => {
      root.render(<ReefHome routeHabitat="rio-negro" serverDefaultHabitat="reef" />)
    })

    const scene = container.querySelector('[data-testid="mock-aquarium-scene"]')
    expect(scene?.getAttribute('data-habitat')).toBe('rio-negro')

    const demoButton = container.querySelector('.demo-fish-control') as HTMLButtonElement | null
    await act(async () => {
      demoButton?.click()
    })
    expect(container.querySelector('.demo-popover-signin')?.getAttribute('href')).toBe('/login/rio-negro')

    const settingsButton = container.querySelector('button[aria-label="Demo aquarium settings"]') as HTMLButtonElement | null
    await act(async () => {
      settingsButton?.click()
    })
    expect(container.querySelector('.auth-link-button')?.getAttribute('href')).toBe('/login/rio-negro')
  })

  it('locks /reef to Reef Tank even if serverDefaultHabitat is rio-negro and updates path + sign-in link when switched in Settings', async () => {
    window.localStorage.setItem(HABITAT_PRESET_STORAGE_KEY, 'rio-negro')
    window.history.replaceState(null, '', '/reef')

    await act(async () => {
      root.render(<ReefHome routeHabitat="reef" serverDefaultHabitat="rio-negro" />)
    })

    const scene = container.querySelector('[data-testid="mock-aquarium-scene"]')
    expect(scene?.getAttribute('data-habitat')).toBe('reef')

    const settingsButton = container.querySelector('button[aria-label="Demo aquarium settings"]') as HTMLButtonElement | null
    await act(async () => {
      settingsButton?.click()
    })
    expect(container.querySelector('.auth-link-button')?.getAttribute('href')).toBe('/login/reef')

    const rioNegroRadio = container.querySelector('#habitat-preset-rio-negro') as HTMLInputElement | null
    await act(async () => {
      rioNegroRadio?.click()
    })
    expect(scene?.getAttribute('data-habitat')).toBe('rio-negro')
    expect(window.location.pathname).toBe('/rio-negro')
    expect(container.querySelector('.auth-link-button')?.getAttribute('href')).toBe('/login/rio-negro')
  })
})
