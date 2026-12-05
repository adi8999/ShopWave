import { useEffect, useState } from 'react'
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Zap,
  Calendar,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { DATE_PRESETS, useAdminDateRange } from '../../context/AdminDateRangeContext'
import './AdminLayout.css'

export const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, end: false },
  { to: '/admin/products', label: 'Products', icon: Package, end: false },
  { to: '/admin/customers', label: 'Customers', icon: Users, end: false },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
]

function resolveSectionTitle(pathname) {
  if (pathname === '/admin' || pathname === '/admin/') return 'Overview'
  if (pathname.startsWith('/admin/orders')) return 'Orders Management'
  if (pathname.startsWith('/admin/products')) return 'Products & Inventory'
  if (pathname.startsWith('/admin/customers')) return 'Customers'
  if (pathname.startsWith('/admin/analytics')) return 'Analytics & Funnels'
  if (pathname.startsWith('/admin/settings')) return 'Settings & Audit Log'
  return 'Admin Dashboard'
}

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const {
    preset,
    customStart,
    customEnd,
    setPreset,
    setCustomRange,
    displayRange,
    comparisonRange,
  } = useAdminDateRange()

  // Inject <meta name="robots" content="noindex, nofollow" /> on all /admin/* pages
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]')
    const created = !meta
    const prevContent = meta ? meta.getAttribute('content') : null
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'robots')
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', 'noindex, nofollow')

    return () => {
      if (created && meta.parentNode) {
        meta.parentNode.removeChild(meta)
      } else if (meta && prevContent !== null) {
        meta.setAttribute('content', prevContent)
      }
    }
  }, [])

  // Close mobile drawer on route change or Escape key
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const pageTitle = resolveSectionTitle(location.pathname)
  const avatarInitial = (user?.name || user?.email || 'A').charAt(0).toUpperCase()

  return (
    <div className="admin-shell">
      {/* Mobile Backdrop */}
      {drawerOpen && (
        <div
          className="admin-drawer-backdrop"
          data-testid="admin-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Sidebar / Mobile Drawer */}
      <aside
        className={`admin-sidebar ${drawerOpen ? 'open' : ''}`}
        aria-label="Admin navigation"
        id="admin-sidebar"
      >
        <div className="admin-sidebar-brand">
          <Link to="/admin" className="admin-brand-link">
            <span className="admin-brand-icon">
              <Zap size={17} fill="currentColor" />
            </span>
            <span>ShopWave</span>
            <span className="admin-brand-tag">Admin</span>
          </Link>
          <button
            type="button"
            className="admin-drawer-close"
            aria-label="Close navigation drawer"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-nav">
          <span className="admin-nav-section-label">Store Operations</span>
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `admin-nav-item ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-store-link">
            <span>View Storefront</span>
            <ExternalLink size={14} />
          </Link>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-drawer-btn"
              id="admin-drawer-toggle"
              aria-label="Open navigation drawer"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={19} />
            </button>
            <div>
              <h1 className="admin-page-title">{pageTitle}</h1>
              <p className="admin-page-range-sub">
                {displayRange} · vs {comparisonRange}
              </p>
            </div>
          </div>

          <div className="admin-topbar-right">
            {/* Global Date Range Selector */}
            <div className="admin-date-bar" role="group" aria-label="Date range selector">
              <Calendar
                size={14}
                style={{ marginLeft: 8, marginRight: 4, color: 'var(--text-muted)' }}
              />
              {DATE_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  id={`admin-date-preset-${item.id}`}
                  className={`admin-date-pill ${preset === item.id ? 'active' : ''}`}
                  onClick={() => setPreset(item.id)}
                >
                  {item.label}
                </button>
              ))}
              {preset === 'custom' && (
                <div className="admin-custom-dates">
                  <input
                    type="date"
                    aria-label="Custom start date"
                    className="admin-date-input"
                    value={customStart}
                    max={customEnd}
                    onChange={(e) => setCustomRange(e.target.value, customEnd)}
                  />
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>to</span>
                  <input
                    type="date"
                    aria-label="Custom end date"
                    className="admin-date-input"
                    value={customEnd}
                    min={customStart}
                    onChange={(e) => setCustomRange(customStart, e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Admin Profile & Logout */}
            <div className="admin-user-bar">
              <div className="admin-user-avatar" aria-hidden="true">
                {avatarInitial}
              </div>
              <div className="admin-user-meta">
                <span className="admin-user-name">{user?.name || 'Admin'}</span>
                <span className="admin-user-role">{user?.role || 'admin'}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                id="admin-logout-btn"
                onClick={handleLogout}
              >
                <LogOut size={14} /> Log Out
              </button>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
