import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { ZodError } from 'zod'
import { REEF_FISH, getFishById } from '../lib/fish'
import { DEFAULT_DEMO_FISH_COUNT } from '../lib/demo-services'
import { isPredationPreySpecies, isPredatorSpecies, type EatenServiceRecord } from '../lib/predation-settings'
import { DEFAULT_REEF_AUDIO_VOLUME, normalizeReefAudioVolume } from '../lib/reef-audio'
import {
  SUGGESTED_SERVICE_CATEGORIES,
  getServiceCategories,
  hasServiceUrl,
  normalizeServiceCategory,
  type ServiceConfig,
  type ServiceDraft,
} from '../lib/services'
import { MAX_SERVICE_CATEGORY_LENGTH } from '../lib/validation'
import { DEFAULT_AUTH_STATUS, type AuthStatus } from '../lib/auth'
import { ReefStockingControl } from './ReefStockingControl'
import type { ReefStocking } from '../lib/reef-stocking'
import { DemoStockingControls } from './DemoStockingControls'
import { FishPickerPreview } from './FishPickerPreview'
import { CameraIcon, CloseIcon } from './Icons'
import { formatSnapshotResultMessage, type SnapshotExportResult } from '../lib/aquarium-snapshot'
import assetCreditsUrl from '../rendering/proof/ASSET_NOTICES.md?url'
import {
  DEFAULT_HABITAT_PRESET,
  HABITAT_PRESET_OPTIONS,
  describeHabitatPreset,
  type HabitatPreset,
} from '../lib/habitat-preset'
import {
  DEFAULT_REEF_QUALITY,
  DEFAULT_REEF_QUALITY_PREFERENCE,
  buildReefQualityOptions,
  describeReefQualitySummary,
  resolveEffectiveReefQuality,
  type ReefQuality,
  type ReefQualityPreference,
} from '../lib/quality-settings'
import {
  DEFAULT_LIGHTING_MODE,
  DEFAULT_WEATHER_MODE,
  DEFAULT_WEATHER_MODE_ENABLED,
  LIGHTING_MODE_OPTIONS,
  WEATHER_MODE_OPTIONS,
  describeLightingMode,
  describePhotoperiodPhase,
  describeWeatherMode,
  normalizeLightingMode,
  normalizeWeatherMode,
  resolvePhotoperiodWeights,
  type LightingMode,
  type WeatherMode,
} from '../lib/lighting-settings'
import {
  DEFAULT_TERRITORY_ZONING_ENABLED,
  resolveCategoryTerritoryAssignments,
} from '../lib/territory-zoning'
import {
  DEFAULT_CPU_TEMPERATURE_SENSOR_ID,
  DEFAULT_THERMOMETER_PLACEMENT,
  THERMOMETER_PLACEMENT_OPTIONS,
  buildCpuTemperatureSensorOptions,
  formatThermometerLcd,
  type CpuTemperatureReading,
  type CpuTemperatureSensor,
  type ThermometerPlacement,
} from '../lib/thermometer-settings'

type ServiceManagerProps = {
  equipmentSettings?: ReactNode
  equipmentSettingsId?: string
  services: ServiceConfig[]
  onClose: () => void
  onAdd: (draft: ServiceDraft) => Promise<void>
  onUpdate: (id: string, patch: Partial<ServiceDraft>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onImport: (json: string) => Promise<void>
  onExport: () => void
  loadError?: string
  onRetryLoad: () => Promise<void>
  onReset: () => Promise<void>
  fpsCounterEnabled: boolean
  onToggleFpsCounter: (enabled: boolean) => void
  showUnlinkedLabels?: boolean
  onToggleShowUnlinkedLabels?: (enabled: boolean) => void
  pointerReactionsEnabled?: boolean
  onTogglePointerReactions?: (enabled: boolean) => void
  territoryZoningEnabled?: boolean
  onToggleTerritoryZoning?: (enabled: boolean) => void
  predationEnabled?: boolean
  onTogglePredation?: (enabled: boolean) => void
  eatenServices?: readonly EatenServiceRecord[]
  onRestockEatenFish?: () => void
  onAddDisplayGrouper?: () => Promise<void>
  thermometerPlacement?: ThermometerPlacement
  onChangeThermometerPlacement?: (placement: ThermometerPlacement) => void
  thermometerSensorId?: string
  onChangeThermometerSensorId?: (sensorId: string) => void
  thermometerSensors?: readonly CpuTemperatureSensor[]
  thermometerReading?: CpuTemperatureReading
  authStatus?: AuthStatus
  reefStocking?: ReefStocking
  onChangeReefStocking?: (mode: ReefStocking) => void
  demoFishCount?: number
  demoMaxFish?: boolean
  onChangeDemoFishCount?: (count: number) => void
  onToggleDemoMaxFish?: (maxFish: boolean) => void
  habitatPreset?: HabitatPreset
  onChangeHabitatPreset?: (preset: HabitatPreset) => void
  qualityPreference?: ReefQualityPreference
  serverDefaultQuality?: ReefQuality
  qualityQueryOverride?: ReefQuality
  onChangeQualityPreference?: (preference: ReefQualityPreference) => void
  lightingMode?: LightingMode
  onChangeLightingMode?: (mode: LightingMode) => void
  weatherMode?: WeatherMode
  onChangeWeatherMode?: (mode: WeatherMode) => void
  weatherModeEnabled?: boolean
  onToggleWeatherMode?: (enabled: boolean) => void
  zenMode?: boolean
  onToggleZenMode?: (enabled: boolean) => void
  onCaptureSnapshot?: () => Promise<SnapshotExportResult>
  canCaptureSnapshot?: boolean
  audioEnabled?: boolean
  audioArmed?: boolean
  audioVolume?: number
  audioSupported?: boolean
  audioSuspendedReason?: 'paused' | 'reduced-motion'
  onToggleAudio?: (enabled: boolean) => void
  onChangeAudioVolume?: (volume: number) => void
}

const blankDraft: ServiceDraft = { name: '', url: 'https://', fishId: REEF_FISH[0].id }

function readableError(error: unknown) {
  if (error instanceof ZodError) {
    const issue = error.issues[0]
    const field = issue?.path.at(-1)
    const row = typeof issue?.path[0] === 'number' ? `Service ${Number(issue.path[0]) + 1}: ` : ''
    const message = issue?.message
    if (message === 'Service IDs must be unique.') return `${row}Each service needs a unique id.`
    if (message === 'A cave-resident species can be assigned to only one service.') return `${row}This species has one cave residence and can serve only one service.`
    if (field === 'name') return `${row}Add a service name of 80 characters or fewer.`
    if (field === 'url') return `${row}Enter a complete http:// or https:// address without a username or password.`
    if (field === 'fishId') return `${row}Choose a fish from the catalog.`
    if (field === 'category') return `${row}Use a category of ${MAX_SERVICE_CATEGORY_LENGTH} characters or fewer.`
    if (field === 'id') return `${row}Add an id to every imported service.`
    return 'Use a list of service objects with a name, web address, fish, and id.'
  }
  if (error instanceof SyntaxError) return 'Paste a valid JSON service list.'
  return error instanceof Error ? error.message : 'The service list could not be saved.'
}

export function ServiceManager({
  equipmentSettings,
  equipmentSettingsId,
  services,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
  onImport,
  onExport,
  loadError,
  onRetryLoad,
  onReset,
  fpsCounterEnabled,
  onToggleFpsCounter,
  showUnlinkedLabels = false,
  onToggleShowUnlinkedLabels,
  pointerReactionsEnabled = true,
  onTogglePointerReactions,
  territoryZoningEnabled = DEFAULT_TERRITORY_ZONING_ENABLED,
  onToggleTerritoryZoning,
  predationEnabled = false,
  onTogglePredation,
  eatenServices = [],
  onRestockEatenFish,
  onAddDisplayGrouper,
  thermometerPlacement = DEFAULT_THERMOMETER_PLACEMENT,
  onChangeThermometerPlacement,
  thermometerSensorId = DEFAULT_CPU_TEMPERATURE_SENSOR_ID,
  onChangeThermometerSensorId,
  thermometerSensors = [],
  thermometerReading,
  authStatus = DEFAULT_AUTH_STATUS,
  reefStocking = 'normal',
  onChangeReefStocking,
  demoFishCount = DEFAULT_DEMO_FISH_COUNT,
  demoMaxFish = false,
  onChangeDemoFishCount,
  onToggleDemoMaxFish,
  habitatPreset = DEFAULT_HABITAT_PRESET,
  onChangeHabitatPreset,
  qualityPreference = DEFAULT_REEF_QUALITY_PREFERENCE,
  serverDefaultQuality = DEFAULT_REEF_QUALITY,
  qualityQueryOverride,
  onChangeQualityPreference,
  lightingMode = DEFAULT_LIGHTING_MODE,
  onChangeLightingMode,
  weatherMode,
  onChangeWeatherMode,
  weatherModeEnabled = DEFAULT_WEATHER_MODE_ENABLED,
  onToggleWeatherMode,
  zenMode = false,
  onToggleZenMode,
  onCaptureSnapshot,
  canCaptureSnapshot = true,
  audioEnabled = false,
  audioArmed = false,
  audioVolume = DEFAULT_REEF_AUDIO_VOLUME,
  audioSupported = true,
  audioSuspendedReason,
  onToggleAudio,
  onChangeAudioVolume,
}: ServiceManagerProps) {
  const predationNoticeId = useId()
  const habitatSummaryId = useId()
  const qualitySummaryId = useId()
  const weatherToggleId = useId()
  const weatherSummaryId = useId()
  const territoryToggleId = useId()
  const territorySummaryId = useId()
  const audioToggleId = useId()
  const audioVolumeId = useId()
  const audioSummaryId = useId()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<ServiceDraft>(blankDraft)
  const [displayOnly, setDisplayOnly] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [importText, setImportText] = useState('')
  const [showImport, setShowImport] = useState(false)
  const [busy, setBusy] = useState<'save' | 'delete' | 'import' | 'reset' | 'retry' | null>(null)
  const [capturingSnapshot, setCapturingSnapshot] = useState(false)
  const [snapshotStatus, setSnapshotStatus] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const formErrorRef = useRef<HTMLParagraphElement>(null)
  const focusAfterSaveRef = useRef<(() => HTMLElement | null) | null>(null)
  const importTriggerRef = useRef<HTMLButtonElement>(null)
  const removeButtonRefs = useRef(new Map<string, HTMLButtonElement>())
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    const equipment = equipmentSettingsId ? dialog?.querySelector<HTMLSelectElement>(`#${CSS.escape(equipmentSettingsId)}`) : undefined
    if (equipment) {
      equipment.scrollIntoView({ block: 'center' })
      equipment.focus({ preventScroll: true })
    } else {
      // Focusing the form here scrolls past the service list and opens the phone keyboard.
      closeButtonRef.current?.focus({ preventScroll: true })
    }
    return () => { if (dialog?.open) dialog.close() }
  }, [])

  useLayoutEffect(() => {
    if (busy !== null || !focusAfterSaveRef.current) return
    const target = focusAfterSaveRef.current
    focusAfterSaveRef.current = null
    const element = target()
    if (!element) return
    element.scrollIntoView({ block: 'nearest' })
    element.focus({ preventScroll: true })
  }, [busy])

  function scheduleFocus(target: () => HTMLElement | null) {
    window.requestAnimationFrame(() => {
      const element = target()
      if (!element) return
      element.scrollIntoView({ block: 'nearest' })
      element.focus({ preventScroll: true })
    })
  }
  function focusNameInput() { scheduleFocus(() => nameInput.current) }
  function focusFormError() { scheduleFocus(() => formErrorRef.current) }

  function resetForm() { setEditingId(null); setDraft(blankDraft); setDisplayOnly(false); setFormError('') }
  function beginEdit(service: ServiceConfig) {
    const unlinked = !hasServiceUrl(service)
    setEditingId(service.id)
    setDisplayOnly(unlinked)
    setDraft({
      name: service.name,
      url: unlinked ? '' : service.url,
      fishId: service.fishId,
      ...(service.category ? { category: service.category } : {}),
      ...(service.requiresAuth ? { requiresAuth: true } : {}),
    })
    setFormError('')
    focusNameInput()
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    const wasEditing = Boolean(editingId)
    let succeeded = false
    setBusy('save')
    try {
      const chosenFish = getFishById(draft.fishId) ?? REEF_FISH[0]
      const normalizedUrl = draft.url.trim()
      const editingService = editingId ? services.find((service) => service.id === editingId) : undefined
      const normalizedCategory = normalizeServiceCategory(draft.category)
      const categoryPatch = normalizedCategory !== undefined
        ? { category: normalizedCategory }
        : editingService?.category
          ? { category: undefined }
          : {}
      const { category: _draftCategory, ...draftWithoutCategory } = draft
      const normalizedDraft: ServiceDraft = displayOnly
        ? {
            ...draftWithoutCategory,
            ...categoryPatch,
            name: draft.name.trim() || chosenFish.commonName,
            url: '',
          }
        : {
            ...draftWithoutCategory,
            ...categoryPatch,
            name: draft.name.trim(),
            url: normalizedUrl === 'https://' || normalizedUrl === 'http://' ? '' : normalizedUrl,
          }
      if (editingId) await onUpdate(editingId, normalizedDraft)
      else await onAdd(normalizedDraft)
      resetForm()
      succeeded = true
      setNotice(wasEditing ? 'Service updated.' : 'Service added.')
    } catch (error) {
      setFormError(readableError(error))
    } finally {
      focusAfterSaveRef.current = () => succeeded ? nameInput.current : formErrorRef.current
      setBusy(null)
    }
  }
  async function removeService(id: string) {
    setFormError('')
    let succeeded = false
    setBusy('delete')
    try {
      await onDelete(id)
      setConfirmDelete(null)
      succeeded = true
      setNotice('Service removed.')
    } catch (error) {
      setFormError(readableError(error))
    } finally {
      setBusy(null)
      scheduleFocus(() => succeeded ? nameInput.current : formErrorRef.current)
    }
  }
  async function importList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    let succeeded = false
    setBusy('import')
    try {
      await onImport(importText)
      setImportText('')
      setShowImport(false)
      succeeded = true
      setNotice('Service list imported.')
    } catch (error) {
      setFormError(readableError(error))
    } finally {
      setBusy(null)
      scheduleFocus(() => succeeded ? importTriggerRef.current : formErrorRef.current)
    }
  }
  async function retryLoad() {
    setFormError('')
    let succeeded = false
    setBusy('retry')
    try {
      await onRetryLoad()
      succeeded = true
    } catch (error) {
      setFormError(readableError(error))
    } finally {
      setBusy(null)
      scheduleFocus(() => succeeded ? nameInput.current : formErrorRef.current)
    }
  }
  async function restoreExamples() {
    setFormError('')
    let succeeded = false
    setBusy('reset')
    try {
      await onReset()
      succeeded = true
      setNotice('Example services restored.')
    } catch (error) {
      setFormError(readableError(error))
    } finally {
      setBusy(null)
      scheduleFocus(() => succeeded ? nameInput.current : formErrorRef.current)
    }
  }

  async function handleCapturePhoto() {
    if (!onCaptureSnapshot || capturingSnapshot) return
    setCapturingSnapshot(true)
    setSnapshotStatus('')
    try {
      const result = await onCaptureSnapshot()
      setSnapshotStatus(formatSnapshotResultMessage(result))
    } catch {
      setSnapshotStatus('Could not capture an aquarium photo right now.')
    } finally {
      setCapturingSnapshot(false)
    }
  }

  const canEdit = authStatus.canEdit
  const isDemoMode = !canEdit
  const formDisabled = Boolean(loadError) || busy !== null || !canEdit
  const selectedFish = getFishById(draft.fishId) ?? REEF_FISH[0]
  const speciesCounts = new Map<string, number>()
  for (const service of services) {
    speciesCounts.set(service.fishId, (speciesCounts.get(service.fishId) ?? 0) + 1)
  }
  const eatenById = new Map(eatenServices.map((record) => [record.serviceId, record]))
  const hasGrouper = services.some((service) => isPredatorSpecies(service.fishId))
  const showPredationNotice = predationEnabled && hasGrouper && isPredationPreySpecies(selectedFish.id)
  const selectedCount = speciesCounts.get(selectedFish.id) ?? 0
  const categorySuggestions = getServiceCategories([
    ...SUGGESTED_SERVICE_CATEGORIES.map((category) => ({ category })),
    ...services,
  ])
  const qualityOptions = buildReefQualityOptions(serverDefaultQuality)
  const resolvedQuality = resolveEffectiveReefQuality({
    search: qualityQueryOverride ? `?reefQuality=${qualityQueryOverride}` : '',
    preference: qualityPreference,
    serverDefaultQuality,
    buildDefaultQuality: undefined,
  })
  const normalizedAudioVolume = normalizeReefAudioVolume(audioVolume, DEFAULT_REEF_AUDIO_VOLUME)
  const audioVolumePercent = Math.round(normalizedAudioVolume * 100)
  const audioSliderStyle = {
    '--attr-min': '0',
    '--attr-max': '100',
    '--control-value': String(audioVolumePercent),
  } as CSSProperties

  return (
    <dialog ref={dialogRef} className="service-manager-dialog" aria-labelledby="manager-title" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="service-manager" aria-labelledby="manager-title">
        <header className="manager-header">
          <div><p className="manager-kicker">{isDemoMode ? 'Demo reef' : 'Reef keeper'}</p><h2 id="manager-title">{isDemoMode ? 'Demo aquarium' : 'Your services'}</h2></div>
          <button ref={closeButtonRef} className="icon-button close-button" onClick={onClose} type="button" aria-label="Close service settings"><CloseIcon /></button>
        </header>
        <p className="manager-intro">
          {isDemoMode
            ? 'Explore the reef with public links and choose which fish to display.'
            : 'Choose a fish for every shortcut. Your list is shared across your devices.'}
        </p>
        {authStatus.readOnly && (
          <div className="auth-panel auth-panel-readonly" role="status">
            <strong>Public demo view</strong>
            <span>Internal links and equipment readings are hidden. Demo fish and display preferences apply only to this browser.</span>
          </div>
        )}
        {authStatus.authEnabled && !authStatus.authenticated && (
          <div className="auth-panel auth-panel-signed-in" role="status">
            <div className="auth-panel-copy">
              <strong>Demo mode · Sign in for private reef</strong>
              <span>Sign in through Authelia to manage services and see CPU temperature, disk capacity and network traffic.</span>
            </div>
            <a className="save-button auth-link-button" href={authStatus.loginUrl || '/login'}>Sign in</a>
          </div>
        )}
        {authStatus.authEnabled && authStatus.authenticated && (
          <div className="auth-panel auth-panel-signed-in">
            <span><strong>{authStatus.user ? `Signed in as ${authStatus.user}` : 'Signed in'}</strong> · Internal links, tank telemetry, and settings editing are unlocked.</span>
            {authStatus.logoutUrl && <a className="quiet-button auth-link-button" href={authStatus.logoutUrl}>Sign out</a>}
          </div>
        )}
        {onChangeReefStocking && habitatPreset === 'reef' && (
          <ReefStockingControl mode={reefStocking} onChange={onChangeReefStocking} />
        )}
        {isDemoMode && reefStocking !== 'nemo' && (
          <section className="demo-stocking-section" aria-labelledby="demo-stocking-title">
            <h3 id="demo-stocking-title">Demo fish</h3>
            <DemoStockingControls
              mode={reefStocking}
              fishCount={demoFishCount}
              maxFish={demoMaxFish}
              onChangeFishCount={onChangeDemoFishCount ?? (() => undefined)}
              onToggleMaxFish={onToggleDemoMaxFish ?? (() => undefined)}
            />
          </section>
        )}
        {canEdit && loadError && <div className="load-warning" role="alert"><div><strong>Shared settings need attention.</strong><span>{loadError}</span></div><div className="load-actions"><button type="button" onClick={() => { void retryLoad() }} disabled={busy !== null}>{busy === 'retry' ? 'Retrying…' : 'Retry loading'}</button><button type="button" onClick={() => { void restoreExamples() }} disabled={busy !== null || !canEdit}>{busy === 'reset' ? 'Restoring…' : 'Restore examples'}</button></div></div>}
        {reefStocking !== 'normal' && services.length > 0 && <h3>Normal mode assignments</h3>}
        <div className="manager-list">
          {services.map((service) => {
            const fish = getFishById(service.fishId)
            const linked = hasServiceUrl(service)
            const eaten = eatenById.get(service.id)
            return <article className={`managed-service${linked ? '' : ' is-unlinked'}${eaten ? ' is-eaten' : ''}`} key={service.id}>
              <span className={`managed-fish managed-${service.fishId}`}><img src={fish?.thumbnail} alt="" /></span>
              <div className="managed-details"><strong>{service.name}{service.category && <small className="category-badge">{service.category}</small>}{eaten && <small className="eaten-badge">eaten</small>}{service.requiresAuth && <small className="private-badge">private</small>}{!linked && <small className="no-link-badge">no link</small>}{service.isExample && <small>example</small>}</strong><span>{eaten ? `Swallowed by ${eaten.predatorName} · 410 Gone` : linked ? service.url : 'No link · Display fish'}</span><em>{fish?.commonName}</em></div>
              <div className="row-actions">{eaten ? <span className="managed-open is-eaten" aria-label={`${service.name} was eaten by ${eaten.predatorName}`}>410 · Eaten</span> : linked ? <a className="managed-open" href={service.url} target="_blank" rel="noreferrer" aria-label={`Open ${service.name} in a new tab`}>Open</a> : <span className="managed-open is-unlinked" aria-label={`${service.name} has no link`}>No link</span>}{canEdit && <><button type="button" onClick={() => beginEdit(service)} disabled={formDisabled} aria-label={`Edit ${service.name}`}>Edit</button><button ref={(element) => { if (element) removeButtonRefs.current.set(service.id, element); else removeButtonRefs.current.delete(service.id) }} type="button" className="remove-action" onClick={() => setConfirmDelete(service.id)} disabled={formDisabled} aria-label={`Remove ${service.name}`}>Remove</button></>}</div>
              {canEdit && confirmDelete === service.id && <div className="delete-confirm"><span>Remove {service.name}?</span><button type="button" onClick={() => { void removeService(service.id) }} disabled={busy !== null}>{busy === 'delete' ? 'Removing…' : 'Remove'}</button><button type="button" onClick={() => { setConfirmDelete(null); scheduleFocus(() => removeButtonRefs.current.get(service.id) ?? null) }} disabled={busy !== null}>Keep</button></div>}
            </article>
          })}
          {!services.length && <p className="manager-empty">{reefStocking === 'nemo'
            ? 'All six fish are display only. Add a service to give one a shortcut.'
            : 'The reef is quiet. Add a service to give a fish somewhere to swim.'}</p>}
        </div>
        {canEdit && (
          <form className="service-form" onSubmit={(event) => { void submit(event) }}>
            <h3>{editingId ? 'Edit service' : 'Add a service'}</h3>
            {notice && <p className="manager-notice" role="status" aria-live="polite">{notice}</p>}
            {formError && <p ref={formErrorRef} className="form-error" role="alert" aria-live="assertive" tabIndex={-1}>{formError}</p>}
            <label className="display-only-toggle">
              <input
                type="checkbox"
                checked={displayOnly}
                disabled={formDisabled}
                onChange={(event) => {
                  const next = event.target.checked
                  setDisplayOnly(next)
                  setDraft((prev) => ({
                    ...prev,
                    url: next ? '' : prev.url.trim() ? prev.url : 'https://',
                  }))
                  setFormError('')
                }}
              />
              <span>Display-only fish (no link)</span>
            </label>
            <label className="display-only-toggle">
              <input
                type="checkbox"
                checked={Boolean(draft.requiresAuth)}
                disabled={formDisabled}
                onChange={(event) => {
                  const next = event.target.checked
                  setDraft((prev) => ({
                    ...prev,
                    requiresAuth: next ? true : undefined,
                  }))
                  setFormError('')
                }}
              />
              <span>Only show when signed in (hide URL from visitors)</span>
            </label>
            <label>{displayOnly ? 'Display name (optional)' : 'Service name'}<input ref={nameInput} value={draft.name} onChange={(e) => { setDraft({ ...draft, name: e.target.value }); setFormError('') }} maxLength={80} placeholder={displayOnly ? selectedFish.commonName : 'e.g. Home Assistant'} required={!displayOnly} disabled={formDisabled} /></label>
            {!displayOnly && <label>Web address (optional — leave blank for display fish)<input type="url" value={draft.url} onChange={(e) => { setDraft({ ...draft, url: e.target.value }); setFormError('') }} placeholder="https://example.com or leave blank" disabled={formDisabled} /></label>}
            <div className="service-form-field">
              <label htmlFor="service-category-input">Category (optional)</label>
              <input
                id="service-category-input"
                type="text"
                list="service-category-suggestions"
                value={draft.category ?? ''}
                onChange={(e) => { setDraft({ ...draft, category: e.target.value }); setFormError('') }}
                maxLength={MAX_SERVICE_CATEGORY_LENGTH}
                placeholder="e.g. Media, Home, Infra"
                autoComplete="off"
                disabled={formDisabled}
              />
              <datalist id="service-category-suggestions">
                {categorySuggestions.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </div>
            <fieldset className="fish-picker" disabled={formDisabled}>
              <legend>Choose a fish</legend>
              <FishPickerPreview fish={selectedFish} count={selectedCount} />
              <div aria-live="polite">
                {showPredationNotice && (
                  <p className="fish-picker-predation" id={predationNoticeId}>
                    Flagtail grouper may eat {selectedFish.commonName.toLowerCase()} while predation is enabled.
                  </p>
                )}
              </div>
              <div className="fish-picker-options">
                {REEF_FISH.map((fish) => {
                  const count = speciesCounts.get(fish.id) ?? 0
                  const assignedElsewhere = Boolean(fish.uniqueService && services.some(service => service.id !== editingId && service.fishId === fish.id))
                  return <label className={`fish-picker-option${draft.fishId === fish.id ? ' is-selected' : ''}${assignedElsewhere ? ' is-unavailable' : ''}`} key={fish.id}>
                  <input type="radio" name="service-fish" value={fish.id} checked={draft.fishId === fish.id} aria-describedby={showPredationNotice && draft.fishId === fish.id ? predationNoticeId : undefined} required disabled={assignedElsewhere} onChange={() => { setDraft({ ...draft, fishId: fish.id }); setFormError('') }} />
                  <img
                    src={fish.thumbnail}
                    loading="lazy"
                    alt=""
                    aria-hidden="true"
                    onError={(event) => {
                      event.currentTarget.hidden = true
                    }}
                    onLoad={(event) => { event.currentTarget.hidden = false }}
                  />
                  <span><strong>{fish.commonName}</strong><em>{fish.scientificName}</em>{count > 0 && <small className="fish-picker-count">{count} in tank</small>}{assignedElsewhere && <small>Already assigned to another service</small>}</span>
                </label>})}
              </div>
            </fieldset>
            <div className="form-actions"><button type="button" className="quiet-button" onClick={() => { resetForm(); focusNameInput() }} disabled={busy !== null}>{editingId ? 'Cancel edit' : 'Clear'}</button><button className="save-button" type="submit" disabled={formDisabled}>{busy === 'save' ? 'Saving…' : editingId ? 'Save changes' : 'Add to the reef'}</button></div>
          </form>
        )}
        {canEdit && equipmentSettings}
        {canEdit && (
          <section className="thermometer-settings" aria-labelledby="thermometer-settings-title">
            <h3 id="thermometer-settings-title">Aquarium thermometer</h3>
            <fieldset className="thermometer-settings-fieldset">
              <legend>Glass placement</legend>
              <div className="thermometer-placement-grid">
                {THERMOMETER_PLACEMENT_OPTIONS.map((option) => {
                  const radioId = `thermometer-placement-${option.value}`
                  const selected = thermometerPlacement === option.value
                  return (
                    <div
                      key={option.value}
                      className={`thermometer-placement-option${selected ? ' is-selected' : ''}`}
                    >
                      <input
                        id={radioId}
                        type="radio"
                        name="thermometer-placement"
                        value={option.value}
                        checked={selected}
                        onChange={() => onChangeThermometerPlacement?.(option.value)}
                      />
                      <label htmlFor={radioId}>
                        <span>{option.label}</span>
                        <small>{option.description}</small>
                      </label>
                    </div>
                  )
                })}
              </div>
            </fieldset>
            <div className="thermometer-sensor-field">
              <label htmlFor="thermometer-sensor-select">CPU temperature sensor</label>
              <select
                id="thermometer-sensor-select"
                value={thermometerSensorId}
                onChange={(event) => onChangeThermometerSensorId?.(event.target.value)}
              >
                {buildCpuTemperatureSensorOptions(thermometerSensors, thermometerSensorId).map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="thermometer-status-summary">
              {`${thermometerPlacement === 'hidden' ? 'Hidden on tank glass · ' : ''}${formatThermometerLcd(thermometerReading, thermometerSensorId).ariaText} Read-only; saved on this device.`}
            </p>
          </section>
        )}
        <section className="habitat-settings" aria-labelledby="habitat-settings-title">
          <h3 id="habitat-settings-title">Habitat</h3>
          <fieldset className="habitat-settings-fieldset" aria-describedby={habitatSummaryId}>
            <legend>Aquarium biotope</legend>
            <div className="habitat-preset-grid">
              {HABITAT_PRESET_OPTIONS.map((option) => {
                const radioId = `habitat-preset-${option.value}`
                const selected = habitatPreset === option.value
                return (
                  <div
                    key={option.value}
                    className={`habitat-preset-option habitat-preset-option--${option.value}${selected ? ' is-selected' : ''}`}
                  >
                    <input
                      id={radioId}
                      type="radio"
                      name="habitat-preset"
                      value={option.value}
                      checked={selected}
                      aria-describedby={habitatSummaryId}
                      onChange={() => onChangeHabitatPreset?.(option.value)}
                    />
                    <label htmlFor={radioId}>
                      <span className="habitat-preset-title">{option.label}</span>
                      <span className="habitat-preset-subtitle">{option.subtitle}</span>
                      <small>{option.description}</small>
                    </label>
                  </div>
                )
              })}
            </div>
          </fieldset>
          <p id={habitatSummaryId} className="habitat-settings-summary">
            {describeHabitatPreset(habitatPreset)} Applies on WebGPU; saved on this device.
          </p>
        </section>
        <section className="lighting-settings" aria-labelledby="lighting-settings-title">
          <h3 id="lighting-settings-title">Reef lighting</h3>
          <div className="lighting-mode-field">
            <label htmlFor="reef-lighting-select">Photoperiod mode</label>
            <select
              id="reef-lighting-select"
              name="reef-lighting"
              aria-describedby="reef-lighting-description"
              value={lightingMode}
              onChange={(event) => onChangeLightingMode?.(normalizeLightingMode(event.target.value))}
            >
              {LIGHTING_MODE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <p id="reef-lighting-description">
            {describeLightingMode(lightingMode)}
            {lightingMode === 'auto'
              ? ` Current phase: ${describePhotoperiodPhase(resolvePhotoperiodWeights('auto'))}.`
              : ''}
            {' '}Applies on WebGPU; saved on this device.
          </p>
          <div className="lighting-mode-field">
            <label htmlFor={weatherToggleId}>Weather mode</label>
            <select
              id={weatherToggleId}
              name="reef-weather"
              aria-describedby={weatherSummaryId}
              value={weatherMode ?? (weatherModeEnabled ? 'clouds' : DEFAULT_WEATHER_MODE)}
              onChange={(event) => {
                const next = normalizeWeatherMode(event.target.value)
                onChangeWeatherMode?.(next)
                onToggleWeatherMode?.(next !== 'off')
              }}
            >
              {WEATHER_MODE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <p id={weatherSummaryId}>
            {describeWeatherMode(weatherMode ?? (weatherModeEnabled ? 'clouds' : DEFAULT_WEATHER_MODE))}
            {(weatherMode ?? (weatherModeEnabled ? 'clouds' : DEFAULT_WEATHER_MODE)) === 'clouds' && lightingMode !== 'auto'
              ? ' Switch Photoperiod mode to Auto (local time) for passing clouds to run.'
              : ''}
            {' '}Pauses cleanly when motion is paused.
          </p>
        </section>
        <section className="quality-settings" aria-labelledby="quality-settings-title">
          <h3 id="quality-settings-title">Graphics quality</h3>
          <fieldset className="quality-settings-fieldset" aria-describedby={qualitySummaryId}>
            <legend>Asset &amp; resolution tier</legend>
            <div className="quality-option-grid">
              {qualityOptions.map((option) => {
                const radioId = `reef-quality-${option.value}`
                const selected = qualityPreference === option.value
                return (
                  <div
                    key={option.value}
                    className={`quality-option quality-option--${option.value}${selected ? ' is-selected' : ''}`}
                  >
                    <input
                      id={radioId}
                      type="radio"
                      name="reef-quality"
                      value={option.value}
                      checked={selected}
                      aria-describedby={qualitySummaryId}
                      onChange={() => onChangeQualityPreference?.(option.value)}
                    />
                    <label htmlFor={radioId}>
                      <span className="quality-option-title">{option.label}</span>
                      <span className="quality-option-subtitle">{option.subtitle}</span>
                      <small>{option.description}</small>
                    </label>
                  </div>
                )
              })}
            </div>
          </fieldset>
          <p id={qualitySummaryId} className="quality-settings-summary">
            {describeReefQualitySummary(resolvedQuality)}
          </p>
        </section>
        <section className="display-settings" aria-labelledby="display-settings-title">
          <h3 id="display-settings-title">Display &amp; photo</h3>
          <label className="display-setting" htmlFor="zen-display-mode-checkbox">
            <input
              id="zen-display-mode-checkbox"
              type="checkbox"
              checked={zenMode}
              onChange={(event) => onToggleZenMode?.(event.target.checked)}
            />
            <span>Zen display mode</span>
          </label>
          <p>Hides HUD controls, fish labels, FPS badge, and 2D telemetry overlays for an unobstructed tank view. Press <kbd>H</kbd>, <kbd>Esc</kbd>, or use the corner reveal pill to restore controls.</p>
          <div className="display-actions">
            <button
              type="button"
              className="quiet-button snapshot-action-button"
              disabled={!onCaptureSnapshot || !canCaptureSnapshot || capturingSnapshot}
              onClick={() => { void handleCapturePhoto() }}
            >
              <CameraIcon />
              <span>{capturingSnapshot ? 'Capturing…' : 'Capture photo'}</span>
            </button>
            <span className="display-shortcut-hint">Clean PNG directly from the live canvas · Shortcut: <kbd>P</kbd></span>
          </div>
          {snapshotStatus && <p className="display-action-status" role="status" aria-live="polite">{snapshotStatus}</p>}
        </section>
        <section className="audio-settings" aria-labelledby="audio-settings-title">
          <h3 id="audio-settings-title">Ambient sound</h3>
          <label className="audio-setting-toggle" htmlFor={audioToggleId} data-audio-control="settings-toggle">
            <input
              id={audioToggleId}
              type="checkbox"
              checked={audioEnabled}
              disabled={!audioSupported}
              onChange={(event) => onToggleAudio?.(event.target.checked)}
            />
            <span>Enable ambient reef soundscape</span>
          </label>
          <div className="audio-volume-control" data-audio-control="settings-volume">
            <div className="audio-volume-header">
              <label htmlFor={audioVolumeId}>Volume</label>
              <output htmlFor={audioVolumeId} className="audio-volume-readout">
                {audioVolumePercent}%
              </output>
            </div>
            <input
              id={audioVolumeId}
              type="range"
              className="audio-volume-slider"
              min={0}
              max={100}
              step={1}
              value={audioVolumePercent}
              disabled={!audioSupported}
              aria-describedby={audioSummaryId}
              aria-valuetext={`${audioVolumePercent}%${audioEnabled ? '' : ', muted'}`}
              style={audioSliderStyle}
              onChange={(event) => onChangeAudioVolume?.(Number(event.target.value) / 100)}
            />
          </div>
          <p id={audioSummaryId}>
            {!audioSupported
              ? 'Web Audio is unavailable in this browser.'
              : audioEnabled && audioVolumePercent === 0
                ? 'Volume is at 0% — raise the slider to hear the procedural reef soundscape.'
                : audioEnabled && audioSuspendedReason === 'reduced-motion'
                  ? 'Faded to silence while system reduced motion is enabled. Synthesized locally with zero audio files; saved on this device.'
                  : audioEnabled && audioSuspendedReason === 'paused'
                    ? 'Faded to silence while tank motion is paused. Synthesized locally with zero audio files; saved on this device.'
                    : audioArmed && !audioEnabled
                      ? 'Saved on — click anywhere or toggle above to resume the procedural reef soundscape.'
                      : 'Procedural filtration hum, gentle surface shimmer, micro-bubbles, and soft feed or fish-startle cues. Synthesized locally with zero audio files; off by default and saved on this device.'}
          </p>
        </section>
        <section className="label-settings" aria-labelledby="label-settings-title">
          <h3 id="label-settings-title">Fish labels</h3>
          <label className="label-setting" htmlFor="show-unlinked-labels-checkbox">
            <input
              id="show-unlinked-labels-checkbox"
              type="checkbox"
              checked={showUnlinkedLabels}
              onChange={(event) => onToggleShowUnlinkedLabels?.(event.target.checked)}
            />
            <span>Always show labels for unlinked fish</span>
          </label>
          <p>Display-only fish without a service URL reveal their label on hover, keyboard focus, or click. Turn this on to keep them visible at rest; saved on this device.</p>
        </section>
        <section className="interaction-settings" aria-labelledby="interaction-settings-title">
          <h3 id="interaction-settings-title">Tank interaction</h3>
          <label className="interaction-setting" htmlFor="pointer-reactions-enabled-checkbox">
            <input
              id="pointer-reactions-enabled-checkbox"
              type="checkbox"
              checked={pointerReactionsEnabled}
              aria-describedby="pointer-reactions-hint"
              onChange={(event) => onTogglePointerReactions?.(event.target.checked)}
            />
            <span>Pointer &amp; glass reactions</span>
          </label>
          <p id="pointer-reactions-hint">Inquisitive mid-water fish gently notice a calm resting pointer, and double-tapping open mid or lower glass sends nearby shy reef fish darting toward cover. Suspended during Pause, reduced motion, and open dialogs; saved on this device.</p>
          <label className="interaction-setting territory-zoning-toggle" htmlFor={territoryToggleId}>
            <input
              id={territoryToggleId}
              type="checkbox"
              {...({ switch: '' } as Record<string, string>)}
              checked={territoryZoningEnabled}
              aria-describedby={territorySummaryId}
              onChange={(event) => onToggleTerritoryZoning?.(event.target.checked)}
            />
            <span>Category reef territories</span>
          </label>
          <p id={territorySummaryId}>
            Services sharing a category gently prefer cruising near the same reef region (left island, central arch, or right island). Habitat-bound residents stay in their homes; off by default and saved on this device.
          </p>
          {territoryZoningEnabled && (() => {
            const assignments = resolveCategoryTerritoryAssignments(services)
            return assignments.length > 0 ? (
              <p className="territory-zoning-legend" role="status">
                {assignments.map(entry => `${entry.category} → ${entry.regionLabel}`).join(' · ')}
              </p>
            ) : (
              <p className="territory-zoning-legend">
                Add categories to your services above to group them by reef region.
              </p>
            )
          })()}
        </section>
        <section className="predation-settings" aria-labelledby="predation-settings-title">
          <h3 id="predation-settings-title">Predation</h3>
          <label className="predation-setting" htmlFor="predation-enabled-checkbox">
            <input
              id="predation-enabled-checkbox"
              type="checkbox"
              checked={predationEnabled}
              onChange={(event) => onTogglePredation?.(event.target.checked)}
            />
            <span>Enable grouper predation</span>
          </label>
          <p>Flagtail groupers occasionally ambush the smallest fish (2.75 in or smaller). Eaten links return <code>410 · Eaten</code> until restocked; your saved config is never modified. Saved on this device.</p>
          <div className="predation-actions">
            {canEdit && predationEnabled && !hasGrouper && onAddDisplayGrouper && (
              <button
                type="button"
                className="quiet-button"
                disabled={formDisabled}
                onClick={() => {
                  setFormError('')
                  setBusy('save')
                  void onAddDisplayGrouper()
                    .then(() => setNotice('Display Flagtail grouper added.'))
                    .catch((error) => setFormError(readableError(error)))
                    .finally(() => setBusy(null))
                }}
              >
                Add display grouper
              </button>
            )}
            {isDemoMode && predationEnabled && !hasGrouper && (
              <span className="predation-hint">Check Max fish or raise the fish count to 18 to include the Flagtail grouper.</span>
            )}
            {eatenServices.length > 0 && onRestockEatenFish && (
              <>
                <span className="predation-count">{eatenServices.length} {eatenServices.length === 1 ? 'fish' : 'fish'} eaten</span>
                <button type="button" className="quiet-button" onClick={onRestockEatenFish}>Restock eaten fish</button>
              </>
            )}
          </div>
        </section>
        <section className="debug-settings" aria-labelledby="debug-settings-title">
          <h3 id="debug-settings-title">Debug</h3>
          <label className="debug-setting">
            <input type="checkbox" checked={fpsCounterEnabled} onChange={(event) => onToggleFpsCounter(event.target.checked)} />
            <span>Show FPS and frame-time counter</span>
          </label>
          <p>Shows a small FPS and frame-time badge on the aquarium. Off by default; your choice is saved on this device.</p>
        </section>
        <footer className="manager-footer">
          <a className="text-action" href={assetCreditsUrl} target="_blank" rel="noreferrer">Asset credits</a>
          <button type="button" className="text-action" onClick={() => { try { onExport(); setNotice('Service list downloaded.') } catch (error) { setFormError(readableError(error)); focusFormError() } }} disabled={busy !== null}>Export list</button>
          {canEdit && <button ref={importTriggerRef} type="button" className="text-action" onClick={() => { setShowImport(!showImport); setFormError('') }} disabled={busy !== null || !canEdit}>{showImport ? 'Close import' : 'Import list'}</button>}
        </footer>
        {canEdit && showImport && <form className="import-form" onSubmit={(event) => { void importList(event) }}><label htmlFor="import-services">Paste a service list (JSON)</label><textarea id="import-services" value={importText} onChange={(e) => setImportText(e.target.value)} rows={5} placeholder='[{"id":"my-service","name":"My service","url":"https://example.com","fishId":"yellow-tang","isExample":false}]' required disabled={busy !== null} /><button type="submit" className="save-button" disabled={busy !== null}>{busy === 'import' ? 'Importing…' : 'Import services'}</button></form>}
      </section>
    </dialog>
  )
}
