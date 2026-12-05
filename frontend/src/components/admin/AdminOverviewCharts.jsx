import { useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { formatPrice } from '../../utils/currency'

const STATUS_COLORS = {
  placed: '#f59e0b',
  confirmed: '#6c63ff',
  shipped: '#3b82f6',
  delivered: '#10d97e',
  cancelled: '#ef4444',
}

const PAYMENT_COLORS = {
  razorpay: '#6c63ff',
  cod: '#f59e0b',
  stripe: '#3b82f6',
}

const CATEGORY_COLORS = [
  '#6c63ff',
  '#10d97e',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#8b5cf6',
  '#f97316',
]

function formatCompactINR(val) {
  const num = Number(val || 0)
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`
  return `₹${Math.round(num)}`
}

function ChartEmpty({ message = 'No orders in this period.' }) {
  return (
    <div className="admin-chart-empty">
      <span>{message}</span>
    </div>
  )
}

function ChartTooltip({ active, payload, label, currencyKeys = [] }) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="admin-chart-tooltip">
      {label !== undefined && label !== null && (
        <div className="admin-chart-tooltip-title">{label}</div>
      )}
      {payload.map((entry, idx) => {
        const isCurrency =
          currencyKeys.includes(entry.dataKey) ||
          String(entry.name || '').toLowerCase().includes('revenue')
        const formatted = isCurrency
          ? formatPrice(entry.value)
          : Number(entry.value || 0).toLocaleString('en-IN')
        return (
          <div key={idx} className="admin-chart-tooltip-row">
            <span
              className="admin-chart-dot"
              style={{ background: entry.color || entry.payload?.fill || '#6c63ff' }}
            />
            <span>{entry.name}:</span>
            <strong>{formatted}</strong>
          </div>
        )
      })}
    </div>
  )
}

export default function AdminOverviewCharts({ charts }) {
  const [peakMode, setPeakMode] = useState('hour')

  if (!charts) return null

  const granularity = charts.granularity || 'day'
  const revenueSeries = Array.isArray(charts.revenue_series) ? charts.revenue_series : []
  const ordersByStatus = Array.isArray(charts.orders_by_status) ? charts.orders_by_status : []
  const revenueByCategory = Array.isArray(charts.revenue_by_category) ? charts.revenue_by_category : []
  const topProducts = Array.isArray(charts.top_products) ? charts.top_products : []
  const paymentSplit = charts.payment_split || { cod_share_pct: 0, total_orders: 0, items: [] }
  const paymentItems = Array.isArray(paymentSplit.items) ? paymentSplit.items : []
  const salesByHour = Array.isArray(charts.sales_by_hour) ? charts.sales_by_hour : []
  const salesByDay = Array.isArray(charts.sales_by_day) ? charts.sales_by_day : []
  const revenueByLocation = Array.isArray(charts.revenue_by_location) ? charts.revenue_by_location : []

  const hasAnyOrdersInSeries = revenueSeries.some((d) => d.orders > 0 || d.revenue > 0)
  const peakData = peakMode === 'hour' ? salesByHour : salesByDay
  const hasPeakSales = peakData.some((d) => d.orders > 0)

  const topProductsChartData = topProducts.map((p) => ({
    ...p,
    shortName: p.name.length > 22 ? `${p.name.slice(0, 21)}…` : p.name,
  }))

  return (
    <div className="admin-charts-stack" data-testid="admin-overview-charts">
      {/* Row 1: Revenue & Orders Over Time (wide) + Orders by Status (donut) */}
      <div className="admin-charts-row-main">
        <div className="admin-panel admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h2 className="admin-chart-title">Revenue &amp; Orders Over Time</h2>
              <p className="admin-chart-sub">
                Grouped by {granularity === 'week' ? 'week' : 'day'} · Paid revenue (INR) &amp; total orders
              </p>
            </div>
          </div>
          {!hasAnyOrdersInSeries ? (
            <ChartEmpty />
          ) : (
            <div className="admin-chart-box" style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={revenueSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10d97e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10d97e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" tick={{ fill: '#9b9ab8', fontSize: 11 }} stroke="#2a2a3a" />
                  <YAxis
                    yAxisId="rev"
                    tickFormatter={formatCompactINR}
                    tick={{ fill: '#9b9ab8', fontSize: 11 }}
                    stroke="#2a2a3a"
                    width={62}
                  />
                  <YAxis
                    yAxisId="ord"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fill: '#9b9ab8', fontSize: 11 }}
                    stroke="#2a2a3a"
                    width={36}
                  />
                  <Tooltip content={<ChartTooltip currencyKeys={['revenue']} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    yAxisId="ord"
                    dataKey="orders"
                    name="Orders"
                    fill="#6c63ff"
                    radius={[4, 4, 0, 0]}
                    barSize={granularity === 'week' ? 22 : 14}
                    opacity={0.75}
                  />
                  <Area
                    yAxisId="rev"
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue (₹)"
                    stroke="#10d97e"
                    strokeWidth={2.5}
                    fill="url(#revGrad)"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="admin-panel admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h2 className="admin-chart-title">Orders by Status</h2>
              <p className="admin-chart-sub">Order lifecycle distribution</p>
            </div>
          </div>
          {ordersByStatus.length === 0 ? (
            <ChartEmpty />
          ) : (
            <div className="admin-chart-box" style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ordersByStatus}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="46%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {ordersByStatus.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || '#6c63ff'}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Revenue by Category + Payment Method Split */}
      <div className="admin-charts-row-two">
        <div className="admin-panel admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h2 className="admin-chart-title">Revenue by Category</h2>
              <p className="admin-chart-sub">Paid item revenue across categories</p>
            </div>
          </div>
          {revenueByCategory.length === 0 ? (
            <ChartEmpty />
          ) : (
            <div className="admin-chart-box" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueByCategory} margin={{ top: 10, right: 12, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="category"
                    tick={{ fill: '#9b9ab8', fontSize: 11 }}
                    stroke="#2a2a3a"
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis
                    tickFormatter={formatCompactINR}
                    tick={{ fill: '#9b9ab8', fontSize: 11 }}
                    stroke="#2a2a3a"
                    width={62}
                  />
                  <Tooltip content={<ChartTooltip currencyKeys={['revenue']} />} />
                  <Bar dataKey="revenue" name="Revenue (₹)" radius={[6, 6, 0, 0]}>
                    {revenueByCategory.map((entry, idx) => (
                      <Cell key={entry.category} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="admin-panel admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h2 className="admin-chart-title">Payment Method Split</h2>
              <p className="admin-chart-sub">Razorpay vs Cash on Delivery</p>
            </div>
            <span className="admin-cod-share-pill" data-testid="cod-share-pill">
              COD Share: {Number(paymentSplit.cod_share_pct || 0).toFixed(1)}%
            </span>
          </div>
          {paymentItems.length === 0 ? (
            <ChartEmpty />
          ) : (
            <div className="admin-chart-box" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentItems}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="46%"
                    outerRadius={88}
                    label={({ label, share_pct }) => `${label} (${share_pct}%)`}
                  >
                    {paymentItems.map((entry) => (
                      <Cell
                        key={entry.method}
                        fill={PAYMENT_COLORS[entry.method] || '#8b5cf6'}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Top 10 Products (Horizontal Bar) + Sales by Hour / Day */}
      <div className="admin-charts-row-two">
        <div className="admin-panel admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h2 className="admin-chart-title">Top 10 Selling Products</h2>
              <p className="admin-chart-sub">Ranked by paid units sold &amp; revenue</p>
            </div>
          </div>
          {topProductsChartData.length === 0 ? (
            <ChartEmpty />
          ) : (
            <div className="admin-chart-box" style={{ height: Math.max(260, topProductsChartData.length * 32) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProductsChartData}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: '#9b9ab8', fontSize: 11 }} stroke="#2a2a3a" />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={145}
                    tick={{ fill: '#f1f0ff', fontSize: 11 }}
                    stroke="#2a2a3a"
                  />
                  <Tooltip content={<ChartTooltip currencyKeys={['revenue']} />} />
                  <Bar dataKey="units_sold" name="Units Sold" fill="#10d97e" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="admin-panel admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h2 className="admin-chart-title">Peak Sales Times</h2>
              <p className="admin-chart-sub">
                Order volume by {peakMode === 'hour' ? 'hour of day' : 'day of week'}
              </p>
            </div>
            <div className="admin-segmented">
              <button
                type="button"
                className={peakMode === 'hour' ? 'active' : ''}
                onClick={() => setPeakMode('hour')}
              >
                Hour
              </button>
              <button
                type="button"
                className={peakMode === 'day' ? 'active' : ''}
                onClick={() => setPeakMode('day')}
              >
                Day
              </button>
            </div>
          </div>
          {!hasPeakSales ? (
            <ChartEmpty />
          ) : (
            <div className="admin-chart-box" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={peakData} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#9b9ab8', fontSize: 10 }}
                    stroke="#2a2a3a"
                    interval={peakMode === 'hour' ? 2 : 0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#9b9ab8', fontSize: 11 }}
                    stroke="#2a2a3a"
                    width={36}
                  />
                  <Tooltip content={<ChartTooltip currencyKeys={['revenue']} />} />
                  <Bar dataKey="orders" name="Orders" fill="#6c63ff" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Revenue by City / State (Table with inline bar column) */}
      <div className="admin-panel">
        <div className="admin-chart-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="admin-chart-title">Revenue by City &amp; State</h2>
            <p className="admin-chart-sub">Top shipping destinations by paid order revenue</p>
          </div>
        </div>
        {revenueByLocation.length === 0 ? (
          <ChartEmpty />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>City / State</th>
                  <th>Paid Orders</th>
                  <th>Revenue (INR)</th>
                  <th style={{ minWidth: 160 }}>Revenue Share</th>
                </tr>
              </thead>
              <tbody>
                {revenueByLocation.map((loc, idx) => (
                  <tr key={`${loc.city}-${loc.state}-${idx}`}>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                      {loc.city}
                      {loc.state ? (
                        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                          , {loc.state}
                        </span>
                      ) : null}
                    </td>
                    <td>{Number(loc.orders || 0).toLocaleString('en-IN')}</td>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                      {formatPrice(loc.revenue)}
                    </td>
                    <td>
                      <div className="admin-loc-bar-row">
                        <div className="admin-loc-bar-track">
                          <div
                            className="admin-loc-bar-fill"
                            style={{ width: `${Math.min(100, Math.max(4, loc.share_pct))}%` }}
                          />
                        </div>
                        <span className="admin-loc-bar-pct">{loc.share_pct}%</span>
                      </div>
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
