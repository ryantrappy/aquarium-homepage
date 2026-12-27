import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { compactServiceConfig, EXAMPLE_SERVICES, loadSharedConfig, parseImportedServices, saveSharedConfig, type ServiceConfig, type ServiceDraft } from './services'
import { createServicesState, resetSharedConfigForSnapshot, type ServicesSnapshot, updateServiceById } from './services-state'
import { serviceConfigSchema, sharedConfigSchema } from './validation'

type ServicesState = ReturnType<typeof createServicesState>
const serverSnapshot: ServicesSnapshot = { services: EXAMPLE_SERVICES, isLoaded: false }

function getServerSnapshot() {
  return serverSnapshot
}

async function reloadSharedConfig(state: ServicesState) {
  try {
    const shared = await loadSharedConfig()
    state.setServices(shared.config.services, shared.revision)
  } catch (error) {
    state.setError(error)
    throw error
  }
}

export function useServices(enabled: boolean) {
  // Isolate each access period. A late fetch or save can update its old store,
  // but it cannot repopulate the demo or a later signed-in session.
  const state = useMemo(() => createServicesState(), [enabled])
  const current = useSyncExternalStore(state.subscribe, state.getSnapshot, getServerSnapshot)

  useEffect(() => {
    if (enabled) void reloadSharedConfig(state).catch(() => undefined)
  }, [enabled, state])

  function ensureLoaded() {
    const snapshot = state.getSnapshot()
    if (snapshot.loadError) throw new Error(snapshot.loadError)
    if (!snapshot.isLoaded || !snapshot.revision) throw new Error('Shared settings are still loading. Your draft stays on this screen; wait for the connection or retry.')
    return snapshot.revision
  }

  async function persist(services: unknown): Promise<void> {
    const revision = ensureLoaded()
    const config = sharedConfigSchema.parse({ version: 1, mode: 'reef', services })
    try {
      const saved = await saveSharedConfig(config, revision)
      state.setServices(saved.config.services, saved.revision)
    } catch (error) {
      if (error instanceof Error && error.name === 'ConfigConflictError') {
        await reloadSharedConfig(state).catch(() => undefined)
      }
      throw error
    }
  }

  return {
    services: current.services,
    loadError: current.loadError,
    isLoaded: current.isLoaded,
    retryLoad(): Promise<void> {
      return enabled ? reloadSharedConfig(state) : Promise.resolve()
    },
    addService(draft: ServiceDraft): Promise<void> {
      ensureLoaded()
      const service = compactServiceConfig(serviceConfigSchema.parse({ ...draft, id: makeId(), isExample: false }))
      return persist([...state.getSnapshot().services, service])
    },
    updateService(id: string, patch: Partial<ServiceDraft>): Promise<void> {
      ensureLoaded()
      const services = state.getSnapshot().services
      return persist(updateServiceById(services, id, patch))
    },
    deleteService(id: string): Promise<void> {
      ensureLoaded()
      return persist(state.getSnapshot().services.filter((service) => service.id !== id))
    },
    importServices(json: string): Promise<void> {
      const imported = parseImportedServices(json)
      return persist(imported)
    },
    resetServices(): Promise<void> {
      const snapshot = state.getSnapshot()
      return resetSharedConfigForSnapshot(snapshot, snapshot.revision).then((saved) => {
        state.setServices(saved.config.services, saved.revision)
      }).catch(async (error: unknown) => {
        if (error instanceof Error && error.name === 'ConfigConflictError') {
          await reloadSharedConfig(state).catch(() => undefined)
        }
        throw error
      })
    },
  }
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `service-${Date.now()}-${Math.random().toString(36).slice(2)}`
}
