import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, User, Zap, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { formatApiError } from '../api/client'
import toast from 'react-hot-toast'
import './Auth.css'

export default function Register() {
  const { signup } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    if (form.password !== form.confirm) {
      const msg = 'Passwords do not match'
      setErrorMsg(msg)
      toast.error(msg)
      return
    }
    if (form.password.length < 8) {
      const msg = 'Password must be at least 8 characters'
      setErrorMsg(msg)
      toast.error(msg)
      return
    }
    if (!/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/\d/.test(form.password)) {
      const msg = 'Password must include uppercase, lowercase, and a number'
      setErrorMsg(msg)
      toast.error(msg)
      return
    }
    setLoading(true)
    try {
      await signup(form.name.trim(), form.email.trim(), form.password)
      toast.success('Account created! Welcome to ShopWave 🎉')
      navigate('/')
    } catch (err) {
      const msg = formatApiError(err, 'Signup failed')
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page page-fade">
      <div className="auth-container">
        <div className="auth-logo">
          <div className="auth-logo-icon"><Zap size={22} fill="currentColor" /></div>
          <span>ShopWave</span>
        </div>

        <div className="auth-card card">
          <div className="auth-header">
            <h1 className="auth-title">Create account</h1>
            <p className="auth-subtitle">Join ShopWave and start shopping today</p>
          </div>

          {errorMsg && (
            <div role="alert" style={{ color: '#ef4444', marginBottom: 14, fontSize: 13 }}>
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <div className="input-icon-wrap">
                <User size={16} className="input-icon" />
                <input
                  className="form-input input-with-icon"
                  id="register-name"
                  type="text"
                  placeholder="John Doe"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="input-icon-wrap">
                <Mail size={16} className="input-icon" />
                <input
                  className="form-input input-with-icon"
                  id="register-email"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} className="input-icon" />
                <input
                  className="form-input input-with-icon input-with-icon-right"
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="8+ chars, upper, lower & number"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} className="input-icon" />
                <input
                  className="form-input input-with-icon"
                  id="register-confirm"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Repeat your password"
                  value={form.confirm}
                  onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              id="register-submit-btn"
              disabled={loading}
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="auth-footer-text">
            Already have an account?{' '}
            <Link to="/login" className="auth-link">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
