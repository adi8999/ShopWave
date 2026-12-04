import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
  Package,
  CheckCircle,
  Truck,
  Clock,
  XCircle,
  ChevronDown,
  ChevronUp,
  Radio,
  ArrowRight,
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

const STATUS_CONFIG = {
  draft:            { icon: <Clock size={14} />, label: 'Draft',            badge: 'badge-warning' },
  awaiting_payment: { icon: <Clock size={14} />, label: 'Awaiting Payment', badge: 'badge-warning' },
  pending_payment:  { icon: <Clock size={14} />, label: 'Pending Payment',  badge: 'badge-warning' },
  paid:             { icon: <CheckCircle size={14} />, label: 'Paid',       badge: 'badge-success' },
  processing:       { icon: <Clock size={14} />, label: 'Processing',       badge: 'badge-warning' },
  shipped:          { icon: <Truck size={14} />, label: 'Shipped',          badge: 'badge-accent' },
  delivered:        { icon: <CheckCircle size={14} />, label: 'Delivered',  badge: 'badge-success' },
  cancelled:        { icon: <XCircle size={14} />, label: 'Cancelled',      badge: 'badge-danger' },
  refunded:         { icon: <XCircle size={14} />, label: 'Refunded',       badge: 'badge-danger' },
}

function OrderCard({ order, isHighlighted, isExpanded, onToggle }) {
  const { status: liveStatus, paymentStatus: livePayment, connected } = useOrderTracking(order.id)
  const currentStatus = liveStatus || order.status
  const currentPaymentStatus = livePayment || order.payment_status
  const statusCfg = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.processing
  const paymentMeta = getPaymentStatusMeta(currentPaymentStatus, order.payment_method)
  const methodShort = String(order.payment_method || 'razorpay').toLowerCase() === 'cod' ? 'COD' : 'Online'

  const codFee = Number(order.cod_fee || 0)
  const shipping = Number(order.shipping_amount || 0)
  const tax = Number(order.tax_amount || 0)
  const subtotal = Number(order.subtotal_amount || order.total_amount || 0)

  return (
    <div
      className={`order-card card ${isHighlighted ? 'highlighted' : ''}`}
      id={`order-${order.id}`}
    >
      <div className="order-header" onClick={onToggle}>
        <div className="order-header-left">
          <div className="order-id-badge">#{order.id}</div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <p className="order-date">{formatOrderDate(order.created_at)}</p>
              {connected && (
                <span
                  title="Real-time WebSocket connection active"
                  className="order-live-pill"
                >
                  <Radio size={12} className="pulse-live" /> Live
                </span>
              )}
            </div>
            <p className="order-items-count">
              {order.items.length} item{order.items.length !== 1 ? 's' : ''} &nbsp;·&nbsp; {methodShort} ({paymentMeta.label})
            </p>
          </div>
        </div>
        <div className="order-header-right">
          <span className={`badge ${statusCfg.badge}`}>
            {statusCfg.icon} {statusCfg.label}
          </span>
          <span className="order-total">{formatPrice(order.total_amount)}</span>
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Toggle order details">
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="order-details">
          <div className="divider" style={{ margin: '0 0 16px' }} />

          {/* Items */}
          <div className="order-items">
            {order.items.map((item) => {
              const itemName = item.product_name || item.product?.name || 'Ordered product'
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
                    width={56}
                    height={56}
                    className="order-item-img"
                    wrapperStyle={{ width: 56, height: 56, borderRadius: 8, flexShrink: 0 }}
                  />
                  <div className="order-item-info">
                    <p className="order-item-name">{itemName}</p>
                    <p className="order-item-meta">
                      ×{item.quantity} &nbsp;·&nbsp; {formatPrice(item.unit_price)} each
                    </p>
                  </div>
                  <span className="order-item-subtotal">
                    {formatPrice(item.quantity * Number(item.unit_price))}
                  </span>
                </Link>
              )
            })}
          </div>

          {/* Breakdown & Meta */}
          <div className="order-expanded-meta">
            <div className="order-shipping" style={{ flex: 1 }}>
              <p className="order-shipping-label">Shipping to</p>
              <p className="order-shipping-addr">
                {order.shipping_name} — {order.shipping_address}, {order.shipping_city}
                {order.shipping_state ? `, ${order.shipping_state}` : ''} {order.shipping_zip}
              </p>
              <p className="order-info-muted" style={{ marginTop: 6 }}>
                Payment: {getPaymentMethodLabel(order.payment_method)} · Est. Delivery:{' '}
                {getEstimatedDeliveryRange(order.created_at, currentStatus)}
              </p>
            </div>

            <div className="order-mini-summary">
              <div className="order-breakdown-row">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="order-breakdown-row">
                <span>Shipping</span>
                <span>{shipping === 0 ? 'FREE' : formatPrice(shipping)}</span>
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
              <div className="order-breakdown-row total">
                <span>Total</span>
                <span>{formatPrice(order.total_amount)}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
            <Link
              to={`/orders/${order.id}`}
              className="btn btn-secondary btn-sm"
              id={`view-order-${order.id}`}
            >
              View Order Details <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState({})
  const [searchParams] = useSearchParams()
  const successOrderId = searchParams.get('success')

  useEffect(() => {
    client
      .get('/orders/me')
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : []
        setOrders(list)
        if (list.length > 0) {
          setExpanded({ [list[0].id]: true })
        }
      })
      .finally(() => setLoading(false))
  }, [])

  const toggleExpand = (id) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))

  if (loading) {
    return (
      <div className="loading-spinner page">
        <div className="spinner" />
      </div>
    )
  }

  return (
    <div className="orders-page page page-fade">
      <div className="container">
        {successOrderId && (
          <div className="order-success-banner">
            <CheckCircle size={20} />
            <div>
              <p className="order-success-title">Order #{successOrderId} placed successfully!</p>
              <p className="order-success-sub">
                We'll start processing it right away. Real-time updates are enabled for this order.
              </p>
            </div>
          </div>
        )}

        <div className="section-header">
          <div>
            <h1 className="section-title">My Orders</h1>
            <p className="section-subtitle">
              {orders.length} order{orders.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="empty-state">
            <Package size={64} style={{ margin: '0 auto 16px', color: 'var(--text-muted)' }} />
            <h3>No orders yet</h3>
            <p>Your order history will appear here after you make your first purchase</p>
            <Link to="/products" className="btn btn-primary" style={{ marginTop: 20 }}>
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="orders-list">
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isHighlighted={String(order.id) === String(successOrderId)}
                isExpanded={Boolean(expanded[order.id])}
                onToggle={() => toggleExpand(order.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
