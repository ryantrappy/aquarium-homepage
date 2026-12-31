// @vitest-environment happy-dom
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { REEF_FISH } from '../lib/fish'
import type { ServiceConfig, ServiceDraft } from '../lib/services'
import { ServiceManager } from './ServiceManager'

const existingService: ServiceConfig = {
  id: 'existing-home-assistant',
  name: 'Home Assistant',
  url: 'https://home.example.test',
  fishId: 'blue-tang',
  isExample: false,
}
const morayService: ServiceConfig = {
  id: 'existing-moray-service',
  name: 'Reef monitor',
  url: 'https://reef.example.test',
  fishId: 'snowflake-moray-eel',
  isExample: false,
}

function props(overrides: Partial<ComponentProps<typeof ServiceManager>> = {}) {
  return {
    services: [],
    onClose: vi.fn(),
    onAdd: vi.fn<(draft: ServiceDraft) => Promise<void>>().mockResolvedValue(undefined),
    onUpdate: vi.fn<(id: string, patch: Partial<ServiceDraft>) => Promise<void>>().mockResolvedValue(undefined),
    onDelete: vi.fn<(id: string) => Promise<void>>().mockResolvedValue(undefined),
    onImport: vi.fn<(json: string) => Promise<void>>().mockResolvedValue(undefined),
    onExport: vi.fn(),
    onRetryLoad: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    onReset: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    fpsCounterEnabled: false,
    onToggleFpsCounter: vi.fn<(enabled: boolean) => void>(),
    ...overrides,
  }
}

let root: Root | undefined
let container: HTMLDivElement | undefined

async function renderManager(managerProps: ComponentProps<typeof ServiceManager>) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => { root!.render(<ServiceManager {...managerProps} />) })
  return container
}

async function unmountManager() {
  if (root) await act(async () => { root!.unmount() })
  container?.remove()
  root = undefined
  container = undefined
}

function changeTextInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

async function submitForm(form: HTMLFormElement) {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await Promise.resolve()
  })
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = vi.fn()
})

afterEach(async () => {
  await unmountManager()
  vi.unstubAllGlobals()
})

describe('ServiceManager fish picker', () => {
  it('starts at Close and focuses the name only when an edit is requested', async () => {
    const view = await renderManager(props({ services: [existingService] }))
    expect(document.activeElement).toBe(view.querySelector('.manager-header .close-button'))
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { callback(0); return 1 })
    try {
      await act(async () => { view.querySelector<HTMLButtonElement>('[aria-label="Edit Home Assistant"]')!.click() })
      expect(document.activeElement).toBe(view.querySelector('[placeholder="e.g. Home Assistant"]'))
    } finally {
      frame.mockRestore()
    }
  })

  it('focuses the configured source select when opened from equipment inspection', async () => {
    const view = await renderManager(props({ equipmentSettingsId: 'thermometer-sensor-select' }))
    expect(document.activeElement).toBe(view.querySelector('#thermometer-sensor-select'))
  })

  it('updates the selected preview and radio assignment when another species is chosen', async () => {
    const view = await renderManager(props())
    const radio = view.querySelector<HTMLInputElement>('input[type="radio"][value="flame-angelfish"]')!

    await act(async () => { radio.click() })

    expect(radio.checked).toBe(true)
    expect(view.querySelector('.fish-picker-selected strong')?.textContent).toBe('Flame angelfish')
    expect(view.querySelector('.fish-picker-selected em')?.textContent).toBe('Centropyge loricula')
    expect(view.querySelector<HTMLImageElement>('.fish-picker-selected img')?.getAttribute('src')).toBe('/fish/flame-angelfish.webp')
    expect(radio.closest('label')?.textContent).toContain('Flame angelfish')
    expect(radio.closest('label')?.textContent).toContain('Centropyge loricula')
  })

  it('describes grouper risk for an eligible fish and still saves the assignment', async () => {
    const grouper: ServiceConfig = {
      id: 'grouper', name: 'Flagtail grouper', url: '', fishId: 'flagtail-grouper', isExample: false,
    }
    const manager = props({ services: [grouper], predationEnabled: true })
    const view = await renderManager(manager)
    const notice = () => view.querySelector('.fish-picker-predation')
    const choose = async (id: string) => {
      const radio = view.querySelector<HTMLInputElement>(`input[type="radio"][value="${id}"]`)!
      await act(async () => { radio.click() })
      return radio
    }
    expect(notice()).toBeNull()
    const firefish = await choose('firefish')
    expect(notice()?.textContent).toContain('Flagtail grouper may eat firefish')
    expect(firefish.getAttribute('aria-describedby')).toBe(notice()?.id)
    await choose('banded-trochus-snail')
    expect(notice()).toBeNull()
    await choose('firefish')

    await act(async () => { root!.render(<ServiceManager {...manager} predationEnabled={false} />) })
    expect(notice()).toBeNull()
    await act(async () => { root!.render(<ServiceManager {...manager} services={[]} />) })
    expect(notice()).toBeNull()
    await act(async () => { root!.render(<ServiceManager {...manager} />) })
    expect(notice()).not.toBeNull()

    const form = view.querySelector<HTMLFormElement>('.service-form')!
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(submit.disabled).toBe(false)
    await act(async () => {
      changeTextInput(form.querySelector('input[placeholder="e.g. Home Assistant"]')!, 'New shortcut')
      changeTextInput(form.querySelector('input[type="url"]')!, 'https://home.example.test/')
    })
    await submitForm(form)
    expect(manager.onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: 'New shortcut', fishId: 'firefish' }))
  })

  it('restores the existing service assignment when editing', async () => {
    const view = await renderManager(props({ services: [existingService] }))

    await act(async () => { view.querySelector<HTMLButtonElement>('button[aria-label="Edit Home Assistant"]')!.click() })
    expect(view.querySelector('h3')?.textContent).toBe('Edit service')
    expect(view.querySelector<HTMLInputElement>('input[type="radio"][value="blue-tang"]')?.checked).toBe(true)
    expect(view.querySelector('.fish-picker-selected strong')?.textContent).toBe('Blue tang')
    expect(view.querySelector<HTMLImageElement>('.fish-picker-selected img')?.getAttribute('src')).toBe('/fish/blue-tang.webp')
    expect(view.querySelector<HTMLInputElement>('input[type="url"]')?.value).toBe('https://home.example.test')
  })

  it('keeps one moray assignment, restores it while editing, and exposes the service link in the modal', async () => {
    const view = await renderManager(props({ services: [morayService] }))
    const radio = view.querySelector<HTMLInputElement>('input[type="radio"][value="snowflake-moray-eel"]')!
    const managedLink = view.querySelector<HTMLAnchorElement>('.managed-open')!

    expect(radio.disabled).toBe(true)
    expect(radio.closest('label')?.textContent).toContain('Already assigned to another service')
    expect(managedLink.getAttribute('href')).toBe(morayService.url)
    expect(managedLink.target).toBe('_blank')

    await act(async () => { view.querySelector<HTMLButtonElement>('button[aria-label="Edit Reef monitor"]')!.click() })

    expect(radio.disabled).toBe(false)
    expect(radio.checked).toBe(true)
  })

  it('keeps the chosen species name when its thumbnail fails instead of showing another fish', async () => {
    const view = await renderManager(props())
    const firefish = view.querySelector<HTMLInputElement>('input[type="radio"][value="firefish"]')!
    await act(async () => { firefish.click() })

    const preview = view.querySelector<HTMLImageElement>('.fish-picker-selected img')!
    await act(async () => { preview.dispatchEvent(new Event('error')) })

    expect(preview.hidden).toBe(true)
    expect(preview.getAttribute('src')).toBe('/fish/firefish.webp')
    expect(view.querySelector('.fish-picker-selected strong')?.textContent).toBe('Firefish')
    expect(view.querySelector<HTMLInputElement>('input[type="radio"][value="firefish"]')?.checked).toBe(true)
  })

  it('exposes all four reef clean-up-crew invertebrate species as selectable service options', async () => {
    const view = await renderManager(props())
    for (const [id, commonName] of [
      ['banded-trochus-snail', 'Banded trochus snail'],
      ['scarlet-reef-hermit-crab', 'Scarlet reef hermit crab'],
      ['emerald-mithrax-crab', 'Emerald mithrax crab'],
      ['scarlet-skunk-cleaner-shrimp', 'Scarlet skunk cleaner shrimp'],
      ['blood-red-fire-shrimp', 'Blood red fire shrimp'],
      ['blue-tuxedo-urchin', 'Blue tuxedo sea urchin'],
    ] as const) {
      const radio = view.querySelector<HTMLInputElement>(`input[type="radio"][value="${id}"]`)
      expect(radio, id).toBeTruthy()
      await act(async () => { radio!.click() })
      expect(radio!.checked, id).toBe(true)
      expect(view.querySelector('.fish-picker-selected strong')?.textContent).toBe(commonName)
    }
  })

  it('shows how many of each species are already in the tank on picker options and selected preview', async () => {
    const view = await renderManager(props({
      services: [
        { id: 's1', name: 'A', url: 'https://a.test', fishId: 'yellow-tang', isExample: false },
        { id: 's2', name: 'B', url: '', fishId: 'yellow-tang', isExample: false },
        { id: 's3', name: 'C', url: 'https://c.test', fishId: 'blue-tang', isExample: false },
      ],
    }))

    const yellowOption = view.querySelector<HTMLInputElement>('input[type="radio"][value="yellow-tang"]')!.closest('label')!
    const blueOption = view.querySelector<HTMLInputElement>('input[type="radio"][value="blue-tang"]')!.closest('label')!
    const flameOption = view.querySelector<HTMLInputElement>('input[type="radio"][value="flame-angelfish"]')!.closest('label')!

    expect(yellowOption.querySelector('.fish-picker-count')?.textContent).toBe('2 in tank')
    expect(blueOption.querySelector('.fish-picker-count')?.textContent).toBe('1 in tank')
    expect(flameOption.querySelector('.fish-picker-count')).toBeNull()

    // Default selected is ocellaris-clownfish (0 in tank)
    expect(view.querySelector('.fish-picker-selected .fish-picker-count')?.textContent).toBe('None in tank')
    await act(async () => {
      yellowOption.querySelector<HTMLInputElement>('input[type="radio"]')!.click()
    })
    expect(view.querySelector('.fish-picker-selected .fish-picker-count')?.textContent).toBe('2 in tank')
  })
})

describe('ServiceManager async persistence', () => {
  it('keeps the selected fish and draft fields and reports a rejected save without a success notice', async () => {
    const onAdd = vi.fn<(draft: ServiceDraft) => Promise<void>>().mockRejectedValue(new Error('Shared settings could not be saved.'))
    const view = await renderManager(props({ onAdd }))
    const name = view.querySelector<HTMLInputElement>('input[placeholder="e.g. Home Assistant"]')!
    const url = view.querySelector<HTMLInputElement>('input[type="url"]')!

    await act(async () => {
      changeTextInput(name, 'Dashboard')
      changeTextInput(url, 'https://dashboard.example.test')
      view.querySelector<HTMLInputElement>('input[type="radio"][value="six-line-wrasse"]')!.click()
    })
    await submitForm(view.querySelector('form.service-form')!)

    expect(onAdd).toHaveBeenCalledWith({ name: 'Dashboard', url: 'https://dashboard.example.test', fishId: 'six-line-wrasse' })
    expect(name.value).toBe('Dashboard')
    expect(url.value).toBe('https://dashboard.example.test')
    expect(view.querySelector<HTMLInputElement>('input[type="radio"][value="six-line-wrasse"]')?.checked).toBe(true)
    expect(view.querySelector('[role="alert"]')?.textContent).toContain('Shared settings could not be saved.')
    expect(view.querySelector('[role="status"]')).toBeNull()
  })

  it('retains the draft while saving and clears it only after persistence resolves', async () => {
    let resolveSave!: () => void
    const onAdd = vi.fn<(draft: ServiceDraft) => Promise<void>>(() => new Promise<void>((resolve) => { resolveSave = resolve }))
    const view = await renderManager(props({ onAdd }))
    const name = view.querySelector<HTMLInputElement>('input[placeholder="e.g. Home Assistant"]')!
    const url = view.querySelector<HTMLInputElement>('input[type="url"]')!

    expect(url.value).toBe('https://')

    await act(async () => {
      changeTextInput(name, 'Media')
      changeTextInput(url, 'https://media.example.test')
      view.querySelector<HTMLInputElement>('input[type="radio"][value="copperband-butterflyfish"]')!.click()
    })
    await submitForm(view.querySelector('form.service-form')!)

    expect(onAdd).toHaveBeenCalledWith({ name: 'Media', url: 'https://media.example.test', fishId: 'copperband-butterflyfish' })
    expect(name.value).toBe('Media')
    expect(url.value).toBe('https://media.example.test')
    expect(view.querySelector('.save-button')?.textContent).toBe('Saving…')
    expect(view.querySelector<HTMLInputElement>('input[type="radio"][value="copperband-butterflyfish"]')?.checked).toBe(true)
    expect(view.querySelector('[role="status"]')).toBeNull()

    await act(async () => { resolveSave() })

    expect(name.value).toBe('')
    expect(url.value).toBe('https://')
    expect(view.querySelector<HTMLInputElement>(`input[type="radio"][value="${REEF_FISH[0].id}"]`)?.checked).toBe(true)
    expect(view.querySelector('[role="status"]')?.textContent).toBe('Service added.')
  })

  it('preserves an existing service URL when editing and resets to https:// after a successful add', async () => {
    const onUpdate = vi.fn<(id: string, patch: Partial<ServiceDraft>) => Promise<void>>().mockResolvedValue(undefined)
    const onAdd = vi.fn<(draft: ServiceDraft) => Promise<void>>().mockResolvedValue(undefined)
    const view = await renderManager(props({ services: [existingService], onUpdate, onAdd }))

    await act(async () => { view.querySelector<HTMLButtonElement>('button[aria-label="Edit Home Assistant"]')!.click() })
    const name = view.querySelector<HTMLInputElement>('input[placeholder="e.g. Home Assistant"]')!
    const url = view.querySelector<HTMLInputElement>('input[type="url"]')!
    expect(url.value).toBe(existingService.url)
    await act(async () => { changeTextInput(name, 'Renamed dashboard') })
    await submitForm(view.querySelector('form.service-form')!)

    expect(onUpdate).toHaveBeenCalledWith(existingService.id, {
      name: 'Renamed dashboard', url: existingService.url, fishId: existingService.fishId,
    })
    expect(url.value).toBe('https://')

    await act(async () => {
      changeTextInput(name, 'Docs')
      changeTextInput(url, 'https://www.wikipedia.org')
    })
    await submitForm(view.querySelector('form.service-form')!)
    expect(onAdd).toHaveBeenCalledWith({ name: 'Docs', url: 'https://www.wikipedia.org', fishId: REEF_FISH[0].id })
    expect(url.value).toBe('https://')
  })

  it('allows adding a display fish with no URL (either blank or untouched https://) and shows a no-link badge in the list', async () => {
    const onAdd = vi.fn<(draft: ServiceDraft) => Promise<void>>().mockResolvedValue(undefined)
    const unlinkedFish: ServiceConfig = {
      id: 'display-sailfin',
      name: 'Sailfin',
      url: '',
      fishId: 'desjardins-sailfin-tang',
      isExample: false,
    }
    const view = await renderManager(props({ services: [unlinkedFish], onAdd }))
    expect(view.querySelector('.managed-service.is-unlinked .no-link-badge')?.textContent).toBe('no link')
    expect(view.querySelector('.managed-service.is-unlinked')?.textContent).toContain('No link · Display fish')
    expect(view.querySelector('a.managed-open')).toBeNull()

    const name = view.querySelector<HTMLInputElement>('input[placeholder="e.g. Home Assistant"]')!
    // Leaving the prefilled 'https://' untouched normalizes to '' (no link)
    await act(async () => {
      changeTextInput(name, 'Reef Cruiser')
      view.querySelector<HTMLInputElement>('input[type="radio"][value="desjardins-sailfin-tang"]')!.click()
    })
    await submitForm(view.querySelector('form.service-form')!)
    expect(onAdd).toHaveBeenCalledWith({
      name: 'Reef Cruiser',
      url: '',
      fishId: 'desjardins-sailfin-tang',
    })
  })

  it('supports the display-only fish checkbox with optional name and hides the URL input', async () => {
    const onAdd = vi.fn<(draft: ServiceDraft) => Promise<void>>().mockResolvedValue(undefined)
    const view = await renderManager(props({ onAdd }))
    const toggle = view.querySelector<HTMLInputElement>('.display-only-toggle input[type="checkbox"]')!
    expect(toggle.checked).toBe(false)
    expect(view.querySelector('input[type="url"]')).not.toBeNull()

    await act(async () => { toggle.click() })
    expect(toggle.checked).toBe(true)
    expect(view.querySelector('input[type="url"]')).toBeNull()

    const nameInput = view.querySelector<HTMLInputElement>('form.service-form input:not([type="checkbox"]):not([type="radio"])')!
    expect(nameInput.required).toBe(false)

    await act(async () => {
      view.querySelector<HTMLInputElement>('input[type="radio"][value="desjardins-sailfin-tang"]')!.click()
    })
    await submitForm(view.querySelector('form.service-form')!)
    expect(onAdd).toHaveBeenCalledWith({
      name: 'Desjardins’ sailfin tang',
      url: '',
      fishId: 'desjardins-sailfin-tang',
    })
    expect(toggle.checked).toBe(false)

    await act(async () => { toggle.click() })
    const customNameInput = view.querySelector<HTMLInputElement>('form.service-form input:not([type="checkbox"]):not([type="radio"])')!
    await act(async () => {
      changeTextInput(customNameInput, 'Tank Mascot')
      view.querySelector<HTMLInputElement>('input[type="radio"][value="flame-angelfish"]')!.click()
    })
    await submitForm(view.querySelector('form.service-form')!)
    expect(onAdd).toHaveBeenCalledWith({
      name: 'Tank Mascot',
      url: '',
      fishId: 'flame-angelfish',
    })
  })
})

describe('ServiceManager FPS counter toggle (AQ-83 AC #1)', () => {
  function fpsToggle(view: HTMLDivElement) {
    return view.querySelector<HTMLInputElement>('.debug-setting input[type="checkbox"]')
  }

  it('shows the toggle unchecked by default', async () => {
    const view = await renderManager(props())
    const toggle = fpsToggle(view)
    expect(toggle).not.toBeNull()
    expect(toggle!.checked).toBe(false)
    expect(toggle!.closest('label')?.textContent).toContain('Show FPS and frame-time counter')
  })

  it('reflects an enabled counter from props', async () => {
    const view = await renderManager(props({ fpsCounterEnabled: true }))
    expect(fpsToggle(view)!.checked).toBe(true)
  })

  it('reports enabling the counter through the toggle callback', async () => {
    const onToggleFpsCounter = vi.fn<(enabled: boolean) => void>()
    const view = await renderManager(props({ onToggleFpsCounter }))
    await act(async () => { fpsToggle(view)!.click() })
    expect(onToggleFpsCounter).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('reports disabling the counter through the toggle callback', async () => {
    const onToggleFpsCounter = vi.fn<(enabled: boolean) => void>()
    const view = await renderManager(props({ fpsCounterEnabled: true, onToggleFpsCounter }))
    await act(async () => { fpsToggle(view)!.click() })
    expect(onToggleFpsCounter).toHaveBeenCalledExactlyOnceWith(false)
  })
})

describe('ServiceManager aquarium thermometer configuration (AQ-15 AC #1/#2/#4/#5)', () => {
  function placementRadio(view: HTMLDivElement, value: 'front' | 'side' | 'hidden') {
    return view.querySelector<HTMLInputElement>(
      `input[type="radio"][name="thermometer-placement"][value="${value}"]`,
    )
  }

  function sensorSelect(view: HTMLDivElement) {
    return view.querySelector<HTMLSelectElement>('#thermometer-sensor-select')
  }

  it('exposes front glass, side glass, and hidden placement radios with explicit labels', async () => {
    const onChangeThermometerPlacement = vi.fn()
    const view = await renderManager(
      props({ thermometerPlacement: 'front', onChangeThermometerPlacement }),
    )

    expect(view.querySelector('[role="status"]')).toBeNull()
    expect(placementRadio(view, 'front')?.checked).toBe(true)
    expect(placementRadio(view, 'side')?.checked).toBe(false)
    expect(placementRadio(view, 'hidden')?.checked).toBe(false)

    const sideRadio = placementRadio(view, 'side')!
    const sideLabel = view.querySelector<HTMLLabelElement>(`label[for="${sideRadio.id}"]`)
    expect(sideLabel?.textContent).toContain('Side glass')

    await act(async () => { sideRadio.click() })
    expect(onChangeThermometerPlacement).toHaveBeenCalledWith('side')

    const hiddenRadio = placementRadio(view, 'hidden')!
    await act(async () => { hiddenRadio.click() })
    expect(onChangeThermometerPlacement).toHaveBeenCalledWith('hidden')
  })

  it('allows selecting among discovered CPU temperature sensors and includes unavailable fallback', async () => {
    const onChangeThermometerSensorId = vi.fn()
    const view = await renderManager(
      props({
        thermometerSensorId: 'k10temp.0:tctl',
        thermometerSensors: [
          { id: 'coretemp.0:package-id-0', chip: 'coretemp', label: 'Package id 0', unit: '°C' },
        ],
        thermometerReading: {
          status: 'unavailable',
          sensorId: 'k10temp.0:tctl',
          unit: '°C',
          message: 'No Linux hwmon CPU temperature sensor was found.',
        },
        onChangeThermometerSensorId,
      }),
    )

    const select = sensorSelect(view)!
    expect(view.querySelector(`label[for="${select.id}"]`)?.textContent).toContain('CPU temperature sensor')
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      'k10temp.0:tctl',
      'coretemp.0:package-id-0',
    ])
    expect(select.value).toBe('k10temp.0:tctl')
    expect(view.querySelector('.thermometer-status-summary')?.textContent).toContain('--.-°C')

    await act(async () => {
      select.value = 'coretemp.0:package-id-0'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onChangeThermometerSensorId).toHaveBeenCalledWith('coretemp.0:package-id-0')
  })
})

describe('ServiceManager unlinked fish labels toggle (AQ-89.1)', () => {
  it('defaults unchecked and reports toggling persistent unlinked fish labels', async () => {
    const onToggleShowUnlinkedLabels = vi.fn<(enabled: boolean) => void>()
    const view = await renderManager(props({ onToggleShowUnlinkedLabels }))
    const toggle = view.querySelector<HTMLInputElement>('#show-unlinked-labels-checkbox')
    expect(toggle).not.toBeNull()
    expect(toggle!.checked).toBe(false)
    expect(view.querySelector('label[for="show-unlinked-labels-checkbox"]')?.textContent).toContain('Always show labels for unlinked fish')

    await act(async () => { toggle!.click() })
    expect(onToggleShowUnlinkedLabels).toHaveBeenCalledExactlyOnceWith(true)
  })
})

describe('ServiceManager authentication, demo stocking, and telemetry gating', () => {
  it('shows demo fish controls and Authelia sign-in link while hiding editing, CPU thermometer, and pump settings when signed out', async () => {
    const onChangeDemoFishCount = vi.fn()
    const onToggleDemoMaxFish = vi.fn()
    const view = await renderManager(props({
      authStatus: { authEnabled: true, readOnly: false, authenticated: false, canEdit: false, loginUrl: '/login' },
      equipmentSettings: <section className="mock-pump-settings">Circulation pump</section>,
      demoFishCount: 5,
      demoMaxFish: false,
      onChangeDemoFishCount,
      onToggleDemoMaxFish,
    }))

    expect(view.textContent).toContain('Demo aquarium')
    expect(view.textContent).toContain('Authelia')
    const signInLink = view.querySelector<HTMLAnchorElement>('a.auth-link-button')
    expect(signInLink?.getAttribute('href')).toBe('/login')
    expect(view.querySelector('form.service-form')).toBeNull()
    expect(view.querySelector('.thermometer-settings')).toBeNull()
    expect(view.querySelector('.mock-pump-settings')).toBeNull()

    const slider = view.querySelector<HTMLInputElement>('.demo-fish-slider')!
    expect(slider).not.toBeNull()
    expect(slider.value).toBe('5')

    const maxCheckbox = view.querySelector<HTMLInputElement>('.demo-max-toggle input[type="checkbox"]')!
    expect(maxCheckbox.checked).toBe(false)
    await act(async () => { maxCheckbox.click() })
    expect(onToggleDemoMaxFish).toHaveBeenCalledWith(true)

    const addOne = view.querySelector<HTMLButtonElement>('button[aria-label="Add one demo fish"]')!
    await act(async () => { addOne.click() })
    expect(onChangeDemoFishCount).toHaveBeenCalledWith(6)
  })

  it('shows signed-in username, optional sign-out link, editing form, thermometer, and equipment settings when authenticated', async () => {
    const view = await renderManager(props({
      authStatus: {
        authEnabled: true,
        readOnly: false,
        authenticated: true,
        canEdit: true,
        user: 'ryan',
        logoutUrl: 'https://auth.example.com/logout',
      },
      equipmentSettings: <section className="mock-pump-settings">Circulation pump</section>,
    }))

    expect(view.textContent).toContain('Signed in as ryan')
    const signOutLink = view.querySelector<HTMLAnchorElement>('a.auth-link-button')
    expect(signOutLink?.getAttribute('href')).toBe('https://auth.example.com/logout')
    expect(view.querySelector('form.service-form')).not.toBeNull()
    expect(view.querySelector('.thermometer-settings')).not.toBeNull()
    expect(view.querySelector('.mock-pump-settings')).not.toBeNull()
    expect(view.querySelector('.demo-stocking-section')).toBeNull()
  })

  it('shows public demo banner and demo stocking controls while hiding editing and telemetry in read-only mode', async () => {
    const view = await renderManager(props({
      authStatus: { authEnabled: false, readOnly: true, authenticated: false, canEdit: false },
      equipmentSettings: <section className="mock-pump-settings">Circulation pump</section>,
    }))

    expect(view.textContent).toContain('Public demo view')
    expect(view.querySelector('form.service-form')).toBeNull()
    expect(view.querySelector('.thermometer-settings')).toBeNull()
    expect(view.querySelector('.mock-pump-settings')).toBeNull()
    expect(view.querySelector('.demo-stocking-section')).not.toBeNull()
  })

  it('submits requiresAuth when "Only show when signed in" is checked', async () => {
    const onAdd = vi.fn(async () => undefined)
    const view = await renderManager(props({
      onAdd,
      authStatus: { authEnabled: true, readOnly: false, authenticated: true, canEdit: true, user: 'ryan' },
    }))

    const nameInput = view.querySelector<HTMLInputElement>('input[placeholder="e.g. Home Assistant"]')!
    const urlInput = view.querySelector<HTMLInputElement>('input[type="url"]')!
    const privateToggle = Array.from(view.querySelectorAll<HTMLLabelElement>('label.display-only-toggle'))
      .find((label) => label.textContent?.includes('Only show when signed in'))
      ?.querySelector<HTMLInputElement>('input[type="checkbox"]')!

    expect(privateToggle).not.toBeUndefined()
    await act(async () => {
      changeTextInput(nameInput, 'Private NAS')
      changeTextInput(urlInput, 'http://192.168.1.10:5000')
      privateToggle.click()
    })
    await submitForm(view.querySelector<HTMLFormElement>('form.service-form')!)

    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Private NAS',
      url: 'http://192.168.1.10:5000',
      requiresAuth: true,
    }))
  })
})

describe('ServiceManager predation settings and eaten rows (AQ-151)', () => {
  it('toggles predation, offers Add display grouper when absent, marks eaten rows 410 · Eaten, and restocks', async () => {
    const onTogglePredation = vi.fn()
    const onAddDisplayGrouper = vi.fn().mockResolvedValue(undefined)
    const onRestockEatenFish = vi.fn()
    const eatenServices = [{
      serviceId: 'router',
      serviceName: 'Royal Router',
      url: 'https://router.home.arpa',
      domain: 'router.home.arpa',
      preySpeciesId: 'royal-gramma',
      predatorServiceId: 'grouper',
      predatorName: 'Flagtail grouper',
      eatenAtMs: 1000,
    }]
    const view = await renderManager(props({
      services: [{ id: 'router', name: 'Royal Router', url: 'https://router.home.arpa', fishId: 'royal-gramma', isExample: false }],
      predationEnabled: true,
      onTogglePredation,
      onAddDisplayGrouper,
      eatenServices,
      onRestockEatenFish,
    }))

    const checkbox = view.querySelector<HTMLInputElement>('#predation-enabled-checkbox')!
    expect(checkbox.checked).toBe(true)
    await act(async () => { checkbox.click() })
    expect(onTogglePredation).toHaveBeenCalledWith(false)

    expect(view.querySelector('.managed-open.is-eaten')?.textContent).toBe('410 · Eaten')
    expect(view.querySelector('.managed-service a.managed-open')).toBeNull()
    expect(view.textContent).toContain('eaten')

    const addGrouperBtn = Array.from(view.querySelectorAll('button')).find(b => b.textContent === 'Add display grouper')!
    await act(async () => { addGrouperBtn.click() })
    expect(onAddDisplayGrouper).toHaveBeenCalledTimes(1)

    const restockBtn = Array.from(view.querySelectorAll('button')).find(b => b.textContent === 'Restock eaten fish')!
    await act(async () => { restockBtn.click() })
    expect(onRestockEatenFish).toHaveBeenCalledTimes(1)
  })
})

describe('ServiceManager pointer & glass reactions toggle (AQ-175)', () => {
  it('renders an accessible Pointer & glass reactions checkbox enabled by default and calls onTogglePointerReactions', async () => {
    const onTogglePointerReactions = vi.fn()
    const view = await renderManager(props({
      pointerReactionsEnabled: true,
      onTogglePointerReactions,
    }))

    const checkbox = view.querySelector<HTMLInputElement>('#pointer-reactions-enabled-checkbox')!
    const label = view.querySelector<HTMLLabelElement>('label[for="pointer-reactions-enabled-checkbox"]')!
    expect(checkbox).not.toBeNull()
    expect(label.textContent).toContain('Pointer & glass reactions')
    expect(checkbox.checked).toBe(true)
    expect(checkbox.getAttribute('aria-describedby')).toBe('pointer-reactions-hint')
    expect(view.querySelector('#pointer-reactions-hint')?.textContent).toContain('Pause')

    await act(async () => { checkbox.click() })
    expect(onTogglePointerReactions).toHaveBeenCalledExactlyOnceWith(false)
  })
})

describe('ServiceManager optional service categories (AQ-179)', () => {
  it('provides a labeled category input with datalist suggestions, renders row badges, and supports add/edit/clear', async () => {
    const onAdd = vi.fn<(draft: ServiceDraft) => Promise<void>>().mockResolvedValue(undefined)
    const onUpdate = vi.fn<(id: string, patch: Partial<ServiceDraft>) => Promise<void>>().mockResolvedValue(undefined)
    const mediaService: ServiceConfig = {
      id: 'plex',
      name: 'Plex',
      url: 'https://plex.example.test',
      fishId: 'blue-tang',
      category: 'Media',
      isExample: false,
    }
    const customCategoryService: ServiceConfig = {
      id: 'grafana',
      name: 'Grafana',
      url: 'https://grafana.example.test',
      fishId: 'yellow-tang',
      category: 'Observability',
      isExample: false,
    }
    const view = await renderManager(props({ services: [mediaService, customCategoryService], onAdd, onUpdate }))

    // Badges appear on rows with categories.
    const rowBadges = Array.from(view.querySelectorAll('.managed-service .category-badge')).map((el) => el.textContent)
    expect(rowBadges).toEqual(['Media', 'Observability'])

    // Explicit <label for> and <datalist> suggestions include defaults + existing custom categories.
    const categoryInput = view.querySelector<HTMLInputElement>('#service-category-input')!
    expect(categoryInput).not.toBeNull()
    expect(view.querySelector('label[for="service-category-input"]')?.textContent).toBe('Category (optional)')
    const datalist = view.querySelector<HTMLDataListElement>('#service-category-suggestions')!
    expect(categoryInput.getAttribute('list')).toBe(datalist.id)
    expect(Array.from(datalist.querySelectorAll('option')).map((opt) => opt.value)).toEqual([
      'Media',
      'Home',
      'Infra',
      'Tools',
      'Observability',
    ])

    // Add a service with a category.
    const nameInput = view.querySelector<HTMLInputElement>('input[placeholder="e.g. Home Assistant"]')!
    const urlInput = view.querySelector<HTMLInputElement>('input[type="url"]')!
    await act(async () => {
      changeTextInput(nameInput, 'Home Assistant')
      changeTextInput(urlInput, 'https://ha.example.test')
      changeTextInput(categoryInput, '  Home  ')
    })
    await submitForm(view.querySelector<HTMLFormElement>('form.service-form')!)
    expect(onAdd).toHaveBeenCalledWith({
      name: 'Home Assistant',
      url: 'https://ha.example.test',
      fishId: REEF_FISH[0].id,
      category: 'Home',
    })
    expect(categoryInput.value).toBe('')

    // Edit an existing categorized service, verify prefill, and clear category.
    await act(async () => {
      view.querySelector<HTMLButtonElement>('button[aria-label="Edit Plex"]')!.click()
    })
    expect(categoryInput.value).toBe('Media')
    await act(async () => { changeTextInput(categoryInput, '   ') })
    await submitForm(view.querySelector<HTMLFormElement>('form.service-form')!)
    expect(onUpdate).toHaveBeenCalledWith('plex', {
      name: 'Plex',
      url: 'https://plex.example.test',
      fishId: 'blue-tang',
      category: undefined,
    })
  })
})

describe('ServiceManager Zen display mode & photo capture (AQ-180)', () => {
  it('toggles Zen display mode via an explicitly labeled checkbox and captures a live aquarium photo with polite feedback', async () => {
    const onToggleZenMode = vi.fn<(enabled: boolean) => void>()
    let resolveCapture!: (result: { ok: true; filename: string; bytes: number }) => void
    const onCaptureSnapshot = vi.fn(
      () => new Promise<{ ok: true; filename: string; bytes: number }>((resolve) => { resolveCapture = resolve }),
    )
    const view = await renderManager(props({
      zenMode: false,
      onToggleZenMode,
      onCaptureSnapshot,
      canCaptureSnapshot: true,
    }))

    const zenToggle = view.querySelector<HTMLInputElement>('#zen-display-mode-checkbox')!
    expect(zenToggle).not.toBeNull()
    expect(zenToggle.checked).toBe(false)
    expect(view.querySelector('label[for="zen-display-mode-checkbox"]')?.textContent).toContain('Zen display mode')

    await act(async () => { zenToggle.click() })
    expect(onToggleZenMode).toHaveBeenCalledExactlyOnceWith(true)

    const captureBtn = view.querySelector<HTMLButtonElement>('.snapshot-action-button')!
    expect(captureBtn.disabled).toBe(false)
    expect(captureBtn.textContent).toContain('Capture photo')

    await act(async () => { captureBtn.click() })
    expect(onCaptureSnapshot).toHaveBeenCalledTimes(1)
    expect(captureBtn.disabled).toBe(true)
    expect(captureBtn.textContent).toContain('Capturing…')

    await act(async () => {
      resolveCapture({ ok: true, filename: 'aquarium-reef-2026-12-26-120000.png', bytes: 4096 })
    })
    expect(captureBtn.disabled).toBe(false)
    expect(view.querySelector('.display-action-status')?.getAttribute('role')).toBe('status')
    expect(view.querySelector('.display-action-status')?.getAttribute('aria-live')).toBe('polite')
    expect(view.querySelector('.display-action-status')?.textContent).toBe(
      'Aquarium photo saved as aquarium-reef-2026-12-26-120000.png.',
    )
  })

  it('disables Capture photo when the live 3D scene is unavailable and surfaces capture errors cleanly', async () => {
    const unavailableView = await renderManager(props({
      onCaptureSnapshot: vi.fn().mockResolvedValue({ ok: false, reason: 'unavailable' }),
      canCaptureSnapshot: false,
    }))
    expect(unavailableView.querySelector<HTMLButtonElement>('.snapshot-action-button')?.disabled).toBe(true)

    await unmountManager()
    const failingCapture = vi.fn().mockResolvedValue({ ok: false as const, reason: 'empty' as const })
    const readyView = await renderManager(props({
      zenMode: true,
      onCaptureSnapshot: failingCapture,
      canCaptureSnapshot: true,
    }))
    expect(readyView.querySelector<HTMLInputElement>('#zen-display-mode-checkbox')?.checked).toBe(true)
    await act(async () => { readyView.querySelector<HTMLButtonElement>('.snapshot-action-button')!.click() })
    expect(readyView.querySelector('.display-action-status')?.textContent).toContain('Could not capture')
  })
})

describe('ServiceManager ambient reef sound settings (AQ-181)', () => {
  it('defaults unchecked at 50% volume and wires both toggle and volume slider callbacks', async () => {
    const onToggleAudio = vi.fn<(enabled: boolean) => void>()
    const onChangeAudioVolume = vi.fn<(volume: number) => void>()
    const view = await renderManager(props({ onToggleAudio, onChangeAudioVolume }))

    const checkbox = view.querySelector<HTMLInputElement>('.audio-setting-toggle input[type="checkbox"]')!
    const slider = view.querySelector<HTMLInputElement>('.audio-volume-slider')!
    const readout = view.querySelector<HTMLOutputElement>('.audio-volume-readout')!

    expect(checkbox).not.toBeNull()
    expect(checkbox.checked).toBe(false)
    expect(checkbox.disabled).toBe(false)
    expect(slider.min).toBe('0')
    expect(slider.max).toBe('100')
    expect(slider.value).toBe('50')
    expect(slider.style.getPropertyValue('--control-value')).toBe('50')
    expect(readout.textContent).toBe('50%')
    expect(view.querySelector(`label[for="${slider.id}"]`)?.textContent).toBe('Volume')

    await act(async () => { checkbox.click() })
    expect(onToggleAudio).toHaveBeenCalledExactlyOnceWith(true)

    await act(async () => { changeTextInput(slider, '75') })
    expect(onChangeAudioVolume).toHaveBeenCalledWith(0.75)
  })

  it('communicates paused, reduced-motion, armed, and unsupported audio states clearly', async () => {
    const view = await renderManager(props({
      audioEnabled: true,
      audioVolume: 0.65,
      audioSuspendedReason: 'paused',
    }))
    expect(view.querySelector<HTMLInputElement>('.audio-setting-toggle input[type="checkbox"]')?.checked).toBe(true)
    expect(view.querySelector('.audio-settings p')?.textContent).toContain('Faded to silence while tank motion is paused')

    await unmountManager()
    const reducedView = await renderManager(props({
      audioEnabled: true,
      audioVolume: 0.65,
      audioSuspendedReason: 'reduced-motion',
    }))
    expect(reducedView.querySelector('.audio-settings p')?.textContent).toContain('system reduced motion is enabled')

    await unmountManager()
    const armedView = await renderManager(props({
      audioEnabled: false,
      audioArmed: true,
      audioVolume: 0.65,
    }))
    expect(armedView.querySelector('.audio-settings p')?.textContent).toContain('Saved on — click anywhere or toggle above')

    await unmountManager()
    const unsupportedView = await renderManager(props({
      audioSupported: false,
    }))
    expect(unsupportedView.querySelector<HTMLInputElement>('.audio-setting-toggle input[type="checkbox"]')?.disabled).toBe(true)
    expect(unsupportedView.querySelector<HTMLInputElement>('.audio-volume-slider')?.disabled).toBe(true)
    expect(unsupportedView.querySelector('.audio-settings p')?.textContent).toContain('Web Audio is unavailable')
  })
})

describe('ServiceManager habitat preset selector (AQ-211)', () => {
  it('renders native radio buttons in a fieldset/legend defaulting to Reef Tank and switches to Rio Negro Blackwater', async () => {
    const onChangeHabitatPreset = vi.fn<(preset: 'reef' | 'rio-negro') => void>()
    const view = await renderManager(props({
      habitatPreset: 'reef',
      onChangeHabitatPreset,
    }))

    const fieldset = view.querySelector<HTMLFieldSetElement>('.habitat-settings-fieldset')!
    expect(fieldset).not.toBeNull()
    expect(fieldset.querySelector('legend')?.textContent).toBe('Aquarium biotope')

    const reefRadio = view.querySelector<HTMLInputElement>('#habitat-preset-reef')!
    const rioRadio = view.querySelector<HTMLInputElement>('#habitat-preset-rio-negro')!
    expect(reefRadio.type).toBe('radio')
    expect(reefRadio.name).toBe('habitat-preset')
    expect(reefRadio.checked).toBe(true)
    expect(rioRadio.checked).toBe(false)
    expect(view.querySelector('label[for="habitat-preset-rio-negro"]')?.textContent).toContain('Rio Negro Blackwater')

    await act(async () => { rioRadio.click() })
    expect(onChangeHabitatPreset).toHaveBeenCalledExactlyOnceWith('rio-negro')

    await unmountManager()
    const rioView = await renderManager(props({
      habitatPreset: 'rio-negro',
      onChangeHabitatPreset,
    }))
    expect(rioView.querySelector<HTMLInputElement>('#habitat-preset-rio-negro')?.checked).toBe(true)
    expect(rioView.querySelector('.habitat-settings-summary')?.textContent).toContain('saved service links')
  })
})

describe('ServiceManager graphics quality selector (AQ-215)', () => {
  it('renders native radio buttons reflecting server default, updates preference, and notes URL query overrides', async () => {
    const onChangeQualityPreference = vi.fn<(preference: 'default' | 'standard' | 'medium' | 'max') => void>()
    const view = await renderManager(props({
      qualityPreference: 'default',
      serverDefaultQuality: 'max',
      onChangeQualityPreference,
    }))

    const fieldset = view.querySelector<HTMLFieldSetElement>('.quality-settings-fieldset')!
    expect(fieldset).not.toBeNull()
    expect(fieldset.querySelector('legend')?.textContent).toBe('Asset & resolution tier')

    const defaultRadio = view.querySelector<HTMLInputElement>('#reef-quality-default')!
    const maxRadio = view.querySelector<HTMLInputElement>('#reef-quality-max')!
    const mediumRadio = view.querySelector<HTMLInputElement>('#reef-quality-medium')!
    expect(defaultRadio.type).toBe('radio')
    expect(defaultRadio.name).toBe('reef-quality')
    expect(defaultRadio.checked).toBe(true)
    expect(maxRadio.checked).toBe(false)
    expect(view.querySelector('label[for="reef-quality-default"]')?.textContent).toContain('Currently Max')
    expect(view.querySelector('.quality-settings-summary')?.textContent).toContain('Active: Max (following server default)')

    await act(async () => { mediumRadio.click() })
    expect(onChangeQualityPreference).toHaveBeenCalledExactlyOnceWith('medium')

    await unmountManager()
    const queryOverrideView = await renderManager(props({
      qualityPreference: 'default',
      serverDefaultQuality: 'max',
      qualityQueryOverride: 'standard',
      onChangeQualityPreference,
    }))
    expect(queryOverrideView.querySelector('.quality-settings-summary')?.textContent).toContain('?reefQuality=standard')
  })
})

describe('Reef fish mode', () => {
  it('switches views independently of service edits and hides the control in freshwater', async () => {
    const change = vi.fn()
    const input = props({ services: [existingService], onChangeReefStocking: change })
    const view = await renderManager(input)
    const select = view.querySelector<HTMLSelectElement>('.reef-stocking-field select')!
    expect(select.value).toBe('normal')
    await act(async () => {
      select.value = 'clown'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(change).toHaveBeenCalledExactlyOnceWith('clown')
    await act(async () => {
      select.value = 'nemo'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(change).toHaveBeenLastCalledWith('nemo')
    expect(input.onUpdate).not.toHaveBeenCalled()
    await unmountManager()
    const river = await renderManager({ ...input, habitatPreset: 'rio-negro' })
    expect(river.querySelector('.reef-stocking-field')).toBeNull()
  })
})
