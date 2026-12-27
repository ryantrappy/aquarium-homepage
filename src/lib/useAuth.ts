import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchAuthStatus, onAccessDenied, signedOutStatus, UNAUTHENTICATED_AUTH_STATUS, type AuthStatus } from './auth'

export function useAuth() {
  const [status, setStatus] = useState<AuthStatus>(UNAUTHENTICATED_AUTH_STATUS)
  const [isLoaded, setIsLoaded] = useState(false)
  const generation = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++generation.current
    try {
      const next = await fetchAuthStatus()
      if (request === generation.current) setStatus(next)
    } catch {
      // First load starts in demo mode. A transient connection error during
      // a recheck is not a denial and must not discard an editing session.
    } finally {
      if (request === generation.current) setIsLoaded(true)
    }
  }, [])

  useEffect(() => {
    const unsubscribe = onAccessDenied(code => {
      // A session check already in flight may have started before sign-out.
      generation.current++
      setStatus(previous => code === 401 ? signedOutStatus(previous.loginUrl) : UNAUTHENTICATED_AUTH_STATUS)
      setIsLoaded(true)
    })
    void refresh()
    return () => {
      generation.current++
      unsubscribe()
    }
  }, [refresh])

  useEffect(() => {
    if (!status.canEdit) return
    function recheck() {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', recheck)
    return () => document.removeEventListener('visibilitychange', recheck)
  }, [refresh, status.canEdit])

  return {
    authStatus: status,
    authLoaded: isLoaded,
    refreshAuth: refresh,
  }
}
