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

const FUNNEL_COLORS = ['#141413', '#4A5D6E', '#7C6F5B', '#1F5C3E']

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
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E0D8" />
          <XAxis type="number" tick={{ fill: '#575550', fontSize: 12 }} stroke="#E4E0D8" />
          <YAxis
            type="category"
            dataKey="label"
            width={130}
            tick={{ fill: '#141413', fontSize: 12 }}
            stroke="#E4E0D8"
          />
          <Tooltip
            formatter={(value, _name, item) => [
              `${value} (${item?.payload?.conversion_from_top_pct ?? 0}% of top)`,
              'Sessions / Orders',
            ]}
            contentStyle={{
              background: '#FFFFFF',
              border: '1px solid #BDB7AB',
              borderRadius: 2,
              color: '#141413',
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" radius={[0, 2, 2, 0]}>
            {funnel.map((entry, idx) => (
              <Cell key={entry.stage} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
