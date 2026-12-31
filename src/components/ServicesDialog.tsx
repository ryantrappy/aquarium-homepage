import { useEffect, useRef } from 'react'
import { DEFAULT_HABITAT_PRESET, type HabitatPreset } from '../lib/habitat-preset'
import { resolveHabitatUiCopy } from '../lib/habitat-species'
import type { ServiceConfig } from '../lib/services'
import type { EatenServiceRecord } from '../lib/predation-settings'
import { ServiceDock } from './ServiceDock'
import { CloseIcon } from './Icons'

type ServicesDialogProps = {
  services: ServiceConfig[]
  eatenServices?: readonly EatenServiceRecord[]
  habitatPreset?: HabitatPreset
  onRestockEatenFish?: () => void
  onFollowService?: (serviceId: string) => void
  onHighlightService?: (serviceId: string | undefined) => void
  onFocusService?: (serviceId: string) => void
  onClose: () => void
  onManage: () => void
  demoMode?: boolean
}

export function ServicesDialog({
  services,
  eatenServices = [],
  habitatPreset = DEFAULT_HABITAT_PRESET,
  onRestockEatenFish,
  onFollowService,
  onHighlightService,
  onFocusService,
  onClose,
  onManage,
  demoMode = false,
}: ServicesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const linkCount = services.filter(service => service.url).length
  const habitatCopy = resolveHabitatUiCopy(habitatPreset)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    searchInputRef.current?.focus()
    return () => { if (dialog?.open) dialog.close() }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="services-dialog"
      aria-labelledby="services-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <header className="services-dialog-header">
        <div>
          <p>{demoMode ? 'Demo shortcuts' : 'Find a shortcut'}</p>
          <h2 id="services-title">{habitatCopy.servicesHeading}</h2>
          <span>{demoMode ? linkCount : services.length} {demoMode
            ? (linkCount === 1 ? 'demo link' : 'demo links')
            : (services.length === 1 ? 'service' : 'services')}</span>
        </div>
        <div className="services-dialog-actions">
          <button className="dialog-manage-button" type="button" onClick={onManage}>{demoMode ? 'Customize' : 'Manage'}</button>
          <button className="icon-button close-button" type="button" onClick={onClose} aria-label="Close services"><CloseIcon /></button>
        </div>
      </header>
      <ServiceDock
        services={services}
        eatenServices={eatenServices}
        habitatPreset={habitatPreset}
        onRestockEatenFish={onRestockEatenFish}
        onFollowService={onFollowService}
        onHighlightService={onHighlightService}
        onFocusService={onFocusService}
        onClose={onClose}
        searchInputRef={searchInputRef}
        autoFocusSearch
      />
    </dialog>
  )
}
