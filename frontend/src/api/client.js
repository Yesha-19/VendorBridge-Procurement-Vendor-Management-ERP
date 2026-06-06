import axios from 'axios'
import toast from 'react-hot-toast'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Attach token from localStorage on every request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('vb_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Global error handling
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    const status  = err.response?.status
    const message = err.response?.data?.detail || err.message || 'An error occurred'

    if (status === 401) {
      localStorage.removeItem('vb_token')
      localStorage.removeItem('vb_user')
      // Redirect to login without circular import
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login'
      }
    } else if (status === 403) {
      toast.error('Access denied. Insufficient permissions.')
    } else if (status === 422) {
      const validationErrors = err.response?.data?.detail
      if (Array.isArray(validationErrors)) {
        const msg = validationErrors.map(e => `${e.loc?.slice(-1)[0]}: ${e.msg}`).join(', ')
        toast.error(msg)
      } else {
        toast.error(typeof message === 'string' ? message : 'Validation error')
      }
    } else if (status >= 500) {
      toast.error('Server error. Please try again later.')
    }

    return Promise.reject(err)
  }
)

export default apiClient