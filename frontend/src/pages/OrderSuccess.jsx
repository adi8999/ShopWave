import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Truck,
  CreditCard,
  MapPin,
  Package,
  ShoppingBag,
  ArrowRight,
  Mail,
} from 'lucide-react'
import client from '../api/client'
import ProductImage from '../components/ProductImage'
import { formatPrice } from '../utils/currency'
import {
  formatOrderDate,
  getEstimatedDeliveryRange,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
} from '../utils/orderHelpers'
import './Orders.css'

export default function OrderSuccess() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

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
          setError(err.response?.data?.detail || 'Order could not be found.')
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
          <Package size={56} style={{ margin: '0 auto 16px', color: 'var(--text-muted)' }} />
          <h3>Order not found</h3>
          <p>{error || 'We could not load this order.'}</p>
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

  const paymentMeta = getPaymentStatusMeta(order.payment_status, order.payment_method)
  const estimatedDelivery = getEstimatedDeliveryRange(order.created_at, order.status)
  const isCod = String(order.payment_method || '').toLowerCase() === 'cod'
  const codFee = Number(order.cod_fee || 0)
  const discount = Number(order.discount_amount || 0)
  const shipping = Number(order.shipping_amount || 0)
  const subtotal = Number(order.subtotal_amount || order.total_amount || 0)
  const tax = Number(order.tax_amount || 0)

  return (
    <div className="orders-page page page-fade">
      <div className="container" style={{ maxWidth: 920 }}>
        {/* Congratulations Hero with Animated Checkmark */}
        <div className="order-confirm-hero card">
          <div className="order-confirm-icon" aria-hidden="true">
            <svg className="order-check-svg" viewBox="0 0 52 52">
              <circle className="order-check-circle" cx="26" cy="26" r="24" fill="none" />
              <path className="order-check-tick" fill="none" d="M15 27l7 7 15-15" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="badge badge-success">
                Order #{order.id} · {(order.order_status || 'confirmed').toUpperCase()}
              </span>
              <span className="order-ref-mono">CONGRATULATIONS</span>
            </div>
            <h1 className="order-confirm-heading">
              {isCod ? 'Order Placed Successfully!' : 'Payment Successful — Order Confirmed!'}
            </h1>
            <p className="order-confirm-sub">
              Thank you for shopping with ShopWave. Placed on {formatOrderDate(order.created_at, true)}.
              {order.customer_email && (
                <>
                  {' '}
                  <Mail size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} /> Confirmation
                  sent to <strong>{order.customer_email}</strong>.
                </>
              )}
            </p>
          </div>
        </div>

        {/* 3-Card Status & Delivery Strip */}
        <div className="order-info-grid">
          <div className="order-info-card card">
            <div className="order-info-label">
              <CreditCard size={14} /> Payment
            </div>
            <p className="order-info-value">{getPaymentMethodLabel(order.payment_method)}</p>
            <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className={`badge ${paymentMeta.badge}`}>{paymentMeta.label}</span>
              {order.razorpay_payment_id && (
                <span className="order-ref-mono">Ref: {order.razorpay_payment_id}</span>
              )}
            </div>
          </div>

          <div className="order-info-card card">
            <div className="order-info-label">
              <Truck size={14} /> Estimated Delivery
            </div>
            <p className="order-info-value">{estimatedDelivery}</p>
            <p className="order-info-muted">Standard tracked courier delivery</p>
          </div>

          <div className="order-info-card card">
            <div className="order-info-label">
              <MapPin size={14} /> Delivering To
            </div>
            <p className="order-info-value">{order.shipping_name}</p>
            <p className="order-info-muted">
              {[order.shipping_address, order.shipping_city, order.shipping_state, order.shipping_zip]
                .filter(Boolean)
                .join(', ')}
              {order.shipping_phone ? ` · ${order.shipping_phone}` : ''}
            </p>
          </div>
        </div>

        {/* Order Items & Breakdown */}
        <div className="card" style={{ padding: 24, marginTop: 20 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 400, marginBottom: 16 }}>
            Order Summary
          </h2>

          <div className="order-items">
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
                    width={56}
                    height={56}
                    className="order-item-img"
                    wrapperStyle={{ width: 56, height: 56, flexShrink: 0 }}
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

          <div className="order-breakdown">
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
                <span>COD Handling Fee</span>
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
              <span>{order.payment_status === 'paid' ? 'Total Paid' : 'Total Payable'}</span>
              <span>{formatPrice(order.total_amount)}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="order-confirm-actions">
          <Link to={`/orders/${order.id}/track`} className="btn btn-primary" id="track-my-order-btn">
            <Truck size={15} /> Track My Order
          </Link>
          <Link to={`/orders/${order.id}`} className="btn btn-secondary" id="view-order-detail-btn">
            View Order Details <ArrowRight size={15} />
          </Link>
          <Link to="/products" className="btn btn-ghost" id="continue-shopping-btn">
            <ShoppingBag size={15} /> Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  )
}
