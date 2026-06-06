import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'

/**
 * useApi – wraps an async API call with loading/error/data state.
 *
 * @param {Function} fn           - async fn that returns a response
 * @param {object}   options
 * @param {boolean}  options.immediate  - call immediately on mount (default true)
 * @param {string}   options.errorMsg   - fallback error message
 */
export function useApi(fn, { immediate = true, errorMsg } = {}) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(!!immediate)
  const [error,   setError]   = useState(null)

  const execute = useCallback(async (...args) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fn(...args)
      setData(res.data)
      return res.data
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || errorMsg || 'Request failed'
      setError(msg)
      // Don't toast here — interceptor handles global errors; caller can surface specific ones
      return null
    } finally {
      setLoading(false)
    }
  }, [fn])

  useEffect(() => {
    if (immediate) execute()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { data, loading, error, execute, setData }
}