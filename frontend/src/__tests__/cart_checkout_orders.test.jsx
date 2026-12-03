import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import toast from 'react-hot-toast'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import { CartProvider } from '../context/CartContext'
import Cart from '../pages/Cart'
import Checkout from '../pages/Checkout'
import Orders from '../pages/Orders'
import ProductCard from '../components/ProductCard'
import Navbar from '../components/Navbar'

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

vi.mock('../hooks/useOrderTracking', () => ({
  useOrderTracking: () => ({
    status: null,
    paymentStatus: null,
    connected: false,
    lastUpdate: null,
  }),
}))

vi.mock('@stripe/stripe-js', () => ({
  loadStripe: vi.fn(() => Promise.resolve(null)),
}))

vi.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }) => <div>{children}</div>,
  CardElement: () => <div data-testid="card-element" />,
  useStripe: () => null,
  useElements: () => null,
}))

const SAMPLE_CART = [
  {
    id: 10,
    product_id: 1,
    quantity: 2,
    product: {
      id: 1,
      name: 'Wireless Headphones',
      slug: 'wireless-headphones',
      category: 'Electronics',
      price: '1200.00',
      discount_price: '1000.00', // Effective price ₹1,000 × 2 = ₹2,000 (>= ₹999 -> FREE shipping, 8% tax ₹160, total ₹2,160)
      image_url: 'https://picsum.photos/seed/hp/300/300',
    },
  },
]

describe('Cart, Checkout, and Orders Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('sw_token', 'test-jwt')
    localStorage.setItem('sw_user', JSON.stringify({ id: 1, name: 'Alice', email: 'alice@test.com' }))
  })

  it('renders Cart totals using discount_price in INR and supports quantity update', async () => {
    client.get.mockResolvedValue({ data: SAMPLE_CART })
    client.put.mockResolvedValue({ data: { ...SAMPLE_CART[0], quantity: 3 } })

    render(
      <MemoryRouter initialEntries={['/cart']}>
        <AuthProvider>
          <CartProvider>
            <Cart />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Wireless Headphones')).toBeInTheDocument()
      expect(screen.getByText('FREE')).toBeInTheDocument()
      expect(screen.getByText('₹160')).toBeInTheDocument()
      expect(screen.getByText('₹2,160')).toBeInTheDocument()
    })

    fireEvent.click(document.getElementById('increase-qty-10'))
    await waitFor(() => {
      expect(client.put).toHaveBeenCalledWith('/cart/10', { quantity: 3 })
    })
  })

  it('surfaces backend checkout errors (e.g. 409 stock conflict)', async () => {
    client.get.mockResolvedValue({ data: SAMPLE_CART })
    client.post.mockRejectedValueOnce({
      response: { data: { detail: 'Insufficient stock for Wireless Headphones' } },
    })

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <AuthProvider>
          <CartProvider>
            <Checkout />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => expect(screen.getByText('Shipping Information')).toBeInTheDocument())

    fireEvent.change(document.getElementById('shipping-name'), { target: { value: 'Alice' } })
    fireEvent.change(document.getElementById('shipping-address'), { target: { value: '123 Main St' } })
    fireEvent.change(document.getElementById('shipping-city'), { target: { value: 'Mumbai' } })
    fireEvent.change(document.getElementById('shipping-zip'), { target: { value: '400001' } })
    fireEvent.click(document.getElementById('place-order-btn'))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Insufficient stock for Wireless Headphones')
    })
  })

  it('renders Orders list with INR amounts and status badges', async () => {
    client.get.mockResolvedValueOnce({
      data: [
        {
          id: 42,
          status: 'awaiting_payment',
          payment_status: 'pending',
          total_amount: '2160.00',
          created_at: '2026-11-26T10:00:00Z',
          shipping_name: 'Alice',
          shipping_address: '123 Main St',
          shipping_city: 'Mumbai',
          shipping_zip: '400001',
          items: [
            {
              id: 1,
              product_id: 1,
              quantity: 2,
              unit_price: '1000.00',
              product: { name: 'Wireless Headphones', image_url: 'https://picsum.photos/seed/hp/300/300' },
            },
          ],
        },
      ],
    })

    render(
      <MemoryRouter initialEntries={['/orders?success=42']}>
        <AuthProvider>
          <Orders />
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Order #42 placed successfully!')).toBeInTheDocument()
      expect(screen.getByText('Awaiting Payment')).toBeInTheDocument()
      expect(screen.getAllByText('₹2,160').length).toBeGreaterThan(0)
      expect(screen.getByText(/Alice — 123 Main St/)).toBeInTheDocument()
    })
  })

  it('adds item to guest cart from ProductCard, updates Navbar badge, persists in localStorage, and supports removal', async () => {
    localStorage.clear()
    client.get.mockResolvedValue({ data: [] })

    const prod = {
      id: 7,
      name: 'Guest Lamp',
      slug: 'guest-lamp',
      category: 'Home & Kitchen',
      price: '800.00',
      discount_price: '600.00',
      image_url: 'https://picsum.photos/seed/lamp/300/300',
      stock: 5,
      rating: '4.5',
      review_count: 10,
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <CartProvider>
            <Navbar />
            <ProductCard product={prod} />
            <Cart />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    fireEvent.click(document.getElementById('add-to-cart-7'))

    await waitFor(() => {
      expect(screen.getByText('Sign In to Checkout')).toBeInTheDocument()
      expect(document.querySelector('.cart-badge')?.textContent).toBe('1')
    })

    fireEvent.click(document.getElementById('increase-qty-guest-7'))
    await waitFor(() => {
      expect(screen.getByText('FREE')).toBeInTheDocument() // ₹1,200 >= ₹999 free shipping
      expect(document.querySelector('.cart-badge')?.textContent).toBe('2')
    })
    const saved = JSON.parse(localStorage.getItem('sw_guest_cart'))
    expect(saved[0].quantity).toBe(2)

    fireEvent.click(document.getElementById('remove-item-guest-7'))
    await waitFor(() => {
      expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    })
  })
})
