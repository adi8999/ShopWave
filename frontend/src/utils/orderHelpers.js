export function formatOrderDate(dt, includeTime = false) {
  if (!dt) return '—'
  const date = new Date(dt)
  if (Number.isNaN(date.getTime())) return '—'
  if (includeTime) {
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function getEstimatedDeliveryRange(createdAt, status) {
  if (status === 'delivered') return 'Delivered'
  if (status === 'cancelled' || status === 'refunded') return 'Cancelled'

  const base = createdAt ? new Date(createdAt) : new Date()
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base

  const start = new Date(safeBase)
  start.setDate(start.getDate() + 3)

  const end = new Date(safeBase)
  end.setDate(end.getDate() + 5)

  const fmt = (d) =>
    d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })

  return `${fmt(start)} – ${fmt(end)} (3–5 days)`
}

export function getPaymentMethodLabel(method) {
  const normalized = String(method || 'razorpay').toLowerCase()
  if (normalized === 'cod') return 'Cash on Delivery'
  if (normalized === 'stripe') return 'Card (Stripe)'
  return 'Razorpay (UPI / Card / Netbanking)'
}

export function getPaymentStatusMeta(paymentStatus, paymentMethod) {
  const status = String(paymentStatus || 'pending').toLowerCase()
  const method = String(paymentMethod || 'razorpay').toLowerCase()

  if (status === 'paid') {
    return { label: 'Paid', badge: 'badge-success' }
  }
  if (status === 'failed') {
    return { label: 'Payment Failed', badge: 'badge-danger' }
  }
  if (status === 'refunded') {
    return { label: 'Refunded', badge: 'badge-danger' }
  }
  if (method === 'cod') {
    return { label: 'Pay on Delivery', badge: 'badge-warning' }
  }
  return { label: 'Payment Pending', badge: 'badge-warning' }
}

export function getLifecycleStepIndex(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'cancelled' || s === 'refunded') return -1
  if (s === 'delivered') return 3
  if (s === 'shipped') return 2
  if (s === 'paid' || s === 'processing' || s === 'confirmed') return 1
  return 0
}
