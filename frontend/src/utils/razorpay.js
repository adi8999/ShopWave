/**
 * frontend/src/utils/razorpay.js
 * SSR-safe Razorpay Checkout script loader, idempotency key generator, and
 * modal launcher configured for UPI, cards, netbanking, and wallets.
 */

export const RAZORPAY_CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

let scriptPromise = null

export function resetRazorpayLoaderForTests() {
  scriptPromise = null
}

export function generateIdempotencyKey() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return `idem_${globalThis.crypto.randomUUID().replace(/-/g, '')}`
  }
  const ts = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 12)
  return `idem_${ts}_${rand}`
}

export function loadRazorpayScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false)
  }
  if (typeof window.Razorpay === 'function') {
    return Promise.resolve(true)
  }
  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_CHECKOUT_SRC}"]`)
    if (existing) {
      if (typeof window.Razorpay === 'function') {
        resolve(true)
        return
      }
      existing.addEventListener('load', () => resolve(true), { once: true })
      existing.addEventListener(
        'error',
        () => {
          scriptPromise = null
          resolve(false)
        },
        { once: true }
      )
      return
    }

    const script = document.createElement('script')
    script.src = RAZORPAY_CHECKOUT_SRC
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => {
      scriptPromise = null
      resolve(false)
    }
    document.body.appendChild(script)
  })

  return scriptPromise
}

export function openRazorpayCheckout(orderData, { onSuccess, onFailure, onDismiss } = {}) {
  const key = orderData?.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || ''
  if (!key || typeof window === 'undefined' || typeof window.Razorpay !== 'function') {
    throw new Error('Razorpay Checkout SDK is not available.')
  }

  const options = {
    key,
    amount: orderData.amount,
    currency: orderData.currency || 'INR',
    name: 'ShopWave',
    description: `Order #${orderData.order_id}`,
    order_id: orderData.razorpay_order_id,
    prefill: {
      name: orderData.customer_name || '',
      email: orderData.customer_email || '',
      contact: orderData.customer_phone || '',
    },
    notes: {
      shopwave_order_id: String(orderData.order_id),
    },
    method: {
      upi: true,
      card: true,
      netbanking: true,
      wallet: true,
    },
    theme: {
      color: '#141413',
    },
    modal: {
      confirm_close: true,
      ondismiss: () => {
        onDismiss?.()
      },
    },
    handler: (response) => {
      onSuccess?.(response)
    },
  }

  const rzp = new window.Razorpay(options)
  if (typeof rzp.on === 'function') {
    rzp.on('payment.failed', (resp) => {
      onFailure?.(resp?.error || resp)
    })
  }
  rzp.open()
  return rzp
}
