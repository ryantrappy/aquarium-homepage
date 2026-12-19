import { createFileRoute } from '@tanstack/react-router'
import {
  buildSessionCookie,
  checkLoginAllowed,
  createSessionToken,
  getAdminPassword,
  getAuthTtlDays,
  isReadOnlyMode,
  recordLoginFailure,
  recordLoginSuccess,
  verifyPassword,
} from '../../../server/auth'
import { validateWriteOrigin } from '../config'

export const Route = createFileRoute('/api/auth/login')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originError = validateWriteOrigin(request)
        if (originError) return Response.json({ error: originError }, { status: 403, headers: { 'Cache-Control': 'no-store' } })

        if (isReadOnlyMode()) {
          return Response.json(
            { error: 'This aquarium is running in read-only mode. Sign-in is disabled.' },
            { status: 403, headers: { 'Cache-Control': 'no-store' } },
          )
        }

        if (!getAdminPassword()) {
          return Response.json(
            { error: 'Sign-in is not configured on this server.' },
            { status: 400, headers: { 'Cache-Control': 'no-store' } },
          )
        }

        const throttle = checkLoginAllowed(request)
        if (!throttle.allowed) {
          return Response.json(
            { error: 'Too many failed sign-in attempts. Please wait and try again.' },
            {
              status: 429,
              headers: { 'Cache-Control': 'no-store', 'Retry-After': String(throttle.retryAfterSeconds) },
            },
          )
        }

        let body: unknown
        try {
          body = await request.json()
        } catch {
          return Response.json({ error: 'The sign-in request must contain valid JSON.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
        }

        const password = body && typeof body === 'object' && 'password' in body && typeof body.password === 'string'
          ? body.password
          : ''

        if (!verifyPassword(password)) {
          const decision = recordLoginFailure(request)
          if (!decision.allowed) {
            return Response.json(
              { error: 'Too many failed sign-in attempts. Please wait and try again.' },
              {
                status: 429,
                headers: { 'Cache-Control': 'no-store', 'Retry-After': String(decision.retryAfterSeconds) },
              },
            )
          }
          return Response.json(
            { error: 'Incorrect password. Please try again.' },
            { status: 401, headers: { 'Cache-Control': 'no-store' } },
          )
        }

        recordLoginSuccess(request)
        const { token, maxAge } = createSessionToken()
        const ttlDays = getAuthTtlDays()
        return Response.json(
          { authEnabled: true, readOnly: false, authenticated: true, canEdit: true, ttlDays },
          {
            headers: {
              'Set-Cookie': buildSessionCookie(request, token, maxAge),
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
