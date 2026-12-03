import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import { CartProvider } from '../context/CartContext'
import CategoryPage from '../pages/CategoryPage'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('CategoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('renders category banner, brand/subcategory filters, discounted product card, and supports filtering', async () => {
    client.get.mockImplementation((url) => {
      if (url === '/categories/electronics') {
        return Promise.resolve({
          data: {
            id: 1,
            name: 'Electronics',
            slug: 'electronics',
            image_url: 'https://picsum.photos/seed/cat-electronics/600/400',
            description: 'Audio & tech gadgets',
            product_count: 1,
            brands: ['Sony'],
            subcategories: ['Audio'],
          },
        })
      }
      if (url === '/products') {
        return Promise.resolve({
          data: {
            items: [
              {
                id: 1,
                name: 'Sony WH-1000XM5',
                slug: 'sony-wh-1000xm5',
                description: 'Wireless ANC headphones',
                price: '29990.00',
                discount_price: '24990.00',
                category: 'Electronics',
                brand: 'Sony',
                image_url: 'https://picsum.photos/seed/sony/600/600',
                stock: 10,
                rating: '4.80',
                review_count: 1200,
              },
            ],
            total: 1,
            page: 1,
            pages: 1,
            limit: 8,
          },
        })
      }
      return Promise.resolve({ data: [] })
    })

    render(
      <MemoryRouter initialEntries={['/category/electronics']}>
        <AuthProvider>
          <CartProvider>
            <Routes>
              <Route path="/category/:slug" element={<CategoryPage />} />
            </Routes>
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Electronics' })).toBeInTheDocument()
      expect(screen.getByText('Sony WH-1000XM5')).toBeInTheDocument()
      expect(screen.getByText('17% OFF')).toBeInTheDocument()
      expect(screen.getByText('₹24,990')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Sony' }))
    await waitFor(() => {
      expect(client.get).toHaveBeenCalledWith(
        '/products',
        expect.objectContaining({
          params: expect.objectContaining({ category: 'electronics', brand: 'Sony' }),
        })
      )
    })
  })
})
