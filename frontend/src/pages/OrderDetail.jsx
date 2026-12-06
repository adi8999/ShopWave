import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  CreditCard,
  MapPin,
  Package,
  Radio,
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
  getLifecycleStepIndex,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
} from '../utils/orderHelpers'
import './Orders.css'

const LIFECYCLE_STEPS = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
]

export default function OrderDetail() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const numericId = Number(id)
  const { status: liveStatus, paymentStatus: livePaymentStatus, connected } = useOrderTracking(
    Number.isFinite(numericId) && numericId > 0 ? numericId : null
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    client
      .get(`/orders/${id}`)
      .then(({ data }) => {
        if (!cancelled) setOrder(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.detail || 'Order not found.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <div className="loading-spinner page">
        <div className="spinner" />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="container page page-fade">
        <div className="empty-state">
          <Package size={64} style={{ margin: '0 auto 16px', color: 'var(--text-muted)' }} />
          <h3>Order not found</h3>
          <p>{error || 'You do not have access to this order or it does not exist.'}</p>
          <Link to="/orders" className="btn btn-primary" style={{ marginTop: 20 }}>
            Back to My Orders
          </Link>
        </div>
      </div>
    )
  }

  const effectiveStatus = liveStatus || order.status
  const effectivePaymentStatus = livePaymentStatus || order.payment_status
  const paymentMeta = getPaymentStatusMeta(effectivePaymentStatus, order.payment_method)
  const stepIndex = getLifecycleStepIndex(effectiveStatus)
  const estimatedDelivery = getEstimatedDeliveryRange(order.created_at, effectiveStatus)

  const codFee = Number(order.cod_fee || 0)
  const discount = Number(order.discount_amount || 0)
  const shipping = Number(order.shipping_amount || 0)
  const subtotal = Number(order.subtotal_amount || order.total_amount || 0)
  const tax = Number(order.tax_amount || 0)

  return (
    <div className="orders-page page page-fade">
      <div className="container" style={{ maxWidth: 960 }}>
        <Link to="/orders" className="order-back-link">
          <ArrowLeft size={16} /> Back to My Orders
        </Link>

        {/* Top Header Card */}
        <div className="card" style={{ padding: 24, marginBottom: 20 }}>
          <div className="order-detail-top">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: 22, fontWeight: 800 }}>Order #{order.id}</h1>
                <span className={`badge ${paymentMeta.badge}`}>{paymentMeta.label}</span>
                {connected && (
                  <span className="order-live-pill">
                    <Radio size={12} className="pulse-live" /> Live Tracking
                  </span>
                )}
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                Placed on {formatOrderDate(order.created_at, true)}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block' }}>
                Order Total
              </span>
              <span style={{ fontSize: 22, fontWeight: 800 }}>
                {formatPrice(order.total_amount)}
              </span>
            </div>
          </div>

          {/* Progress Tracker */}
          {stepIndex === -1 ? (
            <div className="order-cancelled-banner" style={{ marginTop: 20 }}>
              <XCircle size={18} />
              <span>
                This order has been <strong>{effectiveStatus}</strong>.
              </span>
            </div>
          ) : (
            <div className="order-tracker" aria-label="Order progress">
              {LIFECYCLE_STEPS.map((step, idx) => {
                const done = idx <= stepIndex
                return (
                  <div
                    key={step.key}
                    className={`order-tracker-step ${done ? 'done' : ''}`}
                  >
                    <div className="order-tracker-dot">
                      {done ? <CheckCircle size={15} /> : <Clock size={14} />}
                    </div>
                    <span className="order-tracker-label">{step.label}</span>
                  </div>
                )
              })}
            </div>
          )}

          <div className="order-delivery-note" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Truck size={16} />
              <span>
                Estimated Delivery: <strong>{estimatedDelivery}</strong>
              </span>
            </span>
            <Link to={`/orders/${order.id}/track`} className="btn btn-secondary btn-sm">
              Track My Order
            </Link>
          </div>
        </div>

        {/* Main Grid: Items + Sidebar */}
        <div className="order-detail-grid">
          <div className="card" style={{ padding: 24 }}>
            <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>
              Items ({(order.items || []).length})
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
                      wrapperStyle={{ width: 60, height: 60, borderRadius: 8, flexShrink: 0 }}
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
                <CreditCard size={15} /> Payment & Totals
              </h3>
              <p style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>
                {getPaymentMethodLabel(order.payment_method)}
              </p>
              <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className={`badge ${paymentMeta.badge}`}>{paymentMeta.label}</span>
              </div>
              {order.razorpay_order_id && (
                <p className="order-ref-mono" style={{ marginTop: 8 }}>
                  Order Ref: {order.razorpay_order_id}
                </p>
              )}
              {order.razorpay_payment_id && (
                <p className="order-ref-mono" style={{ marginTop: 2 }}>
                  Payment ID: {order.razorpay_payment_id}
                </p>
              )}

              <div className="order-breakdown" style={{ marginTop: 14 }}>
                <div className="order-breakdown-row">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                <div className="order-breakdown-row">
                  <span>Shipping</span>
                  <span style={{ color: shipping === 0 ? 'var(--success)' : undefined }}>
                    {shipping === 0 ? 'FREE' : formatPrice(shipping)}
                  </span>
                </div>
                <div className="order-breakdown-row">
                  <span>Tax</span>
                  <span>{formatPrice(tax)}</span>
                </div>
                {codFee > 0 && (
                  <div className="order-breakdown-row">
                    <span>COD Fee</span>
                    <span>{formatPrice(codFee)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="order-breakdown-row" style={{ color: 'var(--success)' }}>
                    <span>Discount</span>
                    <span>-{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="order-breakdown-row total">
                  <span>Total</span>
                  <span>{formatPrice(order.total_amount)}</span>
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 22 }}>
              <h3 className="order-side-heading">
                <MapPin size={15} /> Shipping Address
              </h3>
              <p style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>
                {order.shipping_name}
              </p>
              {order.shipping_phone && (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  +91 {order.shipping_phone}
                </p>
              )}
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                {order.shipping_address}
                <br />
                {[order.shipping_city, order.shipping_state].filter(Boolean).join(', ')}{' '}
                {order.shipping_zip}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
