import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Users } from 'lucide-react'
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

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [limit] = useState(20)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [segment, setSegment] = useState('all')
  const [sortBy, setSortBy] = useState('ltv')
  const [sortDir, setSortDir] = useState('desc')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [searchInput])

  const fetchCustomers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {
        segment,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        limit,
      }
      if (search) params.search = search

      const { data } = await client.get('/api/admin/customers', { params })
      setCustomers(Array.isArray(data?.items) ? data.items : [])
      setTotal(Number(data?.total || 0))
      setPages(Math.max(1, Number(data?.pages || 1)))
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load customers')
    } finally {
      setLoading(false)
    }
  }, [segment, sortBy, sortDir, page, limit, search])

  useEffect(() => {
    fetchCustomers()
  }, [fetchCustomers])

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <h1 className="admin-orders-title">Customers</h1>
          <p className="admin-orders-subtitle">
            {total} customer accounts · segmented by purchase recency, frequency, and lifetime value
          </p>
        </div>

        <button
          type="button"
          className="admin-btn"
          onClick={fetchCustomers}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <section className="admin-panel" aria-label="Customer filters">
        <div className="admin-products-toolbar">
          <input
            type="search"
            className="admin-input"
            aria-label="Search customers"
            placeholder="Search by customer name or email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />

          <select
            className="admin-select"
            aria-label="Filter by segment"
            value={segment}
            onChange={(e) => {
              setSegment(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All Segments</option>
            <option value="vip">VIP (Top 10% LTV)</option>
            <option value="repeat">Repeat (2+ Orders)</option>
            <option value="new">New (First order ≤ 30d)</option>
            <option value="inactive">Inactive (No order in 90d)</option>
          </select>

          <select
            className="admin-select"
            aria-label="Sort customers by"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(':')
              setSortBy(col)
              setSortDir(dir)
              setPage(1)
            }}
          >
            <option value="ltv:desc">Lifetime Value (High to Low)</option>
            <option value="orders:desc">Order Count (High to Low)</option>
            <option value="last_order:desc">Last Order (Recent)</option>
            <option value="joined:desc">Joined Date (Newest)</option>
          </select>
        </div>
      </section>

      <section className="admin-panel">
        {loading ? (
          <div className="admin-table-wrap" aria-busy="true" aria-label="Loading customers">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Joined</th>
                  <th>Orders</th>
                  <th>Lifetime Value</th>
                  <th>Last Order</th>
                  <th>Segments</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="admin-skeleton-row">
                    {Array.from({ length: 7 }).map((__, colIdx) => (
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
            <h3>Unable to load customers</h3>
            <p>{error}</p>
            <button type="button" className="admin-btn admin-btn-primary" onClick={fetchCustomers}>
              Retry
            </button>
          </div>
        ) : customers.length === 0 ? (
          <div className="admin-state-box">
            <Users size={24} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
            <h3>No customers match these filters</h3>
            <p>Try switching segments or clearing the search box.</p>
          </div>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Joined</th>
                    <th>Orders</th>
                    <th>Lifetime Value</th>
                    <th>Last Order</th>
                    <th>Segments</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{customer.name}</div>
                        <div className="admin-orders-customer-sub">{customer.email}</div>
                      </td>
                      <td>{formatDate(customer.joined_at)}</td>
                      <td>{customer.order_count}</td>
                      <td style={{ fontWeight: 600 }}>{formatPrice(customer.lifetime_value)}</td>
                      <td>{formatDate(customer.last_order_at)}</td>
                      <td>
                        <div className="admin-segment-list">
                          {(customer.segments || []).length > 0 ? (
                            customer.segments.map((seg) => (
                              <span
                                key={seg}
                                className={`admin-badge ${SEGMENT_BADGE_CLASS[seg] || ''}`}
                              >
                                {seg}
                              </span>
                            ))
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <Link
                          to={`/admin/customers/${customer.id}`}
                          className="admin-btn admin-btn-sm"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span>
                Page {page} of {pages} ({total} customers)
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
