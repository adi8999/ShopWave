import { createContext, useContext, useMemo, useState } from 'react'

const STORAGE_KEY = 'sw_admin_date_range'

export const DATE_PRESETS = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7d', label: '7 days', days: 7 },
  { id: '30d', label: '30 days', days: 30 },
  { id: '90d', label: '90 days', days: 90 },
  { id: 'custom', label: 'Custom', days: null },
]

function toInputDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseInputDate(str, endOfDay = false) {
  const [y, m, d] = String(str || '')
    .split('-')
    .map((n) => Number(n))
  if (!y || !m || !d) return new Date()
  return endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0)
}

function loadInitialRange() {
  const now = new Date()
  const defaultEnd = toInputDate(now)
  const thirtyAgo = new Date(now)
  thirtyAgo.setDate(thirtyAgo.getDate() - 29)
  const defaultStart = toInputDate(thirtyAgo)

  if (typeof window === 'undefined') {
    return { preset: '30d', customStart: defaultStart, customEnd: defaultEnd }
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return { preset: '30d', customStart: defaultStart, customEnd: defaultEnd }
    const parsed = JSON.parse(raw)
    const validPresets = new Set(DATE_PRESETS.map((p) => p.id))
    return {
      preset: validPresets.has(parsed.preset) ? parsed.preset : '30d',
      customStart: parsed.customStart || defaultStart,
      customEnd: parsed.customEnd || defaultEnd,
    }
  } catch {
    return { preset: '30d', customStart: defaultStart, customEnd: defaultEnd }
  }
}

const AdminDateRangeContext = createContext(null)

export function AdminDateRangeProvider({ children }) {
  const [state, setState] = useState(loadInitialRange)

  const persist = (next) => {
    setState(next)
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore storage quota errors
      }
    }
  }

  const setPreset = (preset) => persist({ ...state, preset })

  const setCustomRange = (customStart, customEnd) => {
    const safeEnd = customEnd < customStart ? customStart : customEnd
    persist({ preset: 'custom', customStart, customEnd: safeEnd })
  }

  const value = useMemo(() => {
    const now = new Date()
    let startObj
    let endObj

    if (state.preset === 'today') {
      startObj = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
      endObj = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    } else if (state.preset === '7d' || state.preset === '30d' || state.preset === '90d') {
      const days = state.preset === '7d' ? 7 : state.preset === '30d' ? 30 : 90
      endObj = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
      startObj = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
      startObj.setDate(startObj.getDate() - (days - 1))
    } else {
      startObj = parseInputDate(state.customStart, false)
      endObj = parseInputDate(state.customEnd, true)
      if (endObj < startObj) {
        endObj = new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate(), 23, 59, 59, 999)
      }
    }

    const spanMs = Math.max(24 * 60 * 60 * 1000, endObj.getTime() - startObj.getTime() + 1)
    const prevEndObj = new Date(startObj.getTime() - 1)
    const prevStartObj = new Date(prevEndObj.getTime() - spanMs + 1)

    const startDate = toInputDate(startObj)
    const endDate = toInputDate(endObj)
    const prevStartDate = toInputDate(prevStartObj)
    const prevEndDate = toInputDate(prevEndObj)

    const fmtIN = (d) =>
      d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

    return {
      preset: state.preset,
      customStart: state.customStart,
      customEnd: state.customEnd,
      setPreset,
      setCustomRange,
      startDate,
      endDate,
      prevStartDate,
      prevEndDate,
      displayRange: `${fmtIN(startObj)} – ${fmtIN(endObj)}`,
      comparisonRange: `${fmtIN(prevStartObj)} – ${fmtIN(prevEndObj)}`,
      queryParams: {
        preset: state.preset,
        start_date: startDate,
        end_date: endDate,
      },
    }
  }, [state])

  return (
    <AdminDateRangeContext.Provider value={value}>
      {children}
    </AdminDateRangeContext.Provider>
  )
}

export function useAdminDateRange() {
  const ctx = useContext(AdminDateRangeContext)
  if (!ctx) {
    throw new Error('useAdminDateRange must be used inside AdminDateRangeProvider')
  }
  return ctx
}
