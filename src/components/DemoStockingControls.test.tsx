// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_INVERT_COUNT, MAX_DEMO_FISH_COUNT, TOTAL_DEMO_INHABITANTS } from '../lib/demo-services'
import { DemoStockingControls } from './DemoStockingControls'

let root: Root | undefined
let container: HTMLDivElement | undefined

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(async () => {
  if (root) await act(async () => { root!.unmount() })
  container?.remove()
  root = undefined
  container = undefined
  vi.unstubAllGlobals()
})

async function renderControls(props: React.ComponentProps<typeof DemoStockingControls>) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => { root!.render(<DemoStockingControls {...props} />) })
  return container
}

describe('DemoStockingControls (AQ-158)', () => {
  it('renders an accessible fish-count slider, stepper buttons, and Max fish checkbox', async () => {
    const onChangeFishCount = vi.fn()
    const onToggleMaxFish = vi.fn()

    const view = await renderControls({
      fishCount: 5,
      maxFish: false,
      onChangeFishCount,
      onToggleMaxFish,
    })

    const slider = view.querySelector<HTMLInputElement>('input[type="range"]')!
    const checkbox = view.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    const decrement = view.querySelector<HTMLButtonElement>('button[aria-label="Remove one demo fish"]')!
    const increment = view.querySelector<HTMLButtonElement>('button[aria-label="Add one demo fish"]')!

    expect(slider.min).toBe('1')
    expect(slider.max).toBe(String(MAX_DEMO_FISH_COUNT))
    expect(slider.value).toBe('5')
    expect(slider.disabled).toBe(false)
    expect(slider.style.getPropertyValue('--control-value')).toBe('5')
    expect(view.querySelector(`label[for="${slider.id}"]`)?.textContent).toBe('Number of fish')
    expect(view.querySelector(`label[for="${checkbox.id}"]`)?.textContent).toContain('Max fish')
    expect(view.textContent).toContain('Ocellaris clownfish through Banggai cardinalfish')
    expect(view.textContent).toContain('Next: Blue-green chromis')

    await act(async () => { increment.click() })
    expect(onChangeFishCount).toHaveBeenCalledWith(6)

    await act(async () => { decrement.click() })
    expect(onChangeFishCount).toHaveBeenCalledWith(4)

    await act(async () => { checkbox.click() })
    expect(onToggleMaxFish).toHaveBeenCalledWith(true)
  })

  it('disables the fish-count slider and announces all fish and inverts when Max fish is checked', async () => {
    const onChangeFishCount = vi.fn()
    const onToggleMaxFish = vi.fn()

    const view = await renderControls({
      fishCount: 7,
      maxFish: true,
      onChangeFishCount,
      onToggleMaxFish,
    })

    const slider = view.querySelector<HTMLInputElement>('input[type="range"]')!
    const checkbox = view.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    const decrement = view.querySelector<HTMLButtonElement>('button[aria-label="Remove one demo fish"]')!
    const increment = view.querySelector<HTMLButtonElement>('button[aria-label="Add one demo fish"]')!

    expect(checkbox.checked).toBe(true)
    expect(slider.disabled).toBe(true)
    expect(decrement.disabled).toBe(true)
    expect(increment.disabled).toBe(true)
    expect(view.textContent).toContain(`All ${TOTAL_DEMO_INHABITANTS} (${MAX_DEMO_FISH_COUNT} fish + ${DEMO_INVERT_COUNT} inverts)`)

    await act(async () => { checkbox.click() })
    expect(onToggleMaxFish).toHaveBeenCalledWith(false)
  })
})
