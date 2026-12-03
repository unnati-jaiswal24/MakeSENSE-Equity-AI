import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  clearAccessToken,
  getCurrentUser,
  restoreSession,
  signIn as requestSignIn,
  signOut as requestSignOut,
  signUp as requestSignUp,
} from './authApi.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    const expired = () => { if (active) setUser(null) }
    window.addEventListener('makesense:session-expired', expired)
    restoreSession()
      .then(async (session) => {
        if (!session) return null
        return getCurrentUser()
      })
      .then((currentUser) => { if (active) setUser(currentUser) })
      .catch(() => {
        clearAccessToken()
        if (active) setUser(null)
      })
      .finally(() => { if (active) setReady(true) })
    return () => {
      active = false
      window.removeEventListener('makesense:session-expired', expired)
    }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const result = await requestSignIn(credentials)
    setUser(result.user)
    return result.user
  }, [])
  const signUp = useCallback(async (credentials) => {
    const result = await requestSignUp(credentials)
    setUser(result.user)
    return result.user
  }, [])
  const signOut = useCallback(async () => {
    try { await requestSignOut() } finally { setUser(null) }
  }, [])

  const value = useMemo(() => ({ user, ready, signIn, signUp, signOut }), [user, ready, signIn, signUp, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
