import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  IndianRupee,
  ShoppingCart,
  Receipt,
  UserPlus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  RefreshCw,
  Package,
} from 'lucide-react'
import client from '../../api/client'
import ProductImage from '../../components/ProductImage'
import { useAdminDateRange } from '../../context/AdminDateRangeContext'
import { formatPrice } from '../../utils/currency'
import './AdminOverview.css'

const AdminOverviewCharts = lazy(() => import('../../components/admin/AdminOverviewCharts'))

function ChartSkeletonGrid() {
  return (
    <div className="admin-charts-row-two" aria-busy="true" aria-label="Loading charts">
      <div className="admin-chart-skeleton" />
      <div className="admin-chart-skeleton" />
    </div>
  )
}

function formatNumberIN(value) {
  return Number(value || 0).toLocaleString('en-IN')
}

function DeltaBadge({ pct, invertColors = false }) {
  const num = Number(pct || 0)
  if (Math.abs(num) < 0.01) {
    return (
      <span className="admin-delta neutral" title="Compared to previous period">
        <Minus size={11} /> 0%
      </span>
    )
  }
  const isUp = num > 0
  const tone = invertColors
    ? isUp
      ? 'negative'
      : 'positive'
    : isUp
      ? 'positive'
      : 'negative'

  return (
    <span className={`admin-delta ${tone}`} title="Compared to previous period">
      {isUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {isUp ? '+' : ''}
      {num.toFixed(1)}%
    </span>
  )
}

export default function AdminOverview() {
  const { queryParams, displayRange, comparisonRange } = useAdminDateRange()
  const [lowStockThreshold, setLowStockThreshold] = useState(5)
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchOverview = useCallback(
    async (forceRefresh = false) => {
      setLoading(true)
      setError(null)
      try {
        const { data } = await client.get('/admin/overview', {
          params: {
            ...queryParams,
            low_stock_threshold: lowStockThreshold,
            ...(forceRefresh ? { refresh: true } : {}),
          },
        })
        setOverview(data)
      } catch (err) {
        setError(err?.response?.data?.detail || 'Failed to load Overview KPIs.')
      } finally {
        setLoading(false)
      }
    },
    [queryParams, lowStockThreshold]
  )

  useEffect(() => {
    fetchOverview(false)
  }, [fetchOverview])

  if (loading && !overview) {
    return (
      <div className="admin-overview" aria-busy="true" aria-label="Loading Overview KPIs">
        <div className="admin-kpi-grid" data-testid="overview-kpi-skeletons">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="admin-kpi-skeleton" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="admin-panel" role="alert">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--danger)' }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          id="overview-retry-btn"
          style={{ marginTop: 14 }}
          onClick={() => fetchOverview(true)}
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    )
  }

  const kpis = overview?.kpis || {}
  const rev = kpis.total_revenue || {}
  const orders = kpis.total_orders || {}
  const aov = kpis.average_order_value || {}
  const customers = kpis.new_customers || {}
  const conv = kpis.paid_conversion_rate || {}
  const pending = kpis.pending_orders || {}
  const lowStock = kpis.low_stock_products || {}
  const canc = kpis.cancelled_refunded || {}
  const lowStockItems = Array.isArray(overview?.low_stock_items) ? overview.low_stock_items : []

  const noOrdersInPeriod = Number(orders.value || 0) === 0

  return (
    <div className="admin-overview">
      {/* Toolbar: Cache Status, Low-Stock Threshold & Refresh */}
      <div className="admin-overview-toolbar">
        <div className="admin-overview-meta">
          <span>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{displayRange}</strong> vs{' '}
            {comparisonRange}
          </span>
          {overview && (
            <span className="admin-cache-pill">
              {overview.cached ? 'Cached (5m TTL)' : 'Live SQL query'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <label className="admin-threshold-control" htmlFor="low-stock-threshold-select">
            <span>Low-stock alert below</span>
            <select
              id="low-stock-threshold-select"
              className="admin-threshold-select"
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(Number(e.target.value))}
            >
              <option value={3}>3 units</option>
              <option value={5}>5 units</option>
              <option value={10}>10 units</option>
              <option value={20}>20 units</option>
            </select>
          </label>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id="overview-refresh-btn"
            disabled={loading}
            onClick={() => fetchOverview(true)}
          >
            <RefreshCw size={14} /> {loading ? 'Refreshing…' : 'Refresh KPIs'}
          </button>
        </div>
      </div>

      {noOrdersInPeriod && (
        <div className="admin-empty-period" role="status">
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>No orders in this period.</strong>{' '}
            Try expanding the date range in the top bar (e.g., 30 days or 90 days) to compare historical trends.
          </span>
        </div>
      )}

      {/* 8 Live KPI Cards */}
      <div className="admin-kpi-grid">
        {/* 1. Total Revenue */}
        <div className="admin-kpi-card" data-testid="kpi-total-revenue">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Total Revenue (Paid)</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(16, 217, 126, 0.14)', color: 'var(--success)' }}>
              <IndianRupee size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatPrice(rev.value || 0)}</div>
          <div className="admin-kpi-footer">
            <DeltaBadge pct={rev.change_pct} />
            <span className="admin-kpi-sub">Prev: {formatPrice(rev.previous || 0)}</span>
          </div>
        </div>

        {/* 2. Total Orders */}
        <div className="admin-kpi-card" data-testid="kpi-total-orders">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Total Orders</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(108, 99, 255, 0.16)', color: 'var(--accent-light)' }}>
              <ShoppingCart size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatNumberIN(orders.value)}</div>
          <div className="admin-kpi-footer">
            <DeltaBadge pct={orders.change_pct} />
            <span className="admin-kpi-sub">Prev: {formatNumberIN(orders.previous)}</span>
          </div>
        </div>

        {/* 3. Average Order Value */}
        <div className="admin-kpi-card" data-testid="kpi-aov">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Average Order Value (AOV)</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.16)', color: '#60a5fa' }}>
              <Receipt size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatPrice(aov.value || 0)}</div>
          <div className="admin-kpi-footer">
            <DeltaBadge pct={aov.change_pct} />
            <span className="admin-kpi-sub">Prev: {formatPrice(aov.previous || 0)}</span>
          </div>
        </div>

        {/* 4. New Customers */}
        <div className="admin-kpi-card" data-testid="kpi-new-customers">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">New Customers</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.16)', color: 'var(--warning)' }}>
              <UserPlus size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatNumberIN(customers.value)}</div>
          <div className="admin-kpi-footer">
            <DeltaBadge pct={customers.change_pct} />
            <span className="admin-kpi-sub">Prev: {formatNumberIN(customers.previous)}</span>
          </div>
        </div>

        {/* 5. Paid Conversion Rate */}
        <div className="admin-kpi-card" data-testid="kpi-paid-conversion">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Paid Order Share</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(16, 217, 126, 0.14)', color: 'var(--success)' }}>
              <CheckCircle2 size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{Number(conv.value || 0).toFixed(1)}%</div>
          <div className="admin-kpi-footer">
            <DeltaBadge pct={conv.change_pct} />
            <span className="admin-kpi-sub">
              {formatNumberIN(conv.paid_orders)} / {formatNumberIN(conv.total_orders)} paid
            </span>
          </div>
        </div>

        {/* 6. Pending Orders Needing Action */}
        <div className="admin-kpi-card" data-testid="kpi-pending-orders">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Orders Needing Action</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.16)', color: 'var(--warning)' }}>
              <Clock size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatNumberIN(pending.value)}</div>
          <div className="admin-kpi-footer">
            <span className="admin-kpi-sub">
              {formatNumberIN(pending.placed_count)} placed · {formatNumberIN(pending.confirmed_count)} confirmed
              {Number(pending.live_backlog_count || 0) > Number(pending.value || 0)
                ? ` (${formatNumberIN(pending.live_backlog_count)} total open)`
                : ''}
            </span>
            <Link to="/admin/orders" className="admin-kpi-link">
              Review →
            </Link>
          </div>
        </div>

        {/* 7. Low-Stock Products */}
        <div className="admin-kpi-card" data-testid="kpi-low-stock">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Low-Stock Products (&lt;{lowStock.threshold ?? lowStockThreshold})</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)' }}>
              <Package size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatNumberIN(lowStock.value)}</div>
          <div className="admin-kpi-footer">
            <span className="admin-kpi-sub">
              {formatNumberIN(lowStock.out_of_stock_count)} out of stock
            </span>
            <Link to="/admin/products" className="admin-kpi-link">
              Restock →
            </Link>
          </div>
        </div>

        {/* 8. Cancelled & Refunded */}
        <div className="admin-kpi-card" data-testid="kpi-cancelled-refunded">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Cancelled &amp; Refunded</span>
            <div className="admin-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)' }}>
              <RotateCcw size={17} />
            </div>
          </div>
          <div className="admin-kpi-value">
            {formatNumberIN(canc.count)}{' '}
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)' }}>
              ({formatPrice(canc.value || 0)})
            </span>
          </div>
          <div className="admin-kpi-footer">
            <DeltaBadge pct={canc.count_change_pct} invertColors />
            <span className="admin-kpi-sub">
              {formatNumberIN(canc.cancelled_count)} cancelled · {formatNumberIN(canc.refunded_count)} refunded
            </span>
          </div>
        </div>
      </div>

      {/* Overview Charts (dynamically imported Recharts bundle) */}
      <Suspense fallback={<ChartSkeletonGrid />}>
        <AdminOverviewCharts charts={overview?.charts} />
      </Suspense>

      {/* Live Low-Stock Watchlist */}
      <div className="admin-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>
              Low-Stock Watchlist (Stock &lt; {lowStock.threshold ?? lowStockThreshold})
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Active catalog items approaching stockout, ordered by lowest inventory first.
            </p>
          </div>
          <Link to="/admin/products" className="btn btn-secondary btn-sm">
            Manage Inventory
          </Link>
        </div>

        {lowStockItems.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            All active products currently have at least {lowStock.threshold ?? lowStockThreshold} units in stock.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Remaining Stock</th>
                </tr>
              </thead>
              <tbody>
                {lowStockItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ProductImage
                          src={item.image_url}
                          alt={item.name}
                          width={38}
                          height={38}
                          wrapperStyle={{ width: 38, height: 38, borderRadius: 8, flexShrink: 0 }}
                        />
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                          {item.name}
                        </span>
                      </div>
                    </td>
                    <td>{item.category}</td>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                      {formatPrice(item.price)}
                    </td>
                    <td>
                      <span className={`stock-pill ${item.stock <= 0 ? 'out' : 'low'}`}>
                        {item.stock <= 0 ? 'Out of stock (0)' : `${item.stock} left`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
