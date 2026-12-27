// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  { id: 'photos', name: 'Photos', url: 'https://photos.example.test', fishId: 'yellow-tang', isExample: false },
]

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
    authStatus: { authEnabled: false, readOnly: false, authenticated: true, canEdit: true },
    authLoaded: true,
  }),
}))

vi.mock('../components/DiskReservoir', () => ({
  useDiskReservoir: () => ({ scope: 'all', sources: [{ id: 'root', label: 'Root' }], reading: undefined, select: vi.fn() }),
  DiskReservoirSettings: () => null,
  DiskReservoir: ({ zenHidden = false }: { zenHidden?: boolean }) => (
    <section className="disk-reservoir" inert={zenHidden || undefined}>Disk</section>
  ),
}))

vi.mock('../components/NetworkPump', () => ({
  useNetworkPump: () => ({ enabled: true, selection: 'auto', sources: [{ id: 'eth0', label: 'eth0' }], reading: undefined, select: vi.fn() }),
  NetworkPumpSettings: () => null,
  NetworkPump: ({ zenHidden = false }: { zenHidden?: boolean }) => (
    <aside className="network-pump" inert={zenHidden || undefined}>Pump</aside>
  ),
}))

import { ReefHome } from './index'

let container: HTMLDivElement
let root: Root

async function flushAnimationFrames() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 25))
  })
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  mockController.captureSnapshot.mockResolvedValue(new Blob(['png-bytes'], { type: 'image/png' }))
  window.localStorage.clear()
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
  }
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  }
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<ReefHome />)
  })
  await vi.waitFor(() => expect(container.querySelector('.aquarium-scene.is-rendered')).not.toBeNull())
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ReefHome Zen display mode and clean photo capture (AQ-180)', () => {
  it('toggles Zen mode via H, hides all chrome & telemetry with inert, announces politely, moves focus safely, and restores on Esc or Show controls', async () => {
    const stage = container.querySelector<HTMLElement>('.aquarium-stage')!
    const controls = container.querySelector<HTMLElement>('.aquarium-controls')!
    const servicesBtn = container.querySelector<HTMLButtonElement>('.services-control')!
    const liveStatus = container.querySelector<HTMLElement>('.aquarium-stage > [role="status"][aria-live="polite"]')!

    expect(stage.classList.contains('is-zen-mode')).toBe(false)
    expect(controls.hasAttribute('inert')).toBe(false)
    expect(container.querySelector('.zen-reveal-bar')).toBeNull()

    // Focus a HUD button before pressing H to verify focus is handed off cleanly (never left inside inert/aria-hidden DOM).
    servicesBtn.focus()
    expect(document.activeElement).toBe(servicesBtn)

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true }))
    })
    await flushAnimationFrames()

    expect(stage.classList.contains('is-zen-mode')).toBe(true)
    expect(container.querySelector('.aquarium-scene')?.classList.contains('is-zen-mode')).toBe(true)
    expect(controls.hasAttribute('inert')).toBe(true)
    expect(controls.getAttribute('aria-hidden')).toBeNull()
    expect(container.querySelector('.aquarium-link-layer')?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.aquarium-zoom-controls')?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.disk-reservoir')?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.network-pump')?.hasAttribute('inert')).toBe(true)
    expect(liveStatus.textContent).toContain('Zen display mode enabled')

    const revealBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('.zen-reveal-bar button'))
      .find((btn) => btn.textContent?.includes('Show controls'))!
    expect(revealBtn).toBeTruthy()
    expect(document.activeElement).toBe(revealBtn)

    // Pressing Escape restores UI and returns focus back to the prior HUD control.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    await flushAnimationFrames()

    expect(stage.classList.contains('is-zen-mode')).toBe(false)
    expect(controls.hasAttribute('inert')).toBe(false)
    expect(container.querySelector('.zen-reveal-bar')).toBeNull()
    expect(liveStatus.textContent).toContain('Zen display mode disabled')
    expect(document.activeElement).toBe(servicesBtn)

    // Enter Zen again and exit via the corner Show controls pill.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', bubbles: true, cancelable: true }))
    })
    await flushAnimationFrames()
    expect(stage.classList.contains('is-zen-mode')).toBe(true)

    const revealPill = Array.from(container.querySelectorAll<HTMLButtonElement>('.zen-reveal-bar button'))
      .find((btn) => btn.textContent?.includes('Show controls'))!
    await act(async () => { revealPill.click() })
    await flushAnimationFrames()
    expect(stage.classList.contains('is-zen-mode')).toBe(false)
    expect(container.querySelector('.zen-reveal-bar')).toBeNull()
  })

  it('ignores H and P when Settings dialog is open or text input is focused, and focuses Show controls when closing Settings with Zen enabled', async () => {
    const stage = container.querySelector<HTMLElement>('.aquarium-stage')!
    const settingsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Service settings"]')!
    await act(async () => { settingsBtn.click() })
    expect(document.querySelector('dialog[open]')).not.toBeNull()

    // Shortcuts H and P must not fire while Settings <dialog open> is displayed.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true }))
    })
    expect(stage.classList.contains('is-zen-mode')).toBe(false)
    expect(mockController.captureSnapshot).not.toHaveBeenCalled()

    // Toggle Zen display mode via Settings checkbox, then close Settings.
    const zenCheckbox = document.querySelector<HTMLInputElement>('#zen-display-mode-checkbox')!
    await act(async () => { zenCheckbox.click() })
    expect(stage.classList.contains('is-zen-mode')).toBe(true)

    const closeBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Close service settings"]')!
    await act(async () => { closeBtn.click() })
    await flushAnimationFrames()

    expect(document.querySelector('dialog[open]')).toBeNull()
    const revealBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('.zen-reveal-bar button'))
      .find((btn) => btn.textContent?.includes('Show controls'))!
    expect(document.activeElement).toBe(revealBtn)
  })

  it('captures a clean timestamped PNG via P and via the Zen bar camera button, announcing success and handling blank failures gracefully', async () => {
    const liveStatus = container.querySelector<HTMLElement>('.aquarium-stage > [role="status"][aria-live="polite"]')!
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:https://reef.test/clean-1')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const downloads: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
    })

    // Keyboard P captures clean PNG directly from the canvas controller.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true }))
    })
    await vi.waitFor(() => expect(downloads).toHaveLength(1))
    expect(mockController.captureSnapshot).toHaveBeenCalledTimes(1)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(downloads[0]).toMatch(/^aquarium-reef-\d{4}-\d{2}-\d{2}-\d{6}\.png$/)
    expect(liveStatus.textContent).toContain(`Aquarium photo saved as ${downloads[0]}.`)

    // Enter Zen mode and test blank-frame resilience via the Zen capture button.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true }))
    })
    mockController.captureSnapshot.mockResolvedValueOnce(null)
    const captureBtn = container.querySelector<HTMLButtonElement>('.zen-capture-button')!
    await act(async () => { captureBtn.click() })
    await vi.waitFor(() => expect(liveStatus.textContent).toContain('Could not capture'))
    expect(downloads).toHaveLength(1)
  })
})
