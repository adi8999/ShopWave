import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ShoppingBag, LogOut, Menu, X, Package, Shield, ChevronDown } from 'lucide-react'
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
  const userMenuRef = useRef(null)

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
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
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
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="navbar-logo">
          ShopWave
        </Link>

        <nav className={`navbar-links ${mobileOpen ? 'open' : ''}`} aria-label="Primary">
          <Link
            to="/"
            className={`nav-link ${isActive('/') ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            Index
          </Link>
          <Link
            to="/products"
            className={`nav-link ${isActive('/products') ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            Catalogue
          </Link>

          <div className="nav-cat-dropdown-wrap" ref={catMenuRef}>
            <button
              type="button"
              className={`nav-link nav-dropdown-btn ${location.pathname.startsWith('/category/') ? 'active' : ''}`}
              id="navbar-categories-btn"
              onClick={() => setCatMenuOpen((o) => !o)}
            >
              <span>Departments</span>
              <ChevronDown size={13} />
            </button>
            {catMenuOpen && (
              <div className="user-dropdown nav-departments-menu">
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
                      className="user-dropdown-item nav-dept-item"
                      onClick={() => { setCatMenuOpen(false); setMobileOpen(false) }}
                    >
                      <span>{cat.name}</span>
                      {typeof cat.product_count === 'number' && (
                        <span className="nav-dept-count">{cat.product_count}</span>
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
            <span>Concierge</span>
          </button>

          {isLoggedIn && (
            <Link
              to="/orders"
              className={`nav-link ${isActive('/orders') ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              Orders
            </Link>
          )}

          {(user?.role === 'admin' || user?.is_admin) && (
            <Link
              to="/admin"
              className={`nav-link admin-nav-link ${isActive('/admin') ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              Admin
            </Link>
          )}
        </nav>

        <div className="navbar-actions">
          <Link to="/cart" className="navbar-cart-btn" id="navbar-cart-btn" aria-label="Shopping bag">
            <ShoppingBag size={18} strokeWidth={1.6} />
            <span className="navbar-cart-label">Bag</span>
            {totalItems > 0 && (
              <span className="cart-badge">{totalItems}</span>
            )}
          </Link>

          {isLoggedIn ? (
            <div className="user-menu-wrapper" ref={userMenuRef}>
              <button
                className="user-avatar-btn"
                id="user-menu-btn"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                aria-label="Account menu"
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
                    <Package size={14} /> My Orders
                  </Link>
                  {(user?.role === 'admin' || user?.is_admin) && (
                    <Link to="/admin" className="user-dropdown-item admin-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                      <Shield size={14} /> Admin Panel
                    </Link>
                  )}
                  <button className="user-dropdown-item danger" id="logout-btn" onClick={handleLogout}>
                    <LogOut size={14} /> Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons">
              <Link to="/login" className="nav-auth-link">Sign In</Link>
              <Link to="/register" className="btn btn-primary btn-sm" id="signup-btn">Register</Link>
            </div>
          )}

          <button
            className="hamburger"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  )
}
