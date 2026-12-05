import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import client from '../api/client'
import { AdminDateRangeProvider } from '../context/AdminDateRangeContext'
import AdminAnalytics from '../pages/admin/AdminAnalytics'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
  },
}))

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const SAMPLE_ANALYTICS = {
  period: {
    preset: '30d',
    start_date: '2026-11-05',
    end_date: '2026-12-05',
    span_days: 30,
  },
  delivery_metrics: {
    total_orders: 20,
    delivered_count: 14,
    avg_delivery_hours: 60.0,
    avg_delivery_days: 2.5,
    cancelled_count: 2,
    cancellation_rate_pct: 10.0,
    refunded_count: 1,
    refund_rate_pct: 5.0,
  },
  funnel: [
    {
      stage: 'cart_created',
      label: 'Cart Created',
      count: 100,
      conversion_from_top_pct: 100.0,
      step_conversion_pct: 100.0,
    },
    {
      stage: 'checkout_started',
      label: 'Checkout Started',
      count: 60,
      conversion_from_top_pct: 60.0,
      step_conversion_pct: 60.0,
    },
    {
      stage: 'payment_initiated',
      label: 'Payment Initiated',
      count: 45,
      conversion_from_top_pct: 45.0,
      step_conversion_pct: 75.0,
    },
    {
      stage: 'payment_success',
      label: 'Payment Success',
      count: 36,
      conversion_from_top_pct: 36.0,
      step_conversion_pct: 80.0,
    },
  ],
  cohort_retention: [
    {
      cohort_month: '2026-09',
      cohort_size: 20,
      month_1_pct: 35.0,
      month_1_count: 7,
      month_2_pct: 20.0,
      month_2_count: 4,
      month_3_pct: null,
      month_3_count: null,
    },
  ],
}

describe('AdminAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders delivery metrics, checkout funnel, and cohort retention table', async () => {
    client.get.mockResolvedValue({ data: SAMPLE_ANALYTICS })

    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AdminDateRangeProvider>
          <Routes>
            <Route path="/admin/analytics" element={<AdminAnalytics />} />
          </Routes>
        </AdminDateRangeProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('2.5 days')).toBeInTheDocument()
    expect(screen.getByText('10%')).toBeInTheDocument()
    expect(screen.getByText('Cart Created')).toBeInTheDocument()
    expect(screen.getByText('Payment Success')).toBeInTheDocument()
    expect(screen.getByText('2026-09')).toBeInTheDocument()
    expect(screen.getByText('35% (7)')).toBeInTheDocument()
    expect(screen.getByText('20% (4)')).toBeInTheDocument()
  })
})
