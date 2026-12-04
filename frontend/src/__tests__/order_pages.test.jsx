import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import OrderSuccess from '../pages/OrderSuccess'
import OrderDetail from '../pages/OrderDetail'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../hooks/useOrderTracking', () => ({
  useOrderTracking: () => ({
    status: null,
    paymentStatus: null,
    connected: true,
    lastUpdate: null,
  }),
}))

const PAID_RAZORPAY_ORDER = {
  id: 77,
  subtotal_amount: '2000.00',
  shipping_amount: '0.00',
  tax_amount: '160.00',
  cod_fee: '0.00',
  discount_amount: '0.00',
  total_amount: '2160.00',
  status: 'processing',
  order_status: 'confirmed',
  payment_status: 'paid',
  payment_method: 'razorpay',
  razorpay_order_id: 'order_Rzp77',
  razorpay_payment_id: 'pay_RzpPaid77',
  customer_email: 'aarav@test.com',
  shipping_name: 'Aarav Sharma',
  shipping_phone: '9876543210',
  shipping_address: 'Flat 402, Green Park Residency',
  shipping_city: 'Mumbai',
  shipping_state: 'Maharashtra',
  shipping_zip: '400001',
  created_at: '2026-12-04T10:00:00Z',
  items: [
    {
      id: 1,
      product_id: 1,
      quantity: 2,
      unit_price: '1000.00',
      product_name: 'ANC Wireless Headphones',
      product_image: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp',
    },
  ],
}

describe('OrderSuccess and OrderDetail Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('sw_token', 'test-jwt')
    localStorage.setItem('sw_user', JSON.stringify({ id: 1, name: 'Aarav Sharma', email: 'aarav@test.com' }))
  })

  it('renders /order-success/:id with confirmation hero, payment status, estimated delivery, and summary', async () => {
    client.get.mockResolvedValueOnce({ data: PAID_RAZORPAY_ORDER })

    render(
      <MemoryRouter initialEntries={['/order-success/77']}>
        <AuthProvider>
          <Routes>
            <Route path="/order-success/:id" element={<OrderSuccess />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText(/Payment Successful — Order Confirmed!/i)).toBeInTheDocument()
      expect(screen.getByText('Paid')).toBeInTheDocument()
      expect(screen.getByText(/Ref: pay_RzpPaid77/)).toBeInTheDocument()
      expect(screen.getByText(/3–5 days/)).toBeInTheDocument()
      expect(screen.getByText('ANC Wireless Headphones')).toBeInTheDocument()
      expect(screen.getByText('₹2,160')).toBeInTheDocument()
      expect(screen.getByText('aarav@test.com')).toBeInTheDocument()
    })
  })

  it('shows not-found state on /order-success/:id when order belongs to another user or does not exist', async () => {
    client.get.mockRejectedValueOnce({
      response: { status: 404, data: { detail: 'Order not found' } },
    })

    render(
      <MemoryRouter initialEntries={['/order-success/999']}>
        <AuthProvider>
          <Routes>
            <Route path="/order-success/:id" element={<OrderSuccess />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Order not found' })).toBeInTheDocument()
    })
  })

  it('renders /orders/:id with 4-step progress tracker, live tracking indicator, items, and shipping details', async () => {
    client.get.mockResolvedValueOnce({ data: PAID_RAZORPAY_ORDER })

    render(
      <MemoryRouter initialEntries={['/orders/77']}>
        <AuthProvider>
          <Routes>
            <Route path="/orders/:id" element={<OrderDetail />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Order #77')).toBeInTheDocument()
      expect(screen.getByText('Live Tracking')).toBeInTheDocument()
      expect(screen.getByText('Order Placed')).toBeInTheDocument()
      expect(screen.getByText('Confirmed')).toBeInTheDocument()
      expect(screen.getByText('Shipped')).toBeInTheDocument()
      expect(screen.getByText('Delivered')).toBeInTheDocument()
      expect(screen.getByText('ANC Wireless Headphones')).toBeInTheDocument()
      expect(screen.getByText(/\+91 9876543210/)).toBeInTheDocument()
    })
  })
})
