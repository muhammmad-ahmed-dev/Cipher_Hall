import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'

// The public lists are the same for everyone, so the last answer is shown at once on the next visit
// while a fresh one loads. On a slow connection the page is then never empty.
const PUBLIC = ['/categories', '/courses']
const memoryKey = (key) => `cipherhall.seen:${key}`
const recall = (path, key) => {
  if (!PUBLIC.includes(path)) return null
  try {
    return JSON.parse(localStorage.getItem(memoryKey(key)))
  } catch {
    return null
  }
}
const remember = (path, key, params, data) => {
  // Searches are not kept: there is no end to them.
  if (!PUBLIC.includes(path) || params?.search) return
  try {
    localStorage.setItem(memoryKey(key), JSON.stringify(data))
  } catch {
    // Storage is full or blocked. The page works without it.
  }
}

/**
 * GET a resource and keep { data, error, loading } in state. Pass null as the path to skip.
 * Data always belongs to the current path and params: after they change, the old response is
 * never shown next to the new one. `keepPrevious` keeps the last result visible while the next
 * one loads (used for paging and filtering). `reload()` refetches without clearing the data.
 */
export function useApi(path, { params, keepPrevious = false } = {}) {
  const key = path ? `${path}?${JSON.stringify(params ?? {})}` : null
  const [state, setState] = useState(() => ({ key, data: key && recall(path, key), error: null, loading: Boolean(key) }))
  const latest = useRef(key)

  const load = useCallback(async () => {
    if (!path) return
    latest.current = key
    setState((s) => ({ key, data: (s.key === key && s.data) || recall(path, key) || (keepPrevious ? s.data : null), error: null, loading: true }))
    try {
      const { data } = await api.get(path, { params })
      remember(path, key, params, data)
      if (latest.current === key) setState({ key, data, error: null, loading: false })
    } catch (error) {
      if (latest.current === key) setState((s) => ({ ...s, key, error: !error.response && recall(path, key) ? null : error, loading: false }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    load()
  }, [load])

  const current = state.key === key ? state : { data: keepPrevious && path ? state.data : null, error: null, loading: Boolean(path) }
  return { data: current.data, error: current.error, loading: current.loading, reload: load, setData: (data) => setState((s) => ({ ...s, key, data })) }
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | CipherHall` : 'CipherHall: learn cybersecurity'
  }, [title])
}
