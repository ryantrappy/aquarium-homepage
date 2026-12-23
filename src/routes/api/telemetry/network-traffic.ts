import { createFileRoute } from '@tanstack/react-router'
import { authorizePrivateAccess } from '../../../server/auth'
import {
  createNetworkTrafficStore,
  type NetworkTrafficReading,
  type NetworkTrafficSourceConfig,
} from '../../../server/network-traffic'

export function resolveNetworkTrafficSourcesFromEnv(
  env: Record<string, string | undefined> = process.env,
): NetworkTrafficSourceConfig[] {
  if (env.REEF_NETWORK_SOURCES) {
    try {
      const parsed = JSON.parse(env.REEF_NETWORK_SOURCES)
      if (!Array.isArray(parsed)) throw new Error('Expected an array of network traffic sources')
      return parsed.filter(
        (item): item is NetworkTrafficSourceConfig =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.label === 'string' &&
          typeof item.statsRootPath === 'string',
      )
    } catch {
      console.warn('Invalid REEF_NETWORK_SOURCES. Network traffic telemetry is unavailable.')
      return []
    }
  }

  const sourceId = env.REEF_NETWORK_SOURCE_ID
  const sourceLabel = env.REEF_NETWORK_SOURCE_LABEL
  const statsRootPath = env.REEF_NETWORK_STATS_ROOT
  return sourceId && sourceLabel && statsRootPath
    ? [{ id: sourceId, label: sourceLabel, statsRootPath }]
    : []
}

function configuredStore() {
  try {
    return createNetworkTrafficStore({ sources: resolveNetworkTrafficSourcesFromEnv() })
  } catch {
    console.warn('Invalid network traffic source configuration. Network traffic telemetry is unavailable.')
    return createNetworkTrafficStore({ sources: [] })
  }
}

const store = configuredStore()

const unconfiguredReading: NetworkTrafficReading = {
  status: 'unavailable',
  sourceId: 'unconfigured',
  unit: 'B/s',
  message: 'No network traffic source is configured.',
}

export function createNetworkTrafficGetHandler(
  source: ReturnType<typeof createNetworkTrafficStore> = store,
) {
  return async ({ request }: { request: Request }) => {
    const authError = authorizePrivateAccess(request, 'Network traffic telemetry')
    if (authError) return authError
    const url = new URL(request.url)
    const sources = source.getSources()
    const requestedSourceId = url.searchParams.has('sourceId')
      ? url.searchParams.get('sourceId')!
      : sources[0]?.id
    const reading = requestedSourceId === undefined
      ? { ...unconfiguredReading }
      : await source.read(requestedSourceId)
    return Response.json({ sources, reading }, { headers: { 'Cache-Control': 'no-store' } })
  }
}

export function createNetworkTrafficAnyHandler() {
  return async (_context: { request: Request }) => Response.json(
    { message: 'Method not allowed.' },
    { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } },
  )
}

export function createNetworkTrafficHandlers(
  source: ReturnType<typeof createNetworkTrafficStore> = store,
) {
  return {
    GET: createNetworkTrafficGetHandler(source),
    ANY: createNetworkTrafficAnyHandler(),
  }
}

export const Route = createFileRoute('/api/telemetry/network-traffic')({
  server: {
    handlers: createNetworkTrafficHandlers(),
  },
})
