import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { RefreshCw, TrendingUp } from 'lucide-react'
import client from '../../api/client'
import { useAdminDateRange } from '../../context/AdminDateRangeContext'
import './AdminOrders.css'
import './AdminAnalytics.css'

const AdminAnalyticsCharts = lazy(() =>
  import('../../components/admin/AdminAnalyticsCharts')
)

function cohortCellStyle(pct) {
  if (pct === null || pct === undefined) return undefined
  const alpha = Math.min(0.45, Math.max(0.06, (Number(pct) / 100) * 0.45))
  return { backgroundColor: `rgba(16, 185, 129, ${alpha.toFixed(2)})` }
}

export default function AdminAnalytics() {
  const { queryParams, displayRange } = useAdminDateRange()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnalytics = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await client.get('/api/admin/analytics', { params: queryParams })
      setData(res.data)
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }, [queryParams])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  if (loading) {
    return (
      <div className="admin-orders-page" aria-busy="true" aria-label="Loading analytics">
        <div className="admin-analytics-kpis">
          {[1, 2, 3].map((n) => (
            <div key={n} className="admin-analytics-kpi-card">
              <div className="admin-skeleton-bar" style={{ width: '50%', marginBottom: 8 }} />
              <div className="admin-skeleton-bar" style={{ width: '70%', height: 26 }} />
            </div>
          ))}
        </div>
        <div className="admin-panel">
          <div className="admin-skeleton-bar" style={{ height: 220 }} />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="admin-panel admin-state-box" role="alert">
        <h3>Unable to load analytics</h3>
        <p>{error || 'Unexpected response'}</p>
        <button type="button" className="admin-btn admin-btn-primary" onClick={fetchAnalytics}>
          Retry
        </button>
      </div>
    )
  }

  const delivery = data.delivery_metrics || {}
  const funnel = data.funnel || []
  const cohorts = data.cohort_retention || []

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <h1 className="admin-orders-title">Analytics &amp; Retention</h1>
          <p className="admin-orders-subtitle">
            Funnel &amp; fulfillment metrics for {displayRange} · Cohort retention by first-order month
          </p>
        </div>

        <button type="button" className="admin-btn" onClick={fetchAnalytics}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <section className="admin-analytics-kpis" aria-label="Delivery and cancellation metrics">
        <div className="admin-analytics-kpi-card">
          <span className="admin-analytics-kpi-label">Average Delivery Time</span>
          <span className="admin-analytics-kpi-value">
            {delivery.delivered_count > 0
              ? `${delivery.avg_delivery_days} days`
              : '—'}
          </span>
          <span className="admin-analytics-kpi-sub">
            {delivery.delivered_count > 0
              ? `${delivery.avg_delivery_hours} hrs avg across ${delivery.delivered_count} delivered orders`
              : 'No delivered orders in this period'}
          </span>
        </div>

        <div className="admin-analytics-kpi-card">
          <span className="admin-analytics-kpi-label">Cancellation Rate</span>
          <span className="admin-analytics-kpi-value">
            {delivery.cancellation_rate_pct ?? 0}%
          </span>
          <span className="admin-analytics-kpi-sub">
            {delivery.cancelled_count ?? 0} cancelled out of {delivery.total_orders ?? 0} orders
          </span>
        </div>

        <div className="admin-analytics-kpi-card">
          <span className="admin-analytics-kpi-label">Refund Rate</span>
          <span className="admin-analytics-kpi-value">
            {delivery.refund_rate_pct ?? 0}%
          </span>
          <span className="admin-analytics-kpi-sub">
            {delivery.refunded_count ?? 0} refunded orders in this period
          </span>
        </div>
      </section>

      <section className="admin-panel">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
          Checkout Conversion Funnel
        </h2>
        <Suspense fallback={<div className="admin-skeleton-bar" style={{ height: 240 }} />}>
          <AdminAnalyticsCharts funnel={funnel} />
        </Suspense>

        <div className="admin-funnel-list">
          {funnel.map((step) => (
            <div key={step.stage} className="admin-funnel-step">
              <div className="admin-funnel-step-title">{step.label}</div>
              <div className="admin-funnel-step-count">{step.count}</div>
              <div className="admin-funnel-step-pct">
                {step.conversion_from_top_pct}% of top · {step.step_conversion_pct}% step
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="admin-panel">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
          Cohort Retention Table (Months 1–3)
        </h2>
        {cohorts.length === 0 ? (
          <div className="admin-state-box">
            <TrendingUp size={24} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
            <h3>No cohort data yet</h3>
            <p>Cohort retention appears once customers place orders.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>First-Order Month</th>
                  <th>Cohort Size</th>
                  <th style={{ textAlign: 'center' }}>Month +1</th>
                  <th style={{ textAlign: 'center' }}>Month +2</th>
                  <th style={{ textAlign: 'center' }}>Month +3</th>
                </tr>
              </thead>
              <tbody>
                {cohorts.map((row) => (
                  <tr key={row.cohort_month}>
                    <td style={{ fontWeight: 600 }}>{row.cohort_month}</td>
                    <td>{row.cohort_size} customers</td>
                    {[1, 2, 3].map((m) => {
                      const pct = row[`month_${m}_pct`]
                      const count = row[`month_${m}_count`]
                      return (
                        <td key={m}>
                          {pct === null || pct === undefined ? (
                            <div className="admin-cohort-cell is-empty">—</div>
                          ) : (
                            <div
                              className="admin-cohort-cell"
                              style={cohortCellStyle(pct)}
                            >
                              {pct}% ({count})
                            </div>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
