import { Calendar } from 'lucide-react'
import { useAdminDateRange } from '../../context/AdminDateRangeContext'

export default function AdminSectionPlaceholder({ title, description }) {
  const { preset, displayRange, comparisonRange } = useAdminDateRange()

  return (
    <div className="admin-panel">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{title}</h2>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>
        {description}
      </p>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          borderRadius: 10,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          fontSize: 12,
          color: 'var(--text-secondary)',
        }}
      >
        <Calendar size={14} color="var(--accent-light)" />
        <span>
          Active filter ({preset}): <strong style={{ color: 'var(--text-primary)' }}>{displayRange}</strong>{' '}
          (compared against {comparisonRange})
        </span>
      </div>
    </div>
  )
}
