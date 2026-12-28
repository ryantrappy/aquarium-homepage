// @vitest-environment happy-dom
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { FeedingControl } from './FeedingControl'
import type { ReefFoodMode } from '../lib/reef-foods'

it('selects food without dispensing, restores focus, and leaves Feed as a separate action', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const feed = vi.fn()
  function Example({ canChoose = true }: { canChoose?: boolean }) {
    const [mode, setMode] = useState<ReefFoodMode>('mix')
    return <FeedingControl mode={mode} canChoose={canChoose} paused={false} reducedMotion={false} isFeeding={false} onModeChange={setMode} onFeed={() => feed(mode)} />
  }
  try {
    await act(async () => root.render(<Example />))
    const toggle = host.querySelector<HTMLButtonElement>('.feed-type-control')!
    const quick = host.querySelector<HTMLButtonElement>('.feed-control')!
    expect(host.querySelector('.feed-type-options')).toBeNull()
    await act(async () => quick.click())
    expect(feed).toHaveBeenLastCalledWith('mix')

    await act(async () => toggle.click())
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toBe('Reef mix')
    const options = Array.from(host.querySelectorAll<HTMLButtonElement>('.feed-type-option'))
    expect(options.map(option => option.textContent)).toEqual(['Reef mix', 'Floating pellets', 'Algae wafers', 'Reef plankton'])
    await act(async () => options[2]!.click())
    expect(feed).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(toggle)
    expect(toggle.getAttribute('aria-label')).toContain('Algae wafers')
    await act(async () => quick.click())
    expect(feed).toHaveBeenLastCalledWith('algae-wafers')

    await act(async () => toggle.click())
    const selected = host.querySelector<HTMLButtonElement>('.feed-type-option[aria-pressed="true"]')!
    expect(selected.textContent).toBe('Algae wafers')
    await act(async () => selected.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))
    expect(document.activeElement).toBe(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    await act(async () => root.render(<Example canChoose={false} />))
    expect(host.querySelector('.feed-type-control')).toBeNull()
    expect(host.querySelector('.feed-control')).toBe(quick)
  } finally {
    await act(async () => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})
