import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, RefreshCw, AlertTriangle } from 'lucide-react'
import client from '../../api/client'
import { formatPrice } from '../../utils/currency'

function formatDateIN(dt) {
  if (!dt) return '—'
  const d = new Date(dt)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminSettings() {
  const [settings, setSettings] = useState(null)
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [settingsRes, logsRes] = await Promise.all([
        client.get('/admin/settings'),
        client.get('/admin/audit-logs', { params: { limit: 25 } }),
      ])
      setSettings(settingsRes.data)
      setLogs(Array.isArray(logsRes.data) ? logsRes.data : [])
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load store settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) {
    return (
      <div className="admin-panel" role="status">
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          Loading store configuration and audit log…
        </p>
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
          style={{ marginTop: 14 }}
          onClick={loadData}
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="admin-panel-grid">
        <div className="admin-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <ShieldCheck size={18} color="var(--success)" />
            <h2 style={{ fontSize: 15, fontWeight: 700 }}>Payments & Checkout Rules</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
            <div>Currency: <strong style={{ color: 'var(--text-primary)' }}>{settings?.currency}</strong></div>
            <div>Razorpay Online Payments: <strong style={{ color: settings?.razorpay_enabled ? 'var(--success)' : 'var(--danger)' }}>{settings?.razorpay_enabled ? 'Enabled' : 'Disabled'}</strong></div>
            <div>Cash on Delivery: <strong style={{ color: settings?.cod_enabled ? 'var(--success)' : 'var(--danger)' }}>{settings?.cod_enabled ? 'Enabled' : 'Disabled'}</strong></div>
            <div>COD Handling Fee: <strong style={{ color: 'var(--text-primary)' }}>{formatPrice(settings?.cod_fee || 0)}</strong></div>
            <div>COD Maximum Order Value: <strong style={{ color: 'var(--text-primary)' }}>{formatPrice(settings?.cod_max_order_value || 0)}</strong></div>
          </div>
        </div>

        <div className="admin-panel">
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Shipping, Tax & Stock Alerts</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
            <div>Free Shipping Threshold: <strong style={{ color: 'var(--text-primary)' }}>{formatPrice(settings?.free_shipping_threshold || 0)}</strong></div>
            <div>Standard Flat Shipping: <strong style={{ color: 'var(--text-primary)' }}>{formatPrice(settings?.flat_shipping_fee || 0)}</strong></div>
            <div>Tax Rate: <strong style={{ color: 'var(--text-primary)' }}>{Math.round(Number(settings?.tax_rate || 0) * 100)}%</strong></div>
            <div>Default Low-Stock Threshold: <strong style={{ color: 'var(--text-primary)' }}>{settings?.low_stock_default_threshold} units</strong></div>
            <div>Runtime Environment: <strong style={{ color: 'var(--text-primary)' }}>{settings?.environment}</strong></div>
          </div>
        </div>
      </div>

      <div className="admin-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Admin Activity & RBAC Audit Log</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadData}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {logs.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            No admin actions recorded yet. Role promotions, status transitions, refunds, and stock edits appear here automatically.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Time (IST)</th>
                  <th>Admin ID</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateIN(entry.created_at)}</td>
                    <td>#{entry.admin_id}</td>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{entry.action}</td>
                    <td>{entry.target_type}{entry.target_id ? ` #${entry.target_id}` : ''}</td>
                    <td>{entry.details || '—'}</td>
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
