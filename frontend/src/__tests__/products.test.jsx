import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import { CartProvider } from '../context/CartContext'
import Products from '../pages/Products'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('Products Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('loads and renders products from paginated API response with Decimal strings', async () => {
    client.get.mockImplementation((url) => {
      if (url === '/products/categories') {
        return Promise.resolve({ data: ['Electronics', 'Books'] })
      }
      if (url === '/products') {
        return Promise.resolve({
          data: {
            items: [
              {
                id: 1,
                name: 'Pro Studio Headphones',
                description: 'Great sound',
                price: '129.99',
                category: 'Electronics',
                image_url: 'https://example.com/hp.jpg',
                stock: 5,
                rating: '4.50',
                review_count: 14,
              },
            ],
            total: 1,
            page: 1,
            pages: 1,
            limit: 12,
          },
        })
      }
      return Promise.resolve({ data: [] })
    })

    render(
      <MemoryRouter>
        <AuthProvider>
          <CartProvider>
            <Products />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Pro Studio Headphones')).toBeInTheDocument()
      expect(screen.getByText('$129.99')).toBeInTheDocument()
      expect(screen.getByText('1 product found')).toBeInTheDocument()
    })
  })

  it('shows an error message and Retry button when loading products fails', async () => {
    client.get.mockImplementation((url) => {
      if (url === '/products/categories') {
        return Promise.reject(new Error('Network error'))
      }
      return Promise.reject({ response: { data: { detail: 'Database error' } } })
    })

    render(
      <MemoryRouter>
        <AuthProvider>
          <CartProvider>
            <Products />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Database error')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
    })
  })

  it('shows a clear API routing error if /api/products returns HTML instead of JSON', async () => {
    client.get.mockImplementation((url) => {
      if (url === '/products/categories') return Promise.resolve({ data: '<!doctype html><html></html>' })
      return Promise.resolve({ data: '<!doctype html><html></html>' })
    })

    render(
      <MemoryRouter>
        <AuthProvider>
          <CartProvider>
            <Products />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText(/API returned HTML instead of JSON/i)).toBeInTheDocument()
    })
  })
})
