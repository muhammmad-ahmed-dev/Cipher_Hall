import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { api, setUnauthorizedHandler, tokenStore } from '../lib/api'

const AuthContext = createContext(null)

/**
 * Holds the signed-in user (with XP, level and streak from GET /auth/me).
 * The JWT lives in localStorage and is attached by the axios interceptor.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const navigate = useNavigate()

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null)
      return null
    }
    try {
      const { data } = await api.get('/auth/me')
      setUser(data)
      return data
    } catch {
      setUser(null)
      return null
    }
  }, [])

  useEffect(() => {
    refresh().finally(() => setReady(true))
  }, [refresh])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      const here = window.location.pathname + window.location.search
      toast.error('Your session has ended. Sign in again to continue.', { id: 'session' })
      navigate(`/login?next=${encodeURIComponent(here)}`, { replace: true })
    })
  }, [navigate])

  const value = useMemo(() => {
    const start = async (path, body) => {
      const { data } = await api.post(path, body)
      tokenStore.set(data.accessToken)
      return (await refresh()) ?? data.user
    }
    return {
      user,
      ready,
      refresh,
      login: (email, password) => start('/auth/login', { email, password }),
      // With email on, sign-up returns { verificationRequired, email } and no token yet.
      register: async (payload) => {
        const { data } = await api.post('/auth/register', payload)
        if (data.verificationRequired) return data
        tokenStore.set(data.accessToken)
        return (await refresh()) ?? data.user
      },
      verifyEmail: (email, code) => start('/auth/verify-email', { email, code }),
      googleSignIn: (credential, role) => start('/auth/google', { credential, role }),
      logout: () => {
        tokenStore.clear()
        // One transition for both updates, so the page being left never renders "signed out"
        // at its own URL (its route guard would send the user to the sign-in page).
        startTransition(() => {
          setUser(null)
          navigate('/')
        })
        toast.success('Signed out')
      },
      hasRole: (...roles) => Boolean(user && roles.includes(user.role)),
    }
  }, [user, ready, refresh, navigate])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
