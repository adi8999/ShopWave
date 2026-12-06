import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Package,
  Radio,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react'
import client from '../api/client'
import { useOrderTracking } from '../hooks/useOrderTracking'
import ProductImage from '../components/ProductImage'
import { formatPrice } from '../utils/currency'
import {
  formatOrderDate,
  getEstimatedDeliveryRange,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
} from '../utils/orderHelpers'
import './Orders.css'

const FALLBACK_STAGES = [
  { key: 'order_placed', label: 'Order Placed', description: 'Your order has been recorded.' },
  { key: 'order_confirmed', label: 'Order Confirmed', description: 'Order verified and accepted.' },
  { key: 'processing', label: 'Processing', description: 'Items are being prepared and packed.' },
  { key: 'shipped', label: 'Shipped', description: 'Handed over to our courier partner.' },
  { key: 'out_for_delivery', label: 'Out for Delivery', description: 'Courier is en route to your shipping address.' },
  { key: 'delivered', label: 'Delivered', description: 'Order delivered and confirmed.' },
]

function buildFallbackTracking(order) {
  const status = String(order.status || 'awaiting_payment').toLowerCase()
  const isCancelled = status === 'cancelled' || status === 'refunded'
  const doneMap = {
    order_placed: true,
    order_confirmed: ['paid', 'processing', 'shipped', 'delivered'].includes(status),
    processing: ['processing', 'shipped', 'delivered'].includes(status),
    shipped: ['shipped', 'delivered'].includes(status),
    out_for_delivery: status === 'delivered',
    delivered: status === 'delivered',
  }

  let foundCurrent = false
  let currentLabel = 'Order Placed'
  const milestones = FALLBACK_STAGES.map((stage) => {
    const done = doneMap[stage.key]
    let state = 'pending'
    if (isCancelled) {
      state = done ? 'completed' : 'cancelled'
    } else if (done) {
      state = 'completed'
      currentLabel = stage.label
    } else if (!foundCurrent) {
      state = 'current'
      foundCurrent = true
    }
    const ts =
      stage.key === 'order_placed'
        ? order.created_at
        : stage.key === 'order_confirmed'
          ? order.paid_at || order.created_at
          : order.updated_at || order.created_at
    return {
      ...stage,
      state,
      timestamp: done ? ts : null,
    }
  })

  return {
    order,
    current_status: order.order_status || status,
    current_stage_label: isCancelled ? status : currentLabel,
    is_cancelled: isCancelled,
    milestones,
  }
}

export default function OrderTracking() {
  const { id } = useParams()
  const [tracking, setTracking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const numericId = Number(id)
  const { status: liveStatus, paymentStatus: livePaymentStatus, connected } = useOrderTracking(
    Number.isFinite(numericId) && numericId > 0 ? numericId : null
  )

  const loadTracking = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await client.get(`/orders/${id}/tracking`)
      if (data && Array.isArray(data.milestones) && data.order) {
        setTracking(data)
      } else {
        setTracking(buildFallbackTracking(data))
      }
    } catch (err) {
      if (err?.response?.status === 404 && !err?.response?.data?.detail?.includes('Order')) {
        try {
          const { data: orderData } = await client.get(`/orders/${id}`)
          setTracking(buildFallbackTracking(orderData))
          return
        } catch (innerErr) {
          setError(innerErr.response?.data?.detail || 'Order not found.')
        }
      } else {
        setError(err.response?.data?.detail || 'Unable to load order tracking.')
      }
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadTracking()
  }, [loadTracking])

  // Re-fetch real persisted milestones whenever WebSocket pushes a status change
  useEffect(() => {
    if (liveStatus || livePaymentStatus) {
      loadTracking()
    }
  }, [liveStatus, livePaymentStatus, loadTracking])

  if (loading) {
    return (
      <div className="loading-spinner page">
        <div className="spinner" />
      </div>
    )
  }

  if (error || !tracking?.order) {
    return (
      <div className="container page page-fade">
        <div className="empty-state">
          <Package size={56} style={{ margin: '0 auto 16px', color: 'var(--text-muted)' }} />
          <h3>Order not found</h3>
          <p>{error || 'We could not load tracking for this order.'}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
            <Link to="/orders" className="btn btn-primary">
              My Orders
            </Link>
            <Link to="/products" className="btn btn-secondary">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const { order, milestones, is_cancelled: isCancelled, current_stage_label: stageLabel } = tracking
  const effectiveStatus = liveStatus || order.status
  const effectivePaymentStatus = livePaymentStatus || order.payment_status
  const paymentMeta = getPaymentStatusMeta(effectivePaymentStatus, order.payment_method)
  const estimatedDelivery = getEstimatedDeliveryRange(order.created_at, effectiveStatus)

  return (
    <div className="orders-page page page-fade">
      <div className="container" style={{ maxWidth: 960 }}>
        <div className="tracking-top-nav">
          <Link to={`/orders/${order.id}`} className="order-back-link" style={{ marginBottom: 0 }}>
            <ArrowLeft size={15} /> Back to Order #{order.id}
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadTracking}
            id="refresh-tracking-btn"
          >
            <RefreshCw size={13} /> Refresh Status
          </button>
        </div>

        {/* Tracking Header */}
        <div className="card" style={{ padding: 28, marginBottom: 24 }}>
          <div className="order-detail-top">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 32, fontWeight: 400 }}>
                  Track Order #{order.id}
                </h1>
                <span className={`badge ${isCancelled ? 'badge-warning' : 'badge-success'}`}>
                  {stageLabel}
                </span>
                {connected && (
                  <span className="order-live-pill">
                    <Radio size={12} className="pulse-live" /> Live Tracking
                  </span>
                )}
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6 }}>
                Placed on {formatOrderDate(order.created_at, true)} · Estimated Delivery:{' '}
                <strong>{estimatedDelivery}</strong>
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', display: 'block' }}>
                Order Total
              </span>
              <span style={{ fontSize: 22, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                {formatPrice(order.total_amount)}
              </span>
            </div>
          </div>

          {isCancelled && (
            <div className="order-cancelled-banner" style={{ marginTop: 20 }}>
              <XCircle size={18} />
              <span>
                This order is marked as <strong>{effectiveStatus}</strong>. Milestones prior to cancellation remain recorded below.
              </span>
            </div>
          )}

          {/* 6-Milestone Vertical Timeline */}
          <ol className="tracking-timeline" aria-label="Order tracking milestones">
            {milestones.map((step, index) => {
              const isCompleted = step.state === 'completed'
              const isCurrent = step.state === 'current'
              const isStepCancelled = step.state === 'cancelled'
              return (
                <li
                  key={step.key}
                  className={`tracking-step is-${step.state}`}
                  data-testid={`tracking-step-${step.key}`}
                >
                  <div className="tracking-step-rail">
                    <span className="tracking-step-node" aria-hidden="true">
                      {isCompleted ? (
                        <CheckCircle2 size={16} />
                      ) : isStepCancelled ? (
                        <XCircle size={15} />
                      ) : (
                        <Clock size={14} />
                      )}
                    </span>
                    {index < milestones.length - 1 && <span className="tracking-step-line" />}
                  </div>

                  <div className="tracking-step-content">
                    <div className="tracking-step-header">
                      <span className="tracking-step-label">{step.label}</span>
                      <span className="tracking-step-time">
                        {isCompleted && step.timestamp
                          ? formatOrderDate(step.timestamp, true)
                          : isCurrent
                            ? 'In Progress'
                            : isStepCancelled
                              ? 'Halted'
                              : 'Pending'}
                      </span>
                    </div>
                    <p className="tracking-step-desc">{step.description}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>

        {/* Ordered Products & Delivery Details */}
        <div className="order-detail-grid">
          <div className="card" style={{ padding: 24 }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 400, marginBottom: 16 }}>
              Ordered Products ({(order.items || []).length})
            </h2>
            <div className="order-items" style={{ marginBottom: 0 }}>
              {(order.items || []).map((item) => {
                const itemName = item.product_name || item.product?.name || `Product #${item.product_id}`
                const itemImage = item.product_image || item.product?.image_url
                return (
                  <Link
                    key={item.id}
                    to={`/products/${item.product_id}`}
                    className="order-item"
                  >
                    <ProductImage
                      src={itemImage}
                      alt={itemName}
                      width={60}
                      height={60}
                      className="order-item-img"
                      wrapperStyle={{ width: 60, height: 60, flexShrink: 0 }}
                    />
                    <div className="order-item-info">
                      <p className="order-item-name">{itemName}</p>
                      <p className="order-item-meta">
                        Qty: {item.quantity} &nbsp;·&nbsp; {formatPrice(item.unit_price)} each
                      </p>
                    </div>
                    <span className="order-item-subtotal">
                      {formatPrice(item.quantity * Number(item.unit_price))}
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ padding: 22 }}>
              <h3 className="order-side-heading">
                <MapPin size={14} /> Delivery Details
              </h3>
              <p style={{ fontSize: 14, fontWeight: 600, marginTop: 10 }}>
                {order.shipping_name}
              </p>
              {order.shipping_phone && (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                  +91 {order.shipping_phone}
                </p>
              )}
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.55 }}>
                {order.shipping_address}
                <br />
                {[order.shipping_city, order.shipping_state].filter(Boolean).join(', ')}{' '}
                {order.shipping_zip}
              </p>
            </div>

            <div className="card" style={{ padding: 22 }}>
              <h3 className="order-side-heading">
                <CreditCard size={14} /> Payment Status
              </h3>
              <p style={{ fontSize: 14, fontWeight: 600, marginTop: 10 }}>
                {getPaymentMethodLabel(order.payment_method)}
              </p>
              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className={`badge ${paymentMeta.badge}`}>{paymentMeta.label}</span>
                {order.razorpay_payment_id && (
                  <span className="order-ref-mono">Ref: {order.razorpay_payment_id}</span>
                )}
              </div>
            </div>

            <Link to="/products" className="btn btn-primary btn-full" id="tracking-continue-shopping-btn">
              <ShoppingBag size={15} /> Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
