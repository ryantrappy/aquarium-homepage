import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import {
  getServiceCategories,
  hasServiceUrl,
  matchesServiceCategory,
  type ServiceConfig,
} from '../lib/services'
import { DEFAULT_HABITAT_PRESET, type HabitatPreset } from '../lib/habitat-preset'
import { buildHabitatDisplaySpeciesMap, resolveHabitatUiCopy } from '../lib/habitat-species'
import type { EatenServiceRecord } from '../lib/predation-settings'
import type { ReefInhabitant } from '../lib/reef-stocking'
import { SearchIcon } from './Icons'

type ServiceDockProps = {
  services: ReefInhabitant[]
  eatenServices?: readonly EatenServiceRecord[]
  habitatPreset?: HabitatPreset
  onRestockEatenFish?: () => void
  onFollowService?: (serviceId: string) => void
  onHighlightService?: (serviceId: string | undefined) => void
  onFocusService?: (serviceId: string) => void
  onClose?: () => void
  searchInputRef?: RefObject<HTMLInputElement | null>
  autoFocusSearch?: boolean
}

export function ServiceDock({
  services,
  eatenServices = [],
  habitatPreset = DEFAULT_HABITAT_PRESET,
  onRestockEatenFish,
  onFollowService,
  onHighlightService,
  onFocusService,
  onClose,
  searchInputRef,
  autoFocusSearch = false,
}: ServiceDockProps) {
  const baseId = useId()
  const searchInputId = `${baseId}-search`
  const listboxId = `${baseId}-listbox`
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [expandedEatenId, setExpandedEatenId] = useState<string | null>(null)
  const interactionModeRef = useRef<'keyboard' | 'pointer'>('keyboard')
  const internalSearchRef = useRef<HTMLInputElement | null>(null)
  const optionRefs = useRef(new Map<string, HTMLElement>())
  const onHighlightRef = useRef(onHighlightService)
  onHighlightRef.current = onHighlightService

  const eatenById = useMemo(
    () => new Map(eatenServices.map((record) => [record.serviceId, record])),
    [eatenServices],
  )

  const displaySpeciesByServiceId = useMemo(
    () => buildHabitatDisplaySpeciesMap(services, habitatPreset),
    [habitatPreset, services],
  )
  const habitatCopy = resolveHabitatUiCopy(habitatPreset)

  const renderableServices = useMemo(
    () => services.filter((service) => displaySpeciesByServiceId.has(service.id)),
    [displaySpeciesByServiceId, services],
  )

  const categories = useMemo(
    () => getServiceCategories(renderableServices),
    [renderableServices],
  )

  const effectiveCategory = useMemo(() => {
    if (!selectedCategory) return null
    const lower = selectedCategory.toLocaleLowerCase()
    return categories.find((category) => category.toLocaleLowerCase() === lower) ?? null
  }, [categories, selectedCategory])

  useEffect(() => {
    if (selectedCategory !== null && effectiveCategory === null) {
      setSelectedCategory(null)
    }
  }, [effectiveCategory, selectedCategory])

  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return renderableServices.filter((service) => {
      if (!matchesServiceCategory(service, effectiveCategory)) return false
      if (!term) return true
      const fish = service.shortcutOnly ? undefined : displaySpeciesByServiceId.get(service.id)
      const eaten = eatenById.get(service.id)
      const linkText = eaten ? `eaten 410 ${eaten.domain}` : hasServiceUrl(service) ? service.url : 'no link display fish'
      return `${service.name} ${service.category ?? ''} ${linkText} ${fish?.commonName ?? ''} ${fish?.scientificName ?? ''}`.toLocaleLowerCase().includes(term)
    })
  }, [displaySpeciesByServiceId, eatenById, effectiveCategory, query, renderableServices])

  const resolvedActiveIndex = matches.length === 0 || activeIndex < 0
    ? -1
    : Math.min(activeIndex, matches.length - 1)
  const activeService = resolvedActiveIndex >= 0 ? matches[resolvedActiveIndex] : undefined
  const optionIdFor = (serviceId: string) => `${baseId}-option-${serviceId}`
  const activeOptionId = activeService ? optionIdFor(activeService.id) : undefined
  const expandedEaten = expandedEatenId ? eatenById.get(expandedEatenId) : undefined

  useEffect(() => {
    onHighlightRef.current?.(activeService?.shortcutOnly ? undefined : activeService?.id)
  }, [activeService?.id, activeService?.shortcutOnly])

  useEffect(() => () => {
    onHighlightRef.current?.(undefined)
  }, [])

  function bindSearchInput(element: HTMLInputElement | null) {
    internalSearchRef.current = element
    if (searchInputRef) searchInputRef.current = element
  }

  function scrollOptionIntoView(serviceId: string) {
    optionRefs.current.get(serviceId)?.scrollIntoView?.({ block: 'nearest' })
  }

  function moveActive(delta: 1 | -1, moveFocus = false) {
    if (matches.length === 0) return
    interactionModeRef.current = 'keyboard'
    let nextIndex: number
    if (resolvedActiveIndex < 0) {
      nextIndex = delta > 0 ? 0 : matches.length - 1
    } else {
      nextIndex = (resolvedActiveIndex + delta + matches.length) % matches.length
    }
    setActiveIndex(nextIndex)
    const nextService = matches[nextIndex]
    if (!nextService) return
    scrollOptionIntoView(nextService.id)
    if (moveFocus) {
      optionRefs.current.get(nextService.id)?.focus()
    }
  }

  function activateService(service: ServiceConfig) {
    const eaten = eatenById.get(service.id)
    if (eaten) {
      setExpandedEatenId((prev) => (prev === service.id ? null : service.id))
      return
    }
    if (hasServiceUrl(service)) {
      window.open(service.url, '_blank', 'noopener,noreferrer')
      onClose?.()
      return
    }
    onFocusService?.(service.id)
    onClose?.()
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      if (matches.length === 0) return
      event.preventDefault()
      moveActive(1)
      return
    }
    if (event.key === 'ArrowUp') {
      if (matches.length === 0) return
      event.preventDefault()
      moveActive(-1)
      return
    }
    if (event.key === 'Enter') {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      event.preventDefault()
      const target = activeService ?? matches[0]
      if (target) activateService(target)
      return
    }
    if (event.key === 'Escape') {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      if (onClose) {
        event.preventDefault()
        onClose()
      }
    }
  }

  function onOptionKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveActive(1, true)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveActive(-1, true)
    }
  }

  const trimmedQuery = query.trim()
  const isFiltered = trimmedQuery.length > 0 || effectiveCategory !== null
  const resultAnnouncement = matches.length === 0
    ? `No matching services${effectiveCategory ? ` in ${effectiveCategory}` : ''}.`
    : isFiltered
      ? `${matches.length} of ${renderableServices.length} ${matches.length === 1 ? 'service' : 'services'} shown${effectiveCategory ? ` in ${effectiveCategory}` : ''}.`
      : `${matches.length} ${matches.length === 1 ? 'service' : 'services'} available.`

  return (
    <nav className="service-dock" aria-label="Services">
      <search className="service-dock-search">
        <div className="search-field">
          <SearchIcon className="search-icon" />
          <label htmlFor={searchInputId} className="sr-only">Search services</label>
          <input
            ref={bindSearchInput}
            id={searchInputId}
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={matches.length > 0}
            aria-controls={matches.length > 0 ? listboxId : undefined}
            aria-activedescendant={activeOptionId}
            value={query}
            autoFocus={autoFocusSearch}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(event) => {
              setQuery(event.target.value)
              interactionModeRef.current = 'keyboard'
              setActiveIndex(0)
            }}
            onKeyDown={onSearchKeyDown}
            placeholder="Find a service"
          />
          {query && (
            <button
              type="button"
              className="clear-search"
              onClick={() => {
                setQuery('')
                interactionModeRef.current = 'keyboard'
                setActiveIndex(0)
                internalSearchRef.current?.focus()
              }}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
        {categories.length > 0 && (
          <div className="service-category-filters" role="group" aria-label="Filter by category">
            <button
              type="button"
              className={`category-pill${effectiveCategory === null ? ' is-active' : ''}`}
              aria-pressed={effectiveCategory === null}
              onClick={() => {
                setSelectedCategory(null)
                interactionModeRef.current = 'keyboard'
                setActiveIndex(0)
              }}
            >
              All
            </button>
            {categories.map((category) => {
              const pressed = effectiveCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  className={`category-pill${pressed ? ' is-active' : ''}`}
                  aria-pressed={pressed}
                  onClick={() => {
                    setSelectedCategory(pressed ? null : category)
                    interactionModeRef.current = 'keyboard'
                    setActiveIndex(0)
                  }}
                >
                  {category}
                </button>
              )
            })}
          </div>
        )}
      </search>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{resultAnnouncement}</p>
      {matches.length ? (
        <ul
          id={listboxId}
          className="service-list"
          role="listbox"
          aria-label="Matching services"
          onMouseLeave={() => {
            if (interactionModeRef.current === 'pointer') {
              setActiveIndex(-1)
            }
          }}
        >
          {matches.map((service, index) => {
            const fish = displaySpeciesByServiceId.get(service.id)
            if (!fish) return null
            const isActive = index === resolvedActiveIndex
            const optionId = optionIdFor(service.id)
            const eaten = eatenById.get(service.id)
            const bindOption = (element: HTMLElement | null) => {
              if (element) optionRefs.current.set(service.id, element)
              else optionRefs.current.delete(service.id)
            }
            const onMouseEnter = () => {
              interactionModeRef.current = 'pointer'
              setActiveIndex(index)
            }
            const onFocus = () => {
              interactionModeRef.current = 'keyboard'
              setActiveIndex(index)
            }

            if (eaten) {
              return (
                <li key={service.id} role="none">
                  <button
                    ref={bindOption}
                    id={optionId}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`service-link is-eaten${isActive ? ' is-active' : ''}`}
                    onMouseEnter={onMouseEnter}
                    onFocus={onFocus}
                    onKeyDown={onOptionKeyDown}
                    onClick={() => setExpandedEatenId(expandedEatenId === service.id ? null : service.id)}
                  >
                    <span className={`dock-fish dock-${fish.id}`} aria-hidden="true"><img src={fish.thumbnail} alt="" /></span>
                    <span className="service-text">
                      <span className="service-name">
                        {service.name}
                        {service.category && <small className="category-badge">{service.category}</small>}
                        <small className="eaten-badge">410 · Eaten</small>
                      </span>
                      <span className="service-species">Swallowed by {eaten.predatorName}</span>
                    </span>
                    <span className="service-open is-eaten" aria-hidden="true">410</span>
                  </button>
                </li>
              )
            }

            const linked = hasServiceUrl(service)
            if (!linked) {
              return (
                <li key={service.id} className="service-row" role="none">
                  <button
                    ref={bindOption}
                    id={optionId}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`service-link is-unlinked${isActive ? ' is-active' : ''}`}
                    aria-label={`${service.name} (${fish.commonName}, no link — inspect fish)`}
                    onMouseEnter={onMouseEnter}
                    onFocus={onFocus}
                    onKeyDown={onOptionKeyDown}
                    onClick={() => {
                      onFocusService?.(service.id)
                      onClose?.()
                    }}
                  >
                    <span className={`dock-fish dock-${fish.id}`} aria-hidden="true"><img src={fish.thumbnail} alt="" /></span>
                    <span className="service-text">
                      <span className="service-name">
                        {service.name}
                        {service.category && <small className="category-badge">{service.category}</small>}
                        <small className="no-link-badge">no link</small>
                        {service.isExample && <small>example</small>}
                      </span>
                      <span className="service-species">{fish.commonName} · Display only</span>
                    </span>
                    <span className="service-open is-unlinked" aria-hidden="true">Inspect</span>
                  </button>
                  {onFollowService && (
                    <button
                      type="button"
                      className="service-follow-button"
                      onClick={() => onFollowService(service.id)}
                      aria-label={`Follow ${service.name} (${fish.commonName})`}
                    >
                      Follow
                    </button>
                  )}
                </li>
              )
            }

            return (
              <li key={service.id} className="service-row" role="none">
                <a
                  ref={bindOption}
                  id={optionId}
                  role="option"
                  aria-selected={isActive}
                  className={`service-link${isActive ? ' is-active' : ''}`}
                  href={service.url}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={onMouseEnter}
                  onFocus={onFocus}
                  onKeyDown={onOptionKeyDown}
                >
                  <span className={`dock-fish dock-${fish.id}`} aria-hidden="true">
                    {service.shortcutOnly ? '↗' : <img src={fish.thumbnail} alt="" />}
                  </span>
                  <span className="service-text">
                    <span className="service-name">
                      {service.name}
                      {service.category && <small className="category-badge">{service.category}</small>}
                      {service.isExample && <small>example</small>}
                    </span>
                    <span className="service-species">{service.shortcutOnly ? 'Shortcut only' : fish.commonName}</span>
                  </span>
                  <span className="service-open" aria-hidden="true">↗</span>
                </a>
                {onFollowService && !service.shortcutOnly && (
                  <button
                    type="button"
                    className="service-follow-button"
                    onClick={() => onFollowService(service.id)}
                    aria-label={`Follow ${service.name} (${fish.commonName})`}
                  >
                    Follow
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="empty-search-state">
          <p className="empty-search">
            {trimmedQuery && effectiveCategory
              ? `No services match “${trimmedQuery}” in ${effectiveCategory}.`
              : trimmedQuery
                ? `No services match “${trimmedQuery}”. Try another name.`
                : effectiveCategory
                  ? `No services in ${effectiveCategory}.`
                  : habitatCopy.emptyServicesMessage}
          </p>
          {isFiltered && (
            <button
              type="button"
              className="empty-search-reset"
              onClick={() => {
                setQuery('')
                setSelectedCategory(null)
                interactionModeRef.current = 'keyboard'
                setActiveIndex(0)
                internalSearchRef.current?.focus()
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      {expandedEaten && (
        <div className="eaten-dns-banner" role="alert">
          <p className="eaten-dns-code"><strong>ERR_FISH_EATEN</strong> · HTTP 410 Gone · Digestive Name System</p>
          <p className="eaten-dns-copy"><code>{expandedEaten.domain}</code> is temporarily unreachable — swallowed whole by {expandedEaten.predatorName}.</p>
          {onRestockEatenFish && (
            <button
              type="button"
              className="eaten-dns-restock"
              onClick={() => {
                setExpandedEatenId(null)
                onRestockEatenFish()
              }}
            >
              Restock tank
            </button>
          )}
        </div>
      )}
      <p className="dock-footnote">Use <span>↑↓</span> and <span>Enter</span> to jump right in. Links open in a new tab.</p>
    </nav>
  )
}
