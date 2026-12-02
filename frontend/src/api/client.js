import axios from 'axios'

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')
const API_BASE = rawApiUrl ? `${rawApiUrl}/api` : '/api'

const client = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
})

export function formatApiError(err, fallback = 'Request failed') {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => d?.msg || JSON.stringify(d)).join(', ')
  }
  if (!err?.response) {
    return 'Cannot reach the server. Please verify the backend API is running.'
  }
  return fallback
}

// Inject JWT token on every request if available
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('sw_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle 401 — attempt refresh token rotation once, else clear stale session
client.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config
    if (
      err.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/signup') &&
      !original.url?.includes('/auth/refresh')
    ) {
      const refreshToken = localStorage.getItem('sw_refresh_token')
      if (refreshToken) {
        original._retry = true
        try {
          const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
            refresh_token: refreshToken,
          })
          localStorage.setItem('sw_token', data.access_token)
          if (data.refresh_token) {
            localStorage.setItem('sw_refresh_token', data.refresh_token)
          }
          if (data.user) {
            localStorage.setItem('sw_user', JSON.stringify(data.user))
          }
          original.headers.Authorization = `Bearer ${data.access_token}`
          return client(original)
        } catch {
          // Refresh failed; fall through to clearing session
        }
      }
      localStorage.removeItem('sw_token')
      localStorage.removeItem('sw_refresh_token')
      localStorage.removeItem('sw_user')
    }
    return Promise.reject(err)
  }
)

export default client
