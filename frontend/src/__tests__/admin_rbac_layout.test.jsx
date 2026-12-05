import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import toast from 'react-hot-toast'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import { AdminDateRangeProvider } from '../context/AdminDateRangeContext'
import AdminRoute from '../components/AdminRoute'
import AdminLayout from '../components/admin/AdminLayout'
import AdminSettings from '../pages/admin/AdminSettings'
import AdminSectionPlaceholder from '../pages/admin/AdminSectionPlaceholder'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

function renderAdminApp(initialEntry = '/admin') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<div>Store Home Page</div>} />
          <Route path="/login" element={<div>Login Page</div>} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDateRangeProvider>
                  <AdminLayout />
                </AdminDateRangeProvider>
              </AdminRoute>
            }
          >
            <Route
              index
              element={<AdminSectionPlaceholder title="Store Overview" description="Overview" />}
            />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('Admin RBAC Route Guard & Responsive Layout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('redirects logged-out visitors from /admin to /login', async () => {
    renderAdminApp('/admin')
    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeInTheDocument()
    })
  })

  it('redirects logged-in customers away from /admin with a friendly message', async () => {
    localStorage.setItem('sw_token', 'cust-jwt')
    localStorage.setItem(
      'sw_user',
      JSON.stringify({ id: 2, name: 'Riya', email: 'riya@test.com', role: 'customer', is_admin: false })
    )

    renderAdminApp('/admin')

    await waitFor(() => {
      expect(screen.getByText('Store Home Page')).toBeInTheDocument()
      expect(toast.error).toHaveBeenCalledWith('Admin access required. Redirected to store home.')
    })
  })

  it('evicts spoofed localStorage admin user when server /api/admin/me returns 403', async () => {
    localStorage.setItem('sw_token', 'spoof-jwt')
    localStorage.setItem(
      'sw_user',
      JSON.stringify({ id: 3, name: 'Spoofer', email: 's@test.com', role: 'admin', is_admin: true })
    )
    client.get.mockRejectedValueOnce({ response: { status: 403 } })

    renderAdminApp('/admin')

    await waitFor(() => {
      expect(screen.getByText('Store Home Page')).toBeInTheDocument()
    })
  })

  it('renders sidebar links, top-bar date range selector, mobile drawer, and noindex meta for admins', async () => {
    localStorage.setItem('sw_token', 'admin-jwt')
    localStorage.setItem(
      'sw_user',
      JSON.stringify({ id: 1, name: 'Aditya Owner', email: 'owner@shopwave.in', role: 'admin', is_admin: true })
    )
    client.get.mockImplementation((url) => {
      if (url === '/admin/me') {
        return Promise.resolve({
          data: { id: 1, name: 'Aditya Owner', email: 'owner@shopwave.in', role: 'admin', is_admin: true },
        })
      }
      if (url === '/admin/settings') {
        return Promise.resolve({
          data: {
            currency: 'INR',
            free_shipping_threshold: '999.00',
            flat_shipping_fee: '99.00',
            tax_rate: '0.08',
            cod_enabled: true,
            cod_fee: '49.00',
            cod_max_order_value: '50000.00',
            razorpay_enabled: true,
            low_stock_default_threshold: 5,
            environment: 'development',
          },
        })
      }
      if (url === '/admin/audit-logs') return Promise.resolve({ data: [] })
      return Promise.resolve({ data: {} })
    })

    renderAdminApp('/admin')

    await waitFor(() => {
      expect(screen.getAllByText('Overview').length).toBeGreaterThan(0)
      expect(screen.getByText('Orders')).toBeInTheDocument()
      expect(screen.getByText('Products')).toBeInTheDocument()
      expect(screen.getByText('Customers')).toBeInTheDocument()
      expect(screen.getByText('Analytics')).toBeInTheDocument()
      expect(screen.getByText('Settings')).toBeInTheDocument()
      expect(screen.getByText('Aditya Owner')).toBeInTheDocument()
    })

    // Verify noindex meta tag is injected
    const robotsMeta = document.querySelector('meta[name="robots"]')
    expect(robotsMeta).not.toBeNull()
    expect(robotsMeta.getAttribute('content')).toBe('noindex, nofollow')

    // Switch date range presets including Custom range
    fireEvent.click(document.getElementById('admin-date-preset-7d'))
    expect(document.getElementById('admin-date-preset-7d').className).toContain('active')

    fireEvent.click(document.getElementById('admin-date-preset-custom'))
    expect(screen.getByLabelText('Custom start date')).toBeInTheDocument()
    expect(screen.getByLabelText('Custom end date')).toBeInTheDocument()

    // Mobile drawer toggle opens and backdrop closes it
    fireEvent.click(document.getElementById('admin-drawer-toggle'))
    expect(document.getElementById('admin-sidebar').className).toContain('open')

    fireEvent.click(screen.getByTestId('admin-drawer-backdrop'))
    expect(document.getElementById('admin-sidebar').className).not.toContain('open')

    // Logout clears session and navigates to /login
    fireEvent.click(document.getElementById('admin-logout-btn'))
    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeInTheDocument()
    })
  })
})
