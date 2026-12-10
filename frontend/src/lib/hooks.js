import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'

/**
 * GET a resource and keep { data, error, loading } in state. Pass null as the path to skip.
 * Data always belongs to the current path and params: after they change, the old response is
 * never shown next to the new one. `keepPrevious` keeps the last result visible while the next
 * one loads (used for paging and filtering). `reload()` refetches without clearing the data.
 */
export function useApi(path, { params, keepPrevious = false } = {}) {
  const key = path ? `${path}?${JSON.stringify(params ?? {})}` : null
  const [state, setState] = useState({ key: null, data: null, error: null, loading: false })
  const latest = useRef(key)

  const load = useCallback(async () => {
    if (!path) return
    latest.current = key
    setState((s) => ({ key, data: s.key === key || keepPrevious ? s.data : null, error: null, loading: true }))
    try {
      const { data } = await api.get(path, { params })
      if (latest.current === key) setState({ key, data, error: null, loading: false })
    } catch (error) {
      if (latest.current === key) setState((s) => ({ ...s, key, error, loading: false }))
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
