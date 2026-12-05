import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import client from '../api/client'
import AdminProducts from '../pages/admin/AdminProducts'
import AdminCustomers from '../pages/admin/AdminCustomers'
import AdminCustomerDetail from '../pages/admin/AdminCustomerDetail'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

const SAMPLE_PRODUCTS_PAGE = {
  items: [
    {
      id: 1,
      name: 'Studio Headphones',
      category: 'Electronics',
      brand: 'ShopWave Audio',
      price: '2999.00',
      stock: 3,
      low_stock_threshold: 5,
      is_active: true,
      image_url: '/images/headphones.jpg',
      units_sold: 14,
      revenue_generated: '41986.00',
      created_at: '2026-11-01T10:00:00Z',
    },
  ],
  categories: ['Electronics'],
  total: 1,
  page: 1,
  pages: 1,
  limit: 20,
}

const SAMPLE_CUSTOMERS_PAGE = {
  items: [
    {
      id: 7,
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      joined_at: '2026-10-01T10:00:00Z',
      order_count: 3,
      lifetime_value: '18500.00',
      last_order_at: '2026-12-01T10:00:00Z',
      segments: ['VIP', 'Repeat'],
    },
  ],
  total: 1,
  page: 1,
  pages: 1,
  limit: 20,
}

const SAMPLE_CUSTOMER_DETAIL = {
  ...SAMPLE_CUSTOMERS_PAGE.items[0],
  orders: [
    {
      id: 205,
      total_amount: '8500.00',
      status: 'delivered',
      order_status: 'delivered',
      payment_status: 'paid',
      payment_method: 'razorpay',
      item_count: 2,
      created_at: '2026-12-01T10:00:00Z',
    },
  ],
}

describe('AdminProducts & AdminCustomers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders products, validates Zod form, and confirms inline stock adjustment', async () => {
    client.get.mockResolvedValue({ data: SAMPLE_PRODUCTS_PAGE })
    client.patch.mockResolvedValue({ data: { id: 1, stock: 12 } })

    render(
      <MemoryRouter initialEntries={['/admin/products']}>
        <Routes>
          <Route path="/admin/products" element={<AdminProducts />} />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByText('Studio Headphones')).toBeInTheDocument()
    expect(screen.getByText('₹41,986')).toBeInTheDocument()

    // Inline stock change + confirm modal
    const stockInput = screen.getByLabelText('Stock for Studio Headphones')
    fireEvent.change(stockInput, { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Confirm Stock Adjustment')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Stock' }))

    await waitFor(() => {
      expect(client.patch).toHaveBeenCalledWith('/api/admin/products/1/stock', {
        stock: 12,
      })
    })

    // Open Add Product modal and trigger Zod validation
    fireEvent.click(screen.getByRole('button', { name: /Add Product/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Create Product' }))
    expect(await screen.findByText('Name must be at least 2 characters')).toBeInTheDocument()
  })

  it('renders customers table with segment badges and customer detail order history', async () => {
    client.get.mockImplementation((url) => {
      if (url === '/api/admin/customers') {
        return Promise.resolve({ data: SAMPLE_CUSTOMERS_PAGE })
      }
      return Promise.resolve({ data: SAMPLE_CUSTOMER_DETAIL })
    })

    render(
      <MemoryRouter initialEntries={['/admin/customers']}>
        <Routes>
          <Route path="/admin/customers" element={<AdminCustomers />} />
          <Route path="/admin/customers/:id" element={<AdminCustomerDetail />} />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByText('Ananya Sharma')).toBeInTheDocument()
    expect(screen.getByText('VIP')).toBeInTheDocument()
    expect(screen.getByText('Repeat')).toBeInTheDocument()
    expect(screen.getByText('₹18,500')).toBeInTheDocument()

    // Navigate to customer detail
    fireEvent.click(screen.getByRole('link', { name: 'View' }))
    expect(await screen.findByText('#205')).toBeInTheDocument()
    expect(screen.getByText('Total Lifetime Spend (Paid)')).toBeInTheDocument()
  })
})
