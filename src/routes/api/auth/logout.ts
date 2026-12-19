import { createFileRoute } from '@tanstack/react-router'
import { buildClearSessionCookie, getAuthStatus } from '../../../server/auth'
import { validateWriteOrigin } from '../config'

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originError = validateWriteOrigin(request)
        if (originError) return Response.json({ error: originError }, { status: 403, headers: { 'Cache-Control': 'no-store' } })

        const current = getAuthStatus(request)
        return Response.json(
          {
            ...current,
            authenticated: false,
            canEdit: !current.readOnly && !current.authEnabled,
          },
          {
            headers: {
              'Set-Cookie': buildClearSessionCookie(request),
              'Cache-Control': 'no-store',
            },
          },
        )
      },
      ANY: async () => Response.json(
        { error: 'Method not allowed.' },
        { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } },
      ),
    },
  },
})
