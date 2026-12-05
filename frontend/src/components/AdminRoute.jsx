import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import client from '../api/client'
import { useAuth } from '../context/AuthContext'

export function isAdminUser(user) {
  return Boolean(user && (user.role === 'admin' || user.is_admin === true))
}

export default function AdminRoute({ children }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const notifiedRef = useRef(false)
  const [revokedOnServer, setRevokedOnServer] = useState(false)

  const allowedClient = isAdminUser(user)

  // Friendly message when a logged-in customer attempts to open /admin
  useEffect(() => {
    if (user && !allowedClient && !notifiedRef.current) {
      notifiedRef.current = true
      toast.error('Admin access required. Redirected to store home.')
    }
  }, [user, allowedClient])

  // Server-side verification against GET /api/admin/me so tampered localStorage cannot bypass RBAC
  useEffect(() => {
    if (!user || !allowedClient) return
    let cancelled = false
    client
      .get('/admin/me')
      .then(({ data }) => {
        if (cancelled) return
        if (data && typeof data === 'object' && data.email && !isAdminUser(data)) {
          setRevokedOnServer(true)
          toast.error('Admin access required. Redirected to store home.')
        }
      })
      .catch((err) => {
        if (cancelled) return
        const status = err?.response?.status
        if (status === 401) {
          logout()
          toast.error('Please sign in with an admin account.')
          navigate('/login', { replace: true, state: { from: location } })
        } else if (status === 403) {
          try {
            const raw = localStorage.getItem('sw_user')
            if (raw) {
              const parsed = JSON.parse(raw)
              localStorage.setItem(
                'sw_user',
                JSON.stringify({ ...parsed, role: 'customer', is_admin: false })
              )
            }
          } catch {
            // ignore storage errors
          }
          setRevokedOnServer(true)
          toast.error('Admin access required. Redirected to store home.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [user, allowedClient, logout, navigate, location])

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!allowedClient || revokedOnServer) {
    return <Navigate to="/" state={{ adminDenied: true }} replace />
  }

  return children
}
