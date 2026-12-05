import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import client from '../api/client'
import { AdminDateRangeProvider } from '../context/AdminDateRangeContext'
import AdminOrders from '../pages/admin/AdminOrders'
import AdminOrderDetail from '../pages/admin/AdminOrderDetail'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const SAMPLE_ORDERS_PAGE = {
  items: [
    {
      id: 101,
      user_id: 2,
      customer_name: 'Ananya Sharma',
      customer_email: 'ananya@example.com',
      shipping_phone: '9876543210',
      shipping_city: 'Bengaluru',
      shipping_state: 'Karnataka',
      item_count: 2,
      total_amount: '2499.00',
      payment_method: 'razorpay',
      payment_status: 'paid',
      status: 'placed',
      order_status: 'placed',
      allowed_next_statuses: ['confirmed', 'cancelled'],
      created_at: '2026-12-03T10:15:00Z',
    },
  ],
  total: 1,
  page: 1,
  pages: 1,
  limit: 20,
}

const SAMPLE_ORDER_DETAIL = {
  id: 101,
  subtotal_amount: '2499.00',
  shipping_amount: '0.00',
  tax_amount: '0.00',
  cod_fee: '0.00',
  total_amount: '2499.00',
  discount_amount: '0.00',
  status: 'placed',
  order_status: 'placed',
  payment_status: 'paid',
  payment_method: 'razorpay',
  razorpay_order_id: 'order_rzp_101',
  razorpay_payment_id: 'pay_rzp_101',
  customer_name: 'Ananya Sharma',
  customer_email: 'ananya@example.com',
  shipping_name: 'Ananya Sharma',
  shipping_phone: '9876543210',
  shipping_address: '12 MG Road',
  shipping_city: 'Bengaluru',
  shipping_state: 'Karnataka',
  shipping_zip: '560001',
  created_at: '2026-12-03T10:15:00Z',
  allowed_next_statuses: ['confirmed', 'cancelled'],
  can_refund: true,
  items: [
    {
      id: 1,
      product_id: 5,
      quantity: 1,
      unit_price: '2499.00',
      product_name: 'Studio Headphones',
      product_image: '/images/headphones.jpg',
    },
  ],
  activity_log: [
    {
      id: 11,
      admin_id: 1,
      admin_name: 'Store Owner',
      action: 'order_status_update',
      details: 'Order #101: placed -> confirmed',
      created_at: '2026-12-03T11:00:00Z',
    },
  ],
}

describe('AdminOrders & AdminOrderDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders orders table, formats INR, and runs quick status action', async () => {
    client.get.mockResolvedValue({ data: SAMPLE_ORDERS_PAGE })
    client.patch.mockResolvedValue({
      data: { id: 101, order_status: 'confirmed', payment_status: 'paid' },
    })

    render(
      <MemoryRouter initialEntries={['/admin/orders']}>
        <AdminDateRangeProvider>
          <Routes>
            <Route path="/admin/orders" element={<AdminOrders />} />
          </Routes>
        </AdminDateRangeProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('#101')).toBeInTheDocument()
    expect(screen.getByText('Ananya Sharma')).toBeInTheDocument()
    expect(screen.getByText('₹2,499')).toBeInTheDocument()

    const confirmBtn = screen.getByRole('button', { name: 'Confirm' })
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(client.patch).toHaveBeenCalledWith('/api/admin/orders/101/status', {
        status: 'confirmed',
      })
    })
  })

  it('renders order detail, activity log, status update, and refund confirmation modal', async () => {
    client.get.mockResolvedValue({ data: SAMPLE_ORDER_DETAIL })
    client.patch.mockResolvedValue({
      data: { id: 101, order_status: 'confirmed', payment_status: 'paid' },
    })
    client.post.mockResolvedValue({
      data: {
        ...SAMPLE_ORDER_DETAIL,
        status: 'refunded',
        order_status: 'refunded',
        payment_status: 'refunded',
        can_refund: false,
        allowed_next_statuses: [],
      },
    })

    render(
      <MemoryRouter initialEntries={['/admin/orders/101']}>
        <AdminDateRangeProvider>
          <Routes>
            <Route path="/admin/orders/:id" element={<AdminOrderDetail />} />
          </Routes>
        </AdminDateRangeProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('Order #101')).toBeInTheDocument()
    expect(screen.getByText('pay_rzp_101')).toBeInTheDocument()
    expect(screen.getByText('Order #101: placed -> confirmed')).toBeInTheDocument()

    // Update status via dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Update Status' }))
    await waitFor(() => {
      expect(client.patch).toHaveBeenCalledWith('/api/admin/orders/101/status', {
        status: 'confirmed',
      })
    })

    // Open refund modal and confirm
    fireEvent.click(screen.getByRole('button', { name: /Refund Razorpay Payment/i }))
    expect(screen.getByText('Confirm Razorpay Refund')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Refund reason/i), {
      target: { value: 'Customer cancelled' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Refund' }))

    await waitFor(() => {
      expect(client.post).toHaveBeenCalledWith('/api/admin/orders/101/refund', {
        reason: 'Customer cancelled',
      })
    })
  })
})
