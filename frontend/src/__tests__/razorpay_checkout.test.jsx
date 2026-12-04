import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import toast from 'react-hot-toast'
import client from '../api/client'
import { AuthProvider } from '../context/AuthContext'
import { CartProvider } from '../context/CartContext'
import Checkout from '../pages/Checkout'
import { resetRazorpayLoaderForTests } from '../utils/razorpay'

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

const SAMPLE_CART = [
  {
    id: 10,
    product_id: 1,
    quantity: 2,
    product: {
      id: 1,
      name: 'ANC Wireless Headphones',
      slug: 'anc-wireless-headphones',
      category: 'Electronics',
      price: '1200.00',
      discount_price: '1000.00',
      image_url: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp',
    },
  },
]

const SAVED_ADDR = {
  name: 'Aarav Sharma',
  phone: '9876543210',
  address: 'Flat 402, Green Park Residency',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400001',
}

const QUOTE_RAZORPAY = {
  payment_method: 'razorpay',
  subtotal: '2000.00',
  shipping: '0.00',
  tax: '160.00',
  cod_fee: '0.00',
  total: '2160.00',
  cod_available: true,
  cod_message: null,
  razorpay_enabled: true,
  can_checkout: true,
  lines: [],
  issues: [],
}

const CREATE_ORDER_RESPONSE = {
  order_id: 77,
  razorpay_order_id: 'order_RzpTest99',
  amount: 216000,
  currency: 'INR',
  key_id: 'rzp_test_public_only',
  subtotal: '2000.00',
  shipping: '0.00',
  tax: '160.00',
  total: '2160.00',
  customer_name: 'Aarav Sharma',
  customer_email: 'aarav@test.com',
  customer_phone: '9876543210',
}

describe('Checkout Razorpay Payment Flow', () => {
  let capturedOptions = null
  let eventHandlers = {}
  let openSpy = null

  beforeEach(() => {
    vi.clearAllMocks()
    resetRazorpayLoaderForTests()
    capturedOptions = null
    eventHandlers = {}
    openSpy = vi.fn()

    localStorage.clear()
    localStorage.setItem('sw_token', 'test-jwt')
    localStorage.setItem('sw_user', JSON.stringify({ id: 1, name: 'Aarav Sharma', email: 'aarav@test.com' }))

    window.Razorpay = function MockRazorpay(opts) {
      capturedOptions = opts
      this.open = openSpy
      this.on = (eventName, cb) => {
        eventHandlers[eventName] = cb
      }
    }

    client.get.mockImplementation((url) => {
      if (url === '/cart') return Promise.resolve({ data: SAMPLE_CART })
      if (url === '/orders/saved-address') return Promise.resolve({ data: SAVED_ADDR })
      if (url === '/orders/quote') return Promise.resolve({ data: QUOTE_RAZORPAY })
      return Promise.resolve({ data: [] })
    })
    client.delete.mockResolvedValue({ status: 204 })
  })

  afterEach(() => {
    delete window.Razorpay
  })

  function renderCheckout() {
    return render(
      <MemoryRouter initialEntries={['/checkout']}>
        <AuthProvider>
          <CartProvider>
            <Routes>
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/cart" element={<div>Cart Fallback</div>} />
              <Route path="/order-success/:id" element={<div>Orders Confirmation Target</div>} />
              <Route path="/orders" element={<div>Orders Confirmation Target</div>} />
            </Routes>
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    )
  }

  it('creates order, opens Razorpay modal with UPI/cards/netbanking/wallets, verifies signature, and clears cart', async () => {
    client.post.mockImplementation((url) => {
      if (url === '/payment/create-order') return Promise.resolve({ data: CREATE_ORDER_RESPONSE })
      if (url === '/payment/verify') {
        return Promise.resolve({
          data: {
            verified: true,
            order_id: 77,
            order_status: 'confirmed',
            payment_status: 'paid',
            razorpay_order_id: 'order_RzpTest99',
            razorpay_payment_id: 'pay_RzpDone123',
            total_amount: '2160.00',
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    renderCheckout()

    await waitFor(() => {
      expect(screen.getByText('Saved address loaded')).toBeInTheDocument()
      expect(screen.getByText('₹2,160')).toBeInTheDocument()
    })

    fireEvent.click(document.getElementById('place-order-btn'))

    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledTimes(1)
    })

    expect(client.post).toHaveBeenCalledWith(
      '/payment/create-order',
      expect.objectContaining({
        shipping_address: {
          name: 'Aarav Sharma',
          phone: '9876543210',
          address: 'Flat 402, Green Park Residency',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
        },
        idempotency_key: expect.stringMatching(/^idem_[A-Za-z0-9_\-]+$/),
      })
    )

    expect(capturedOptions).toMatchObject({
      key: 'rzp_test_public_only',
      amount: 216000,
      currency: 'INR',
      order_id: 'order_RzpTest99',
      method: { upi: true, card: true, netbanking: true, wallet: true },
      prefill: {
        name: 'Aarav Sharma',
        email: 'aarav@test.com',
        contact: '9876543210',
      },
    })

    // Cart must NOT be cleared before signature verification
    expect(client.delete).not.toHaveBeenCalled()

    await act(async () => {
      await capturedOptions.handler({
        razorpay_order_id: 'order_RzpTest99',
        razorpay_payment_id: 'pay_RzpDone123',
        razorpay_signature: 'sig_valid_hmac',
      })
    })

    expect(client.post).toHaveBeenCalledWith('/payment/verify', {
      order_id: 77,
      razorpay_order_id: 'order_RzpTest99',
      razorpay_payment_id: 'pay_RzpDone123',
      razorpay_signature: 'sig_valid_hmac',
    })

    await waitFor(() => {
      expect(client.delete).toHaveBeenCalledWith('/cart')
      expect(screen.getByText('Orders Confirmation Target')).toBeInTheDocument()
    })
  })

  it('keeps cart intact and offers Retry Payment when modal is dismissed', async () => {
    client.post.mockResolvedValueOnce({ data: CREATE_ORDER_RESPONSE })

    renderCheckout()
    await waitFor(() => expect(screen.getByText('Saved address loaded')).toBeInTheDocument())

    fireEvent.click(document.getElementById('place-order-btn'))
    await waitFor(() => expect(openSpy).toHaveBeenCalledTimes(1))

    act(() => {
      capturedOptions.modal.ondismiss()
    })

    await waitFor(() => {
      expect(screen.getByText(/Payment window closed/i)).toBeInTheDocument()
      expect(document.getElementById('place-order-btn').textContent).toContain('Retry Payment')
    })

    expect(client.post).toHaveBeenCalledTimes(1)
    expect(client.delete).not.toHaveBeenCalled()
  })

  it('surfaces Razorpay payment.failed error and keeps cart intact for retry', async () => {
    client.post.mockResolvedValueOnce({ data: CREATE_ORDER_RESPONSE })

    renderCheckout()
    await waitFor(() => expect(screen.getByText('Saved address loaded')).toBeInTheDocument())

    fireEvent.click(document.getElementById('place-order-btn'))
    await waitFor(() => expect(openSpy).toHaveBeenCalledTimes(1))

    act(() => {
      eventHandlers['payment.failed']({
        error: { description: 'Payment declined by bank' },
      })
    })

    await waitFor(() => {
      expect(screen.getByText('Payment declined by bank')).toBeInTheDocument()
      expect(toast.error).toHaveBeenCalledWith('Payment declined by bank')
      expect(document.getElementById('place-order-btn').textContent).toContain('Retry Payment')
    })
    expect(client.delete).not.toHaveBeenCalled()
  })

  it('surfaces /payment/verify error and does not clear cart when verification fails', async () => {
    client.post.mockImplementation((url) => {
      if (url === '/payment/create-order') return Promise.resolve({ data: CREATE_ORDER_RESPONSE })
      if (url === '/payment/verify') {
        return Promise.reject({
          response: { status: 400, data: { detail: 'Invalid Razorpay payment signature' } },
        })
      }
      return Promise.resolve({ data: {} })
    })

    renderCheckout()
    await waitFor(() => expect(screen.getByText('Saved address loaded')).toBeInTheDocument())

    fireEvent.click(document.getElementById('place-order-btn'))
    await waitFor(() => expect(openSpy).toHaveBeenCalledTimes(1))

    await act(async () => {
      await capturedOptions.handler({
        razorpay_order_id: 'order_RzpTest99',
        razorpay_payment_id: 'pay_Fake123',
        razorpay_signature: 'bad_sig',
      })
    })

    await waitFor(() => {
      expect(screen.getByText('Invalid Razorpay payment signature')).toBeInTheDocument()
      expect(toast.error).toHaveBeenCalledWith('Invalid Razorpay payment signature')
    })
    expect(client.delete).not.toHaveBeenCalled()
  })

  it('places Cash on Delivery order via POST /orders/cod without opening Razorpay and clears cart', async () => {
    const quoteCod = {
      ...QUOTE_RAZORPAY,
      payment_method: 'cod',
      cod_fee: '49.00',
      total: '2209.00',
    }
    client.get.mockImplementation((url, config) => {
      if (url === '/cart') return Promise.resolve({ data: SAMPLE_CART })
      if (url === '/orders/saved-address') return Promise.resolve({ data: SAVED_ADDR })
      if (url === '/orders/quote') {
        const pm = config?.params?.payment_method || 'razorpay'
        return Promise.resolve({ data: pm === 'cod' ? quoteCod : QUOTE_RAZORPAY })
      }
      return Promise.resolve({ data: [] })
    })
    client.post.mockResolvedValueOnce({
      data: {
        id: 88,
        order_id: 88,
        payment_method: 'cod',
        payment_status: 'pending',
        status: 'processing',
        order_status: 'confirmed',
        cod_fee: '49.00',
        total_amount: '2209.00',
      },
    })

    renderCheckout()
    await waitFor(() => expect(screen.getByText('Saved address loaded')).toBeInTheDocument())

    fireEvent.click(document.getElementById('payment-method-cod'))
    await waitFor(() => expect(screen.getByText('₹2,209')).toBeInTheDocument())

    fireEvent.click(document.getElementById('place-order-btn'))

    await waitFor(() => {
      expect(client.post).toHaveBeenCalledWith(
        '/orders/cod',
        expect.objectContaining({
          shipping_address: {
            name: 'Aarav Sharma',
            phone: '9876543210',
            address: 'Flat 402, Green Park Residency',
            city: 'Mumbai',
            state: 'Maharashtra',
            pincode: '400001',
          },
          idempotency_key: expect.stringMatching(/^idem_[A-Za-z0-9_\-]+$/),
        })
      )
      expect(client.delete).toHaveBeenCalledWith('/cart')
      expect(toast.success).toHaveBeenCalledWith('Cash on Delivery order placed!')
      expect(screen.getByText('Orders Confirmation Target')).toBeInTheDocument()
    })
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('keeps cart intact and shows error when POST /orders/cod fails', async () => {
    const quoteCod = {
      ...QUOTE_RAZORPAY,
      payment_method: 'cod',
      cod_fee: '49.00',
      total: '2209.00',
    }
    client.get.mockImplementation((url, config) => {
      if (url === '/cart') return Promise.resolve({ data: SAMPLE_CART })
      if (url === '/orders/saved-address') return Promise.resolve({ data: SAVED_ADDR })
      if (url === '/orders/quote') {
        const pm = config?.params?.payment_method || 'razorpay'
        return Promise.resolve({ data: pm === 'cod' ? quoteCod : QUOTE_RAZORPAY })
      }
      return Promise.resolve({ data: [] })
    })
    client.post.mockRejectedValueOnce({
      response: { status: 409, data: { detail: 'Insufficient stock for ANC Wireless Headphones' } },
    })

    renderCheckout()
    await waitFor(() => expect(screen.getByText('Saved address loaded')).toBeInTheDocument())

    fireEvent.click(document.getElementById('payment-method-cod'))
    await waitFor(() => expect(screen.getByText('₹2,209')).toBeInTheDocument())

    fireEvent.click(document.getElementById('place-order-btn'))

    await waitFor(() => {
      expect(screen.getByText('Insufficient stock for ANC Wireless Headphones')).toBeInTheDocument()
      expect(toast.error).toHaveBeenCalledWith('Insufficient stock for ANC Wireless Headphones')
    })
    expect(client.delete).not.toHaveBeenCalled()
  })
})
