import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_URL, api, assetUrl, errorMessage, setUnauthorizedHandler, tokenStore } from './api'

const storage = new Map()

const okAdapter = vi.fn(async (config) => ({
  data: { ok: true },
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
}))

beforeEach(() => {
  storage.clear()
  globalThis.localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  }
  setUnauthorizedHandler(null)
  okAdapter.mockClear()
})

afterEach(() => {
  setUnauthorizedHandler(null)
  vi.restoreAllMocks()
})

describe('tokenStore', () => {
  it('stores, reads and clears the JWT in localStorage', () => {
    expect(tokenStore.get()).toBeNull()
    tokenStore.set('jwt-token')
    expect(tokenStore.get()).toBe('jwt-token')
    tokenStore.clear()
    expect(tokenStore.get()).toBeNull()
  })
})

describe('axios interceptors', () => {
  it('attaches the stored token as a bearer header', async () => {
    tokenStore.set('jwt-token')
    await api.get('/ping', { adapter: okAdapter })
    const config = okAdapter.mock.calls[0][0]
    const header = config.headers.get?.('Authorization') ?? config.headers.Authorization
    expect(header).toBe('Bearer jwt-token')
  })

  it('omits the header when no token is stored', async () => {
    await api.get('/ping', { adapter: okAdapter })
    const config = okAdapter.mock.calls[0][0]
    const header = config.headers.get?.('Authorization') ?? config.headers.Authorization
    expect(header).toBeFalsy()
  })

  it('clears the session and calls the handler on a protected 401', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    tokenStore.set('expired-token')
    const error = Object.assign(new Error('Unauthorized'), { config: { url: '/enrollments/me' }, response: { status: 401 } })

    await expect(api.get('/enrollments/me', { adapter: () => Promise.reject(error) })).rejects.toThrow('Unauthorized')

    expect(tokenStore.get()).toBeNull()
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('does not end the session for a failed login request', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    tokenStore.set('existing-token')
    const error = Object.assign(new Error('Unauthorized'), { config: { url: '/auth/login' }, response: { status: 401 } })

    await expect(api.post('/auth/login', {}, { adapter: () => Promise.reject(error) })).rejects.toThrow('Unauthorized')

    expect(tokenStore.get()).toBe('existing-token')
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('errorMessage', () => {
  it('returns the first validation message capitalized', () => {
    expect(errorMessage({ response: { data: { message: ['email must be an email', 'password too short'] } } })).toBe(
      'Email must be an email',
    )
  })

  it('capitalizes a single message string', () => {
    expect(errorMessage({ response: { data: { message: 'invalid email or password' } } })).toBe(
      'Invalid email or password',
    )
  })

  it('explains rate limits and network failures', () => {
    expect(errorMessage({ response: { status: 429 } })).toBe('Too many requests. Wait a minute and try again.')
    expect(errorMessage({ code: 'ERR_NETWORK' })).toBe('Cannot reach the CipherHall server. Check that the API is running.')
  })

  it('uses the caller fallback for unknown errors', () => {
    expect(errorMessage(new Error('boom'))).toBe('Something went wrong. Try again.')
    expect(errorMessage(null, 'Custom fallback')).toBe('Custom fallback')
  })
})

describe('assetUrl', () => {
  it('returns null for empty values', () => {
    expect(assetUrl(null)).toBeNull()
    expect(assetUrl(undefined)).toBeNull()
    expect(assetUrl('')).toBeNull()
  })

  it('keeps absolute URLs untouched', () => {
    expect(assetUrl('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png')
    expect(assetUrl('http://localhost:9000/b.png')).toBe('http://localhost:9000/b.png')
  })

  it('resolves API-relative upload paths against the API origin', () => {
    const origin = API_URL.replace(/\/api$/, '')
    expect(assetUrl('/uploads/avatar.png')).toBe(`${origin}/uploads/avatar.png`)
  })
})
