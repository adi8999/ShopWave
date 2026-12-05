import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import client from '../../api/client'
import ProductImage from '../../components/ProductImage'
import { formatPrice } from '../../utils/currency'
import './AdminOrders.css'

const TIMELINE_STEPS = ['placed', 'confirmed', 'shipped', 'delivered']

function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminOrderDetail() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [selectedStatus, setSelectedStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)
  const [statusFeedback, setStatusFeedback] = useState('')
  const [actionError, setActionError] = useState('')

  const [showRefundModal, setShowRefundModal] = useState(false)
  const [refundReason, setRefundReason] = useState('')
  const [refunding, setRefunding] = useState(false)

  const fetchOrder = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await client.get(`/api/admin/orders/${id}`)
      setOrder(data)
      const allowed = data?.allowed_next_statuses || []
      setSelectedStatus(allowed[0] || '')
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load order details')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchOrder()
  }, [fetchOrder])

  const handleStatusUpdate = async (e) => {
    e.preventDefault()
    if (!selectedStatus) return

    setSavingStatus(true)
    setActionError('')
    setStatusFeedback('')
    try {
      await client.patch(`/api/admin/orders/${id}/status`, {
        status: selectedStatus,
      })
      setStatusFeedback(`Order status updated to "${selectedStatus}".`)
      await fetchOrder()
    } catch (err) {
      setActionError(err?.response?.data?.detail || 'Failed to update order status')
    } finally {
      setSavingStatus(false)
    }
  }

  const handleConfirmRefund = async () => {
    setRefunding(true)
    setActionError('')
    setStatusFeedback('')
    try {
      const { data } = await client.post(`/api/admin/orders/${id}/refund`, {
        reason: refundReason.trim() || undefined,
      })
      setOrder(data)
      setSelectedStatus((data?.allowed_next_statuses || [])[0] || '')
      setShowRefundModal(false)
      setRefundReason('')
      setStatusFeedback('Razorpay refund issued and order marked as refunded.')
    } catch (err) {
      setActionError(err?.response?.data?.detail || 'Refund request failed')
    } finally {
      setRefunding(false)
    }
  }

  if (loading) {
    return (
      <div className="admin-orders-page" aria-busy="true" aria-label="Loading order details">
        <div className="admin-panel">
          <div className="admin-skeleton-bar" style={{ width: '40%', height: 22, marginBottom: 12 }} />
          <div className="admin-skeleton-bar" style={{ width: '75%', height: 14 }} />
        </div>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="admin-panel admin-state-box" role="alert">
        <h3>Unable to load order #{id}</h3>
        <p>{error || 'Order not found'}</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
          <Link to="/admin/orders" className="admin-btn">
            Back to Orders
          </Link>
          <button type="button" className="admin-btn admin-btn-primary" onClick={fetchOrder}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  const currentStatus = order.order_status || order.status
  const activeIndex = TIMELINE_STEPS.indexOf(currentStatus)
  const allowedNext = order.allowed_next_statuses || []

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <Link
            to="/admin/orders"
            className="admin-btn admin-btn-sm"
            style={{ marginBottom: '0.5rem' }}
          >
            <ArrowLeft size={14} />
            Back to Orders
          </Link>
          <h1 className="admin-orders-title">Order #{order.id}</h1>
          <p className="admin-orders-subtitle">
            Placed on {formatDateTime(order.created_at)} ·{' '}
            {order.customer_name || order.shipping_name || 'Guest'}
          </p>
        </div>

        <div className="admin-orders-toolbar">
          <span className={`admin-badge admin-badge-${order.payment_status}`}>
            Payment: {order.payment_status}
          </span>
          <span className={`admin-badge admin-badge-${currentStatus}`}>
            Status: {currentStatus}
          </span>
          {order.can_refund && (
            <button
              type="button"
              className="admin-btn admin-btn-danger"
              onClick={() => setShowRefundModal(true)}
            >
              <RotateCcw size={15} />
              Refund Razorpay Payment
            </button>
          )}
        </div>
      </div>

      {statusFeedback && (
        <div className="admin-panel" role="status" style={{ borderColor: 'rgba(16,185,129,0.5)' }}>
          {statusFeedback}
        </div>
      )}
      {actionError && (
        <div className="admin-panel" role="alert" style={{ borderColor: 'rgba(239,68,68,0.5)', color: 'var(--danger, #ef4444)' }}>
          {actionError}
        </div>
      )}

      <section className="admin-panel">
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1rem' }}>Fulfillment Status &amp; Timeline</h2>
        {currentStatus === 'cancelled' || currentStatus === 'refunded' ? (
          <p style={{ margin: '0.5rem 0', color: 'var(--danger, #ef4444)', fontWeight: 600 }}>
            Order is currently marked as &ldquo;{currentStatus}&rdquo;.
          </p>
        ) : (
          <div className="admin-timeline">
            {TIMELINE_STEPS.map((step, index) => {
              const isDone = activeIndex > index || currentStatus === 'delivered'
              const isActive = activeIndex === index && currentStatus !== 'delivered'
              return (
                <div
                  key={step}
                  className={`admin-timeline-step ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`}
                >
                  <span className="admin-timeline-step-label">{step}</span>
                  <span className="admin-timeline-step-state">
                    {isDone ? 'Completed' : isActive ? 'Current' : 'Pending'}
                  </span>
                </div>
              )
            })}
          </div>
        )}

        {allowedNext.length > 0 ? (
          <form className="admin-status-control" onSubmit={handleStatusUpdate}>
            <label htmlFor="order-status-select" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              Update Status:
            </label>
            <select
              id="order-status-select"
              className="admin-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              {allowedNext.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              disabled={savingStatus || !selectedStatus}
            >
              {savingStatus ? 'Updating...' : 'Update Status'}
            </button>
          </form>
        ) : (
          <p style={{ margin: '0.75rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            No further status transitions allowed from &ldquo;{currentStatus}&rdquo;.
          </p>
        )}
      </section>

      <div className="admin-order-detail-grid">
        <div className="admin-detail-col">
          <section className="admin-panel">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
              Order Items ({order.items?.length || 0})
            </h2>
            {(order.items || []).map((item) => (
              <div key={item.id} className="admin-detail-item">
                <div className="admin-detail-item-info">
                  <ProductImage
                    src={item.product_image || item.product?.image_url}
                    alt={item.product_name || item.product?.name || 'Product'}
                    className="admin-detail-item-thumb"
                  />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {item.product_name || item.product?.name || `Product #${item.product_id}`}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Qty: {item.quantity} × {formatPrice(item.unit_price)}
                    </div>
                  </div>
                </div>
                <div style={{ fontWeight: 700 }}>
                  {formatPrice(Number(item.unit_price) * Number(item.quantity))}
                </div>
              </div>
            ))}
          </section>

          <section className="admin-panel">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Activity Log</h2>
            {order.activity_log && order.activity_log.length > 0 ? (
              <ul className="admin-activity-list">
                {order.activity_log.map((entry) => (
                  <li key={entry.id} className="admin-activity-item">
                    <div className="admin-activity-meta">
                      <span>
                        <strong>{entry.admin_name || `Admin #${entry.admin_id}`}</strong> ·{' '}
                        {entry.action}
                      </span>
                      <span>{formatDateTime(entry.created_at)}</span>
                    </div>
                    {entry.details && <div>{entry.details}</div>}
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No admin status changes logged yet.
              </p>
            )}
          </section>
        </div>

        <div className="admin-detail-col">
          <section className="admin-panel">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Payment Details</h2>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Method</span>
                <span className="admin-kv-val">{(order.payment_method || 'razorpay').toUpperCase()}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Payment Status</span>
                <span className="admin-kv-val">{order.payment_status}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Razorpay Order ID</span>
                <span className="admin-kv-val">{order.razorpay_order_id || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Razorpay Payment ID</span>
                <span className="admin-kv-val">{order.razorpay_payment_id || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Subtotal</span>
                <span className="admin-kv-val">{formatPrice(order.subtotal_amount || 0)}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Shipping</span>
                <span className="admin-kv-val">{formatPrice(order.shipping_amount || 0)}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Tax</span>
                <span className="admin-kv-val">{formatPrice(order.tax_amount || 0)}</span>
              </div>
              <div className="admin-kv-row" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.5rem' }}>
                <span className="admin-kv-label" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  Total
                </span>
                <span className="admin-kv-val" style={{ fontWeight: 700 }}>
                  {formatPrice(order.total_amount)}
                </span>
              </div>
            </div>
          </section>

          <section className="admin-panel">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Shipping Address</h2>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Recipient</span>
                <span className="admin-kv-val">{order.shipping_name || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Email</span>
                <span className="admin-kv-val">{order.customer_email || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Phone</span>
                <span className="admin-kv-val">{order.shipping_phone || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Address</span>
                <span className="admin-kv-val">{order.shipping_address || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">City / State</span>
                <span className="admin-kv-val">
                  {[order.shipping_city, order.shipping_state].filter(Boolean).join(', ') || '—'}
                </span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">PIN Code</span>
                <span className="admin-kv-val">{order.shipping_zip || '—'}</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {showRefundModal && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="refund-modal-title">
          <div className="admin-modal">
            <h3 id="refund-modal-title">Confirm Razorpay Refund</h3>
            <p>
              This will issue a full refund of <strong>{formatPrice(order.total_amount)}</strong> via
              Razorpay for payment <code>{order.razorpay_payment_id}</code>, restore product stock,
              and mark order #{order.id} as refunded.
            </p>
            <input
              type="text"
              className="admin-input"
              aria-label="Refund reason (optional)"
              placeholder="Optional refund reason..."
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setShowRefundModal(false)}
                disabled={refunding}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                onClick={handleConfirmRefund}
                disabled={refunding}
              >
                {refunding ? 'Processing Refund...' : 'Confirm Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
