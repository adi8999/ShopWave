import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const FUNNEL_COLORS = ['#6366f1', '#3b82f6', '#0ea5e9', '#10b981']

export default function AdminAnalyticsCharts({ funnel = [] }) {
  if (!funnel || funnel.length === 0) {
    return (
      <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
        No funnel activity recorded in this period.
      </p>
    )
  }

  return (
    <div style={{ width: '100%', height: 280 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={funnel}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <YAxis
            type="category"
            dataKey="label"
            width={130}
            tick={{ fill: '#e2e8f0', fontSize: 12 }}
          />
          <Tooltip
            formatter={(value, _name, item) => [
              `${value} (${item?.payload?.conversion_from_top_pct ?? 0}% of top)`,
              'Sessions / Orders',
            ]}
            contentStyle={{
              background: '#161622',
              border: '1px solid #2a2a3a',
              borderRadius: 8,
              color: '#f8fafc',
            }}
          />
          <Bar dataKey="count" radius={[0, 6, 6, 0]}>
            {funnel.map((entry, idx) => (
              <Cell key={entry.stage} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
