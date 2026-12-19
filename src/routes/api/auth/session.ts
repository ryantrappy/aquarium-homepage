import { createFileRoute } from '@tanstack/react-router'
import { getAuthStatus } from '../../../server/auth'

export const Route = createFileRoute('/api/auth/session')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const status = getAuthStatus(request)
        return Response.json(status, { headers: { 'Cache-Control': 'no-store' } })
      },
      ANY: async () => Response.json(
        { error: 'Method not allowed.' },
        { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } },
      ),
    },
  },
})
