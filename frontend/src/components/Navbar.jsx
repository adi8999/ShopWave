import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ShoppingCart, LogOut, Menu, X, Package, Zap, Shield, Sparkles, ChevronDown } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import client from '../api/client'
import './Navbar.css'

export default function Navbar() {
  const { user, logout, isLoggedIn } = useAuth()
  const { totalItems } = useCart()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [catMenuOpen, setCatMenuOpen] = useState(false)
  const [categories, setCategories] = useState([])
  const catMenuRef = useRef(null)

  useEffect(() => {
    client.get('/categories')
      .then(({ data }) => {
        if (Array.isArray(data)) setCategories(data)
      })
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target)) {
        setCatMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/')
    setUserMenuOpen(false)
  }

  const isActive = (path) => location.pathname === path

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        {/* Logo */}
        <Link to="/" className="navbar-logo">
          <div className="navbar-logo-icon">
            <Zap size={18} fill="currentColor" />
          </div>
          <span>ShopWave</span>
        </Link>

        {/* Center nav links */}
        <div className={`navbar-links ${mobileOpen ? 'open' : ''}`}>
          <Link to="/" className={`nav-link ${isActive('/') ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Home</Link>
          <Link to="/products" className={`nav-link ${isActive('/products') ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Products</Link>

          {/* Categories Dropdown */}
          <div className="nav-cat-dropdown-wrap" ref={catMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className={`nav-link ${location.pathname.startsWith('/category/') ? 'active' : ''}`}
              id="navbar-categories-btn"
              onClick={() => setCatMenuOpen((o) => !o)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'transparent', border: 'none', cursor: 'pointer' }}
            >
              <span>Categories</span>
              <ChevronDown size={14} />
            </button>
            {catMenuOpen && (
              <div
                className="user-dropdown"
                style={{ left: 0, right: 'auto', minWidth: 220, zIndex: 120 }}
              >
                {categories.length === 0 ? (
                  <Link
                    to="/products"
                    className="user-dropdown-item"
                    onClick={() => { setCatMenuOpen(false); setMobileOpen(false) }}
                  >
                    All Products
                  </Link>
                ) : (
                  categories.map((cat) => (
                    <Link
                      key={cat.slug}
                      to={`/category/${cat.slug}`}
                      className="user-dropdown-item"
                      onClick={() => { setCatMenuOpen(false); setMobileOpen(false) }}
                      style={{ justifyContent: 'space-between' }}
                    >
                      <span>{cat.name}</span>
                      {typeof cat.product_count === 'number' && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cat.product_count}</span>
                      )}
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="nav-link nav-ai-trigger"
            id="navbar-ai-assistant-btn"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('open-shopwave-chat'))
              setMobileOpen(false)
            }}
          >
            <Sparkles size={14} className="nav-sparkle-spin" />
            <span>AI Assistant</span>
          </button>
          {isLoggedIn && (
            <Link to="/orders" className={`nav-link ${isActive('/orders') ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>My Orders</Link>
          )}
          {(user?.role === 'admin' || user?.is_admin) && (
            <Link to="/admin" className={`nav-link admin-nav-link ${isActive('/admin') ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
              <Shield size={14} /> Admin
            </Link>
          )}
        </div>

        {/* Right actions */}
        <div className="navbar-actions">
          <Link to="/cart" className="navbar-cart-btn" id="navbar-cart-btn">
            <ShoppingCart size={20} />
            {totalItems > 0 && (
              <span className="cart-badge">{totalItems}</span>
            )}
          </Link>

          {isLoggedIn ? (
            <div className="user-menu-wrapper">
              <button
                className="user-avatar-btn"
                id="user-menu-btn"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
              >
                <div className="user-avatar">
                  {user?.name?.charAt(0).toUpperCase()}
                </div>
              </button>
              {userMenuOpen && (
                <div className="user-dropdown">
                  <div className="user-dropdown-header">
                    <p className="user-dropdown-name">{user?.name}</p>
                    <p className="user-dropdown-email">{user?.email}</p>
                  </div>
                  <div className="user-dropdown-divider" />
                  <Link to="/orders" className="user-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                    <Package size={15} /> My Orders
                  </Link>
                  {(user?.role === 'admin' || user?.is_admin) && (
                    <Link to="/admin" className="user-dropdown-item admin-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                      <Shield size={15} /> Admin Panel
                    </Link>
                  )}
                  <button className="user-dropdown-item danger" id="logout-btn" onClick={handleLogout}>
                    <LogOut size={15} /> Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons">
              <Link to="/login" className="btn btn-ghost btn-sm">Log In</Link>
              <Link to="/register" className="btn btn-primary btn-sm" id="signup-btn">Sign Up</Link>
            </div>
          )}

          <button className="hamburger" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </nav>
  )
}
