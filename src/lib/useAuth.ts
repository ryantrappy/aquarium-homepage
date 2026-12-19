import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_AUTH_STATUS, fetchAuthStatus, type AuthStatus } from './auth'

export function useAuth() {
  const [status, setStatus] = useState<AuthStatus>(DEFAULT_AUTH_STATUS)
  const [isLoaded, setIsLoaded] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const next = await fetchAuthStatus()
      setStatus(next)
    } catch {
      // Keep default status if auth endpoint is temporarily unreachable.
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
