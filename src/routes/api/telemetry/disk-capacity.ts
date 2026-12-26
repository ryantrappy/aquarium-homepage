import { createFileRoute } from '@tanstack/react-router'
import { authorizePrivateAccess } from '../../../server/auth'
import { createDiskCapacityStore } from '../../../server/disk-capacity'

function configuredStore() {
  try {
    const sources = JSON.parse(process.env.REEF_DISK_SOURCES || '[]')
    if (!Array.isArray(sources)) throw new Error('Expected a list of sources')
    return createDiskCapacityStore({ sources })
  } catch {
    console.warn('Invalid REEF_DISK_SOURCES. Disk capacity telemetry is unavailable.')
    return createDiskCapacityStore({ sources: [] })
  }
}

const store = configuredStore()

export function diskCapacityHandlers(source = store) {
  return {
    async GET({ request }: { request: Request }) {
      const authError = authorizePrivateAccess(request, 'Disk capacity telemetry')
      if (authError) return authError
      const scope = new URL(request.url).searchParams.get('scope') ?? 'all'
      const reading = await source.read(scope)
      const result = reading.status === 'unavailable' ? reading : {
        status: reading.status, scopeId: reading.scopeId, label: reading.label,
        availableBytes: String(reading.availableBytes), totalBytes: String(reading.totalBytes),
        availablePercent: reading.availablePercent, observedAt: reading.observedAt,
        ...(reading.status === 'stale' && { message: reading.message }),
      }
      return Response.json({ sources: source.getSources(), reading: result }, { headers: { 'Cache-Control': 'no-store' } })
    },
    ANY: () => Response.json({ message: 'Method not allowed.' }, {
      status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    }),
  }
}

export const Route = createFileRoute('/api/telemetry/disk-capacity')({
  server: { handlers: diskCapacityHandlers() },
})
