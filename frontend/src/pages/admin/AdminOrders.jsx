import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Search, ArrowUpDown } from 'lucide-react'
import client from '../../api/client'
import { useAdminDateRange } from '../../context/AdminDateRangeContext'
import { formatPrice } from '../../utils/currency'
import './AdminOrders.css'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'placed', label: 'Placed' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
]

const PAYMENT_METHOD_OPTIONS = [
  { value: 'all', label: 'All Methods' },
  { value: 'razorpay', label: 'Razorpay' },
  { value: 'cod', label: 'COD' },
]

const PAYMENT_STATUS_OPTIONS = [
  { value: 'all', label: 'All Payment Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
]

const QUICK_ACTION_LABELS = {
  confirmed: 'Confirm',
  shipped: 'Ship',
  delivered: 'Deliver',
}

function formatOrderDate(iso) {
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

export default function AdminOrders() {
  const { queryParams, displayRange } = useAdminDateRange()

  const [orders, setOrders] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [limit] = useState(20)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [paymentMethod, setPaymentMethod] = useState('all')
  const [paymentStatus, setPaymentStatus] = useState('all')
  const [sortBy, setSortBy] = useState('date')
  const [sortDir, setSortDir] = useState('desc')
  const [useTopDateRange, setUseTopDateRange] = useState(true)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const dateParams = useTopDateRange
        ? queryParams
        : { preset: 'all' }

      const params = {
        ...dateParams,
        status: statusFilter,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        limit,
      }
      if (search) {
        params.search = search
      }

      const { data } = await client.get('/api/admin/orders', { params })
      setOrders(Array.isArray(data?.items) ? data.items : [])
      setTotal(Number(data?.total || 0))
      setPages(Math.max(1, Number(data?.pages || 1)))
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load orders')
    } finally {
      setLoading(false)
    }
  }, [
    useTopDateRange,
    queryParams,
    statusFilter,
    paymentMethod,
    paymentStatus,
    sortBy,
    sortDir,
    page,
    limit,
    search,
  ])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const handleSortToggle = (column) => {
    setPage(1)
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(column)
      setSortDir('desc')
    }
  }

  const handleQuickAdvance = async (order) => {
    const nextForward = (order.allowed_next_statuses || []).find(
      (s) => s !== 'cancelled'
    )
    if (!nextForward) return

    setUpdatingId(order.id)
    setActionError('')
    try {
      await client.patch(`/api/admin/orders/${order.id}/status`, {
        status: nextForward,
      })
      await fetchOrders()
    } catch (err) {
      setActionError(err?.response?.data?.detail || 'Could not update order status')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <h1 className="admin-orders-title">Orders Management</h1>
          <p className="admin-orders-subtitle">
            {useTopDateRange
              ? `Filtered by top date range (${displayRange})`
              : 'Showing orders across all dates'}{' '}
            · {total} total
          </p>
        </div>

        <div className="admin-orders-toolbar">
          <button
            type="button"
            className="admin-btn"
            onClick={() => {
              setUseTopDateRange((prev) => !prev)
              setPage(1)
            }}
          >
            {useTopDateRange ? 'Show All Dates' : 'Use Top Date Range'}
          </button>
          <button
            type="button"
            className="admin-btn"
            onClick={fetchOrders}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <section className="admin-panel" aria-label="Order filters">
        <div className="admin-filter-bar">
          <div style={{ position: 'relative' }}>
            <input
              type="search"
              className="admin-input"
              aria-label="Search orders"
              placeholder="Search order ID, email, or phone..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <select
            className="admin-select"
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            className="admin-select"
            aria-label="Filter by payment method"
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value)
              setPage(1)
            }}
          >
            {PAYMENT_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            className="admin-select"
            aria-label="Filter by payment status"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value)
              setPage(1)
            }}
          >
            {PAYMENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="admin-btn"
            onClick={() => handleSortToggle('date')}
            title="Toggle date sort"
          >
            <ArrowUpDown size={14} />
            Date ({sortBy === 'date' ? sortDir.toUpperCase() : '—'})
          </button>

          <button
            type="button"
            className="admin-btn"
            onClick={() => handleSortToggle('total')}
            title="Toggle total sort"
          >
            <ArrowUpDown size={14} />
            Total ({sortBy === 'total' ? sortDir.toUpperCase() : '—'})
          </button>
        </div>

        {actionError && (
          <p role="alert" style={{ color: 'var(--danger, #ef4444)', marginTop: '0.75rem', fontSize: '0.85rem' }}>
            {actionError}
          </p>
        )}
      </section>

      <section className="admin-panel">
        {loading ? (
          <div className="admin-table-wrap" aria-busy="true" aria-label="Loading orders">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="admin-skeleton-row">
                    {Array.from({ length: 8 }).map((__, colIdx) => (
                      <td key={colIdx}>
                        <div className="admin-skeleton-bar" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : error ? (
          <div className="admin-state-box" role="alert">
            <h3>Unable to load orders</h3>
            <p>{error}</p>
            <button type="button" className="admin-btn admin-btn-primary" onClick={fetchOrders}>
              Retry
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="admin-state-box">
            <Search size={24} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
            <h3>No orders in this period</h3>
            <p>Try clearing filters, switching to All Dates, or searching a different query.</p>
          </div>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Order Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const nextForward = (order.allowed_next_statuses || []).find(
                      (s) => s !== 'cancelled'
                    )
                    const orderStatus = order.order_status || order.status
                    return (
                      <tr key={order.id}>
                        <td>
                          <Link
                            to={`/admin/orders/${order.id}`}
                            style={{ fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}
                          >
                            #{order.id}
                          </Link>
                        </td>
                        <td>
                          <div>{order.customer_name || 'Guest'}</div>
                          <div className="admin-orders-customer-sub">
                            {order.customer_email || order.shipping_phone || '—'}
                          </div>
                        </td>
                        <td>{formatOrderDate(order.created_at)}</td>
                        <td>{order.item_count}</td>
                        <td style={{ fontWeight: 600 }}>{formatPrice(order.total_amount)}</td>
                        <td>
                          <span className={`admin-badge admin-badge-${order.payment_status}`}>
                            {(order.payment_method || 'razorpay').toUpperCase()} · {order.payment_status}
                          </span>
                        </td>
                        <td>
                          <span className={`admin-badge admin-badge-${orderStatus}`}>
                            {orderStatus}
                          </span>
                        </td>
                        <td>
                          <div className="admin-orders-actions">
                            {nextForward && (
                              <button
                                type="button"
                                className="admin-btn admin-btn-primary admin-btn-sm"
                                disabled={updatingId === order.id}
                                onClick={() => handleQuickAdvance(order)}
                              >
                                {updatingId === order.id
                                  ? 'Saving...'
                                  : QUICK_ACTION_LABELS[nextForward] || nextForward}
                              </button>
                            )}
                            <Link
                              to={`/admin/orders/${order.id}`}
                              className="admin-btn admin-btn-sm"
                            >
                              View
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span>
                Page {page} of {pages} ({total} orders)
              </span>
              <div className="admin-pagination-controls">
                <button
                  type="button"
                  className="admin-btn admin-btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
