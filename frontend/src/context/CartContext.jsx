import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import client from '../api/client'
import { useAuth } from './AuthContext'
import { getEffectivePrice } from '../utils/currency'
import toast from 'react-hot-toast'

const CartContext = createContext(null)
const GUEST_CART_KEY = 'sw_guest_cart'

function readGuestCart() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeGuestCart(items) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
  } catch {
    // ignore storage quota errors
  }
}

export function CartProvider({ children }) {
  const { isLoggedIn } = useAuth()
  const [items, setItems] = useState(() => (isLoggedIn ? [] : readGuestCart()))
  const [loading, setLoading] = useState(() => Boolean(isLoggedIn))

  const fetchCart = useCallback(async () => {
    if (!isLoggedIn) {
      setItems(readGuestCart())
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      // Merge any guest cart items into the authenticated server cart once on login
      const guestItems = readGuestCart()
      if (guestItems.length > 0) {
        for (const gi of guestItems) {
          try {
            await client.post('/cart', { product_id: gi.product_id, quantity: gi.quantity })
          } catch {
            // ignore out-of-stock or stale guest items during merge
          }
        }
        writeGuestCart([])
      }
      const { data } = await client.get('/cart')
      setItems(Array.isArray(data) ? data : [])
    } catch {
      // silently keep previous state
    } finally {
      setLoading(false)
    }
  }, [isLoggedIn])

  useEffect(() => {
    fetchCart()
  }, [fetchCart])

  const addToCart = useCallback(async (productId, quantity = 1, productSnapshot = null) => {
    if (!isLoggedIn) {
      let product = productSnapshot
      if (!product) {
        try {
          const { data } = await client.get(`/products/${productId}`)
          product = data
        } catch {
          toast.error('Could not load product details')
          return false
        }
      }
      const current = readGuestCart()
      const idx = current.findIndex((i) => i.product_id === productId)
      const next =
        idx >= 0
          ? current.map((i, k) => (k === idx ? { ...i, quantity: i.quantity + quantity } : i))
          : [...current, { id: `guest-${productId}`, product_id: productId, quantity, product }]
      writeGuestCart(next)
      setItems(next)
      toast.success('Added to cart!')
      return true
    }
    try {
      await client.post('/cart', { product_id: productId, quantity })
      await fetchCart()
      toast.success('Added to cart!')
      return true
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not add to cart')
      return false
    }
  }, [isLoggedIn, fetchCart])

  const updateQuantity = useCallback(async (itemId, quantity) => {
    if (!isLoggedIn) {
      const current = readGuestCart()
      const next =
        quantity <= 0
          ? current.filter((i) => i.id !== itemId)
          : current.map((i) => (i.id === itemId ? { ...i, quantity } : i))
      writeGuestCart(next)
      setItems(next)
      return
    }
    try {
      if (quantity <= 0) {
        await client.delete(`/cart/${itemId}`)
      } else {
        await client.put(`/cart/${itemId}`, { quantity })
      }
      await fetchCart()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update cart')
    }
  }, [isLoggedIn, fetchCart])

  const removeItem = useCallback(async (itemId) => {
    if (!isLoggedIn) {
      const next = readGuestCart().filter((i) => i.id !== itemId)
      writeGuestCart(next)
      setItems(next)
      toast.success('Item removed')
      return
    }
    try {
      await client.delete(`/cart/${itemId}`)
      await fetchCart()
      toast.success('Item removed')
    } catch {
      toast.error('Failed to remove item')
    }
  }, [isLoggedIn, fetchCart])

  const clearCart = useCallback(async () => {
    if (!isLoggedIn) {
      writeGuestCart([])
      setItems([])
      return
    }
    try {
      await client.delete('/cart')
      setItems([])
    } catch {}
  }, [isLoggedIn])

  const totalItems = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0)
  const totalPrice = items.reduce((sum, i) => sum + getEffectivePrice(i.product) * Number(i.quantity || 0), 0)

  return (
    <CartContext.Provider
      value={{
        items,
        loading,
        fetchCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
