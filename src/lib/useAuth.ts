import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_AUTH_STATUS, fetchAuthStatus, loginWithPassword, logoutSession, type AuthStatus } from './auth'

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

  const signIn = useCallback(async (password: string): Promise<AuthStatus> => {
    const next = await loginWithPassword(password)
    setStatus(next)
    setIsLoaded(true)
    return next
  }, [])

  const signOut = useCallback(async (): Promise<AuthStatus> => {
    const next = await logoutSession()
    setStatus(next)
    setIsLoaded(true)
    return next
  }, [])

  return {
    authStatus: status,
    authLoaded: isLoaded,
    refreshAuth: refresh,
    signIn,
    signOut,
  }
}
