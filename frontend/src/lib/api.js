import axios from 'axios'

/** REST client for the NestJS API. The JWT is attached to every request; a 401 ends the session. */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '')

const TOKEN_KEY = 'cipherhall.token'
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export const api = axios.create({ baseURL: API_URL, timeout: 60_000 })

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let onUnauthorized = null
/** AuthContext registers what to do when the server rejects the stored token. */
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.startsWith('/auth/')
    if (err.response?.status === 401 && tokenStore.get() && !isLogin) {
      tokenStore.clear()
      onUnauthorized?.()
    }
    return Promise.reject(err)
  },
)

/** A sentence for the user from any API error (validation errors come back as a list). */
export function errorMessage(err, fallback = 'Something went wrong. Try again.') {
  const message = err?.response?.data?.message
  if (Array.isArray(message)) return capitalize(message[0])
  if (typeof message === 'string') return capitalize(message)
  if (err?.response?.status === 429) return 'Too many requests. Wait a minute and try again.'
  if (err?.code === 'ERR_NETWORK') return 'Cannot reach the CipherHall server. Check that the API is running.'
  return fallback
}

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** Absolute URL for files the API serves (local uploads come back as absolute already). */
export const assetUrl = (url) => (!url ? null : /^https?:/.test(url) ? url : `${API_URL.replace(/\/api$/, '')}${url}`)
