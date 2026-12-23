import { useCallback, useEffect, useState } from 'react'
import { fetchAuthStatus, UNAUTHENTICATED_AUTH_STATUS, type AuthStatus } from './auth'

export function useAuth() {
  const [status, setStatus] = useState<AuthStatus>(UNAUTHENTICATED_AUTH_STATUS)
  const [isLoaded, setIsLoaded] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const next = await fetchAuthStatus()
      setStatus(next)
    } catch {
      // Fail closed to demo/read-only mode if auth status cannot be verified.
      setStatus(UNAUTHENTICATED_AUTH_STATUS)
    } finally {
      setIsLoaded(true)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return {
    authStatus: status,
    authLoaded: isLoaded,
    refreshAuth: refresh,
  }
}
