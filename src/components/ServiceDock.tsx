import { useMemo, useState } from 'react'
import { hasServiceUrl, type ServiceConfig } from '../lib/services'
import { getFishById } from '../lib/fish'
import type { EatenServiceRecord } from '../lib/predation-settings'
import { SearchIcon } from './Icons'

type ServiceDockProps = {
  services: ServiceConfig[]
  eatenServices?: readonly EatenServiceRecord[]
  onRestockEatenFish?: () => void
  onFollowService?: (serviceId: string) => void
}

export function ServiceDock({ services, eatenServices = [], onRestockEatenFish, onFollowService }: ServiceDockProps) {
  const [query, setQuery] = useState('')
  const [expandedEatenId, setExpandedEatenId] = useState<string | null>(null)
  const eatenById = useMemo(
    () => new Map(eatenServices.map((record) => [record.serviceId, record])),
    [eatenServices],
  )
  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    if (!term) return services
    return services.filter((service) => {
      const fish = getFishById(service.fishId)
      const eaten = eatenById.get(service.id)
      const linkText = eaten ? `eaten 410 ${eaten.domain}` : hasServiceUrl(service) ? service.url : 'no link display fish'
      return `${service.name} ${linkText} ${fish?.commonName ?? ''}`.toLocaleLowerCase().includes(term)
    })
  }, [eatenById, query, services])

  return (
    <nav className="service-dock" aria-label="Services">
      <label className="search-field">
        <SearchIcon className="search-icon" />
        <span className="sr-only">Search services</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a service" />
        {query && <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
      </label>
      {matches.length ? (
        <ul className="service-list">
          {matches.map((service) => {
            const fish = getFishById(service.fishId)
            if (!fish) return null
            const eaten = eatenById.get(service.id)
            if (eaten) {
              const expanded = expandedEatenId === service.id
              return (
                <li key={service.id}>
                  <button
                    type="button"
                    className="service-link is-eaten"
                    aria-expanded={expanded}
                    onClick={() => setExpandedEatenId(expanded ? null : service.id)}
                  >
                    <span className={`dock-fish dock-${fish.id}`} aria-hidden="true"><img src={fish.thumbnail} alt="" /></span>
                    <span className="service-text">
                      <span className="service-name">{service.name}<small className="eaten-badge">410 · Eaten</small></span>
                      <span className="service-species">Swallowed by {eaten.predatorName}</span>
                    </span>
                    <span className="service-open is-eaten" aria-hidden="true">410</span>
                  </button>
                  {expanded && (
                    <div className="eaten-dns-banner" role="alert">
                      <p className="eaten-dns-code"><strong>ERR_FISH_EATEN</strong> · HTTP 410 Gone · Digestive Name System</p>
                      <p className="eaten-dns-copy"><code>{eaten.domain}</code> is temporarily unreachable — swallowed whole by {eaten.predatorName}.</p>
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
                </li>
              )
            }
            const linked = hasServiceUrl(service)
            if (!linked) {
              return <li key={service.id} className="service-row">
                <div className="service-link is-unlinked">
                  <span className={`dock-fish dock-${fish.id}`} aria-hidden="true"><img src={fish.thumbnail} alt="" /></span>
                  <span className="service-text"><span className="service-name">{service.name}<small className="no-link-badge">no link</small>{service.isExample && <small>example</small>}</span><span className="service-species">{fish.commonName} · Display only</span></span>
                </div>
                {onFollowService ? (
                  <button
                    type="button"
                    className="service-follow-button"
                    onClick={() => onFollowService(service.id)}
                    aria-label={`Follow ${service.name} (${fish.commonName})`}
                  >
                    Follow
                  </button>
                ) : (
                  <span className="service-open is-unlinked" aria-hidden="true">—</span>
                )}
              </li>
            }
            return <li key={service.id} className="service-row">
              <a className="service-link" href={service.url} target="_blank" rel="noreferrer">
                <span className={`dock-fish dock-${fish.id}`} aria-hidden="true"><img src={fish.thumbnail} alt="" /></span>
                <span className="service-text"><span className="service-name">{service.name}{service.isExample && <small>example</small>}</span><span className="service-species">{fish.commonName}</span></span>
                <span className="service-open" aria-hidden="true">↗</span>
              </a>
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
          })}
        </ul>
      ) : <p className="empty-search">No services match “{query}”. Try another name.</p>}
      <p className="dock-footnote">Links open in a new tab.</p>
    </nav>
  )
}
