import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import { AdminDateRangeProvider } from '../context/AdminDateRangeContext'
import AdminRoute from '../components/AdminRoute'
import AdminLayout from '../components/admin/AdminLayout'
import AdminOverview from '../pages/admin/AdminOverview'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const SAMPLE_OVERVIEW = {
  period: {
    preset: '30d',
    start_date: '2026-11-05',
    end_date: '2026-12-04',
    prev_start_date: '2026-10-06',
    prev_end_date: '2026-11-04',
    span_days: 30,
  },
  kpis: {
    total_revenue: { value: '125000.00', previous: '100000.00', change_pct: 25.0 },
    total_orders: { value: 48, previous: 40, change_pct: 20.0 },
    average_order_value: { value: '3125.00', previous: '2800.00', change_pct: 11.61 },
    new_customers: { value: 19, previous: 15, change_pct: 26.67 },
    paid_conversion_rate: {
      value: 83.33,
      previous: 75.0,
      change_pct: 11.11,
      paid_orders: 40,
      total_orders: 48,
    },
    pending_orders: {
      value: 6,
      previous: 4,
      change_pct: 50.0,
      placed_count: 2,
      confirmed_count: 4,
      live_backlog_count: 6,
    },
    low_stock_products: { value: 2, out_of_stock_count: 1, threshold: 5 },
    cancelled_refunded: {
      count: 3,
      previous_count: 5,
      count_change_pct: -40.0,
      cancelled_count: 2,
      refunded_count: 1,
      value: '4500.00',
      previous_value: '7200.00',
      value_change_pct: -37.5,
    },
  },
  low_stock_items: [
    {
      id: 11,
      name: 'Mechanical RGB Keyboard',
      category: 'Electronics',
      stock: 0,
      price: '3499.00',
      image_url: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp',
    },
    {
      id: 12,
      name: 'Running Trail Shoes',
      category: 'Sports',
      stock: 3,
      price: '2799.00',
      image_url: 'https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp',
    },
  ],
  charts: {
    granularity: 'day',
    revenue_series: [
      { date: '2026-12-03', label: '03 Dec', revenue: 45000, orders: 18 },
      { date: '2026-12-04', label: '04 Dec', revenue: 80000, orders: 30 },
    ],
    orders_by_status: [
      { status: 'delivered', label: 'Delivered', count: 38, value: 98000 },
      { status: 'confirmed', label: 'Confirmed', count: 6, value: 18000 },
      { status: 'cancelled', label: 'Cancelled', count: 4, value: 9000 },
    ],
    revenue_by_category: [
      { category: 'Electronics', revenue: 75000, units: 22 },
      { category: 'Fashion', revenue: 50000, units: 26 },
    ],
    top_products: [
      { product_id: 11, name: 'Mechanical RGB Keyboard', units_sold: 14, revenue: 48986 },
      { product_id: 12, name: 'Running Trail Shoes', units_sold: 10, revenue: 27990 },
    ],
    payment_split: {
      cod_share_pct: 25.0,
      total_orders: 48,
      items: [
        { method: 'razorpay', label: 'Razorpay', count: 36, value: 96000, share_pct: 75.0 },
        { method: 'cod', label: 'COD', count: 12, value: 29000, share_pct: 25.0 },
      ],
    },
    sales_by_hour: [
      { hour: 14, label: '14:00', orders: 18, revenue: 52000 },
      { hour: 20, label: '20:00', orders: 30, revenue: 73000 },
    ],
    sales_by_day: [
      { day_index: 4, label: 'Fri', orders: 22, revenue: 60000 },
      { day_index: 5, label: 'Sat', orders: 26, revenue: 65000 },
    ],
    revenue_by_location: [
      { city: 'Mumbai', state: 'Maharashtra', orders: 19, revenue: 62500, share_pct: 50.0 },
      { city: 'Bengaluru', state: 'Karnataka', orders: 14, revenue: 40000, share_pct: 32.0 },
    ],
  },
  cached: false,
}

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <Routes>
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
            <Route index element={<AdminOverview />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('Admin Overview KPIs Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('sw_token', 'admin-jwt')
    localStorage.setItem(
      'sw_user',
      JSON.stringify({ id: 1, name: 'Aditya Owner', email: 'owner@shopwave.in', role: 'admin', is_admin: true })
    )
  })

  it('renders INR-formatted KPIs, period deltas, low-stock watchlist, and refetches on date preset change', async () => {
    client.get.mockImplementation((url) => {
      if (url === '/admin/me') {
        return Promise.resolve({
          data: { id: 1, name: 'Aditya Owner', email: 'owner@shopwave.in', role: 'admin', is_admin: true },
        })
      }
      if (url === '/admin/overview') {
        return Promise.resolve({ data: SAMPLE_OVERVIEW })
      }
      return Promise.resolve({ data: {} })
    })

    renderOverview()

    await waitFor(() => {
      expect(screen.getByTestId('kpi-total-revenue').textContent).toContain('₹1,25,000')
      expect(screen.getByTestId('kpi-total-revenue').textContent).toContain('+25.0%')
      expect(screen.getByTestId('kpi-total-orders').textContent).toContain('48')
      expect(screen.getByTestId('kpi-aov').textContent).toContain('₹3,125')
      expect(screen.getByTestId('kpi-paid-conversion').textContent).toContain('83.3%')
      expect(screen.getByTestId('kpi-pending-orders').textContent).toContain('2 placed · 4 confirmed')
      expect(screen.getByTestId('kpi-cancelled-refunded').textContent).toContain('₹4,500')
      expect(screen.getByText('Mechanical RGB Keyboard')).toBeInTheDocument()
      expect(screen.getByText('Out of stock (0)')).toBeInTheDocument()
      expect(screen.getByTestId('admin-overview-charts')).toBeInTheDocument()
      expect(screen.getByText('Revenue & Orders Over Time')).toBeInTheDocument()
      expect(screen.getByText('Orders by Status')).toBeInTheDocument()
      expect(screen.getByText('Revenue by Category')).toBeInTheDocument()
      expect(screen.getByText('Top 10 Selling Products')).toBeInTheDocument()
      expect(screen.getByTestId('cod-share-pill').textContent).toContain('25.0%')
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
    }, { timeout: 4000 })

    // Switching top-bar date range preset triggers fresh /admin/overview request with preset='7d'
    fireEvent.click(document.getElementById('admin-date-preset-7d'))

    await waitFor(() => {
      expect(client.get).toHaveBeenCalledWith(
        '/admin/overview',
        expect.objectContaining({
          params: expect.objectContaining({ preset: '7d', low_stock_threshold: 5 }),
        })
      )
    })
  })

  it('shows empty-period notice when zero orders exist and supports error retry', async () => {
    let shouldFail = true
    client.get.mockImplementation((url) => {
      if (url === '/admin/me') {
        return Promise.resolve({
          data: { id: 1, name: 'Aditya Owner', email: 'owner@shopwave.in', role: 'admin', is_admin: true },
        })
      }
      if (url === '/admin/overview') {
        if (shouldFail) {
          return Promise.reject({ response: { status: 500, data: { detail: 'Database timeout' } } })
        }
        return Promise.resolve({
          data: {
            ...SAMPLE_OVERVIEW,
            kpis: {
              ...SAMPLE_OVERVIEW.kpis,
              total_revenue: { value: '0.00', previous: '0.00', change_pct: 0 },
              total_orders: { value: 0, previous: 0, change_pct: 0 },
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    renderOverview()

    await waitFor(() => {
      expect(screen.getByText('Database timeout')).toBeInTheDocument()
    })

    shouldFail = false
    fireEvent.click(document.getElementById('overview-retry-btn'))

    await waitFor(() => {
      expect(screen.getByText('No orders in this period.')).toBeInTheDocument()
    })
  })
})
