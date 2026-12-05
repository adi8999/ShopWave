import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import client from '../../api/client'
import { formatPrice } from '../../utils/currency'
import './AdminOrders.css'
import './AdminProducts.css'

const SEGMENT_BADGE_CLASS = {
  VIP: 'admin-badge-vip',
  Repeat: 'admin-badge-repeat',
  New: 'admin-badge-new',
  Inactive: 'admin-badge-inactive',
}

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

export default function AdminCustomerDetail() {
  const { id } = useParams()
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchCustomer = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await client.get(`/api/admin/customers/${id}`)
      setCustomer(data)
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load customer')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchCustomer()
  }, [fetchCustomer])

  if (loading) {
    return (
      <div className="admin-orders-page" aria-busy="true" aria-label="Loading customer">
        <div className="admin-panel">
          <div className="admin-skeleton-bar" style={{ width: '35%', height: 22, marginBottom: 12 }} />
          <div className="admin-skeleton-bar" style={{ width: '60%', height: 14 }} />
        </div>
      </div>
    )
  }

  if (error || !customer) {
    return (
      <div className="admin-panel admin-state-box" role="alert">
        <h3>Unable to load customer</h3>
        <p>{error || 'Customer not found'}</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
          <Link to="/admin/customers" className="admin-btn">
            Back to Customers
          </Link>
          <button type="button" className="admin-btn admin-btn-primary" onClick={fetchCustomer}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <Link
            to="/admin/customers"
            className="admin-btn admin-btn-sm"
            style={{ marginBottom: '0.5rem' }}
          >
            <ArrowLeft size={14} />
            Back to Customers
          </Link>
          <h1 className="admin-orders-title">{customer.name}</h1>
          <p className="admin-orders-subtitle">
            {customer.email} · Joined {formatDateTime(customer.joined_at)}
          </p>
        </div>

        <div className="admin-segment-list">
          {(customer.segments || []).map((seg) => (
            <span key={seg} className={`admin-badge ${SEGMENT_BADGE_CLASS[seg] || ''}`}>
              {seg}
            </span>
          ))}
        </div>
      </div>

      <section className="admin-panel">
        <div className="admin-kv-list" style={{ maxWidth: 420 }}>
          <div className="admin-kv-row">
            <span className="admin-kv-label">Total Orders</span>
            <span className="admin-kv-val">{customer.order_count}</span>
          </div>
          <div className="admin-kv-row">
            <span className="admin-kv-label">Total Lifetime Spend (Paid)</span>
            <span className="admin-kv-val" style={{ fontWeight: 700 }}>
              {formatPrice(customer.lifetime_value)}
            </span>
          </div>
          <div className="admin-kv-row">
            <span className="admin-kv-label">Last Order</span>
            <span className="admin-kv-val">{formatDateTime(customer.last_order_at)}</span>
          </div>
        </div>
      </section>

      <section className="admin-panel">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
          Order History ({customer.orders?.length || 0})
        </h2>
        {customer.orders && customer.orders.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {customer.orders.map((order) => (
                  <tr key={order.id}>
                    <td>#{order.id}</td>
                    <td>{formatDateTime(order.created_at)}</td>
                    <td>{order.item_count}</td>
                    <td style={{ fontWeight: 600 }}>{formatPrice(order.total_amount)}</td>
                    <td>
                      <span className={`admin-badge admin-badge-${order.payment_status}`}>
                        {(order.payment_method || 'razorpay').toUpperCase()} · {order.payment_status}
                      </span>
                    </td>
                    <td>
                      <span className={`admin-badge admin-badge-${order.order_status}`}>
                        {order.order_status}
                      </span>
                    </td>
                    <td>
                      <Link to={`/admin/orders/${order.id}`} className="admin-btn admin-btn-sm">
                        View Order
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            No orders placed by this customer yet.
          </p>
        )}
      </section>
    </div>
  )
}
