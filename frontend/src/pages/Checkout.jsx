import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  MapPin,
  Wallet,
  Banknote,
  CheckCircle,
  ShoppingBag,
  ShieldCheck,
  Lock,
  AlertTriangle,
} from 'lucide-react'
import client from '../api/client'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import ProductImage from '../components/ProductImage'
import { formatPrice, getEffectivePrice } from '../utils/currency'
import {
  loadRazorpayScript,
  openRazorpayCheckout,
  generateIdempotencyKey,
} from '../utils/razorpay'
import toast from 'react-hot-toast'
import './Checkout.css'

const SAVED_ADDRESS_KEY = 'sw_saved_address'
const FREE_SHIPPING_THRESHOLD = 999
const FLAT_SHIPPING_FEE = 99
const TAX_RATE = 0.08
const DEFAULT_COD_FEE = 49

const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

function readSavedAddressLocal() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SAVED_ADDRESS_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeSavedAddressLocal(addr) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SAVED_ADDRESS_KEY, JSON.stringify(addr))
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeIndianPhone(raw) {
  let cleaned = String(raw || '').trim().replace(/[\s\-()]/g, '')
  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.slice(3)
  } else if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = cleaned.slice(2)
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = cleaned.slice(1)
  }
  return cleaned
}

export function validateShippingForm(form) {
  const errors = {}
  const name = (form.shipping_name || '').trim()
  const phone = normalizeIndianPhone(form.shipping_phone)
  const address = (form.shipping_address || '').trim()
  const city = (form.shipping_city || '').trim()
  const state = (form.shipping_state || '').trim()
  const pincode = (form.shipping_zip || '').trim()

  if (name.length < 2) errors.shipping_name = 'Enter your full name (at least 2 characters)'
  if (!/^[6-9]\d{9}$/.test(phone)) {
    errors.shipping_phone = 'Enter a valid 10-digit Indian mobile number'
  }
  if (address.length < 5) {
    errors.shipping_address = 'Enter a complete street address (at least 5 characters)'
  }
  if (city.length < 2) errors.shipping_city = 'Enter a valid city'
  if (!state) errors.shipping_state = 'Please select your state'
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    errors.shipping_zip = 'Enter a valid 6-digit pincode'
  }

  return { errors, normalizedPhone: phone, isValid: Object.keys(errors).length === 0 }
}

export default function Checkout() {
  const navigate = useNavigate()
  const { items, loading: cartLoading, totalPrice, clearCart } = useCart()
  const { user } = useAuth()

  const orderPlacedRef = useRef(false)
  const touchedRef = useRef({})
  const submittingRef = useRef(false)
  const idempotencyKeyRef = useRef(generateIdempotencyKey())

  const [paymentMethod, setPaymentMethod] = useState('razorpay')
  const [quote, setQuote] = useState(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [paymentStage, setPaymentStage] = useState('idle') // 'idle' | 'creating_order' | 'awaiting_modal' | 'verifying'
  const [submitError, setSubmitError] = useState(null)
  const [dismissNotice, setDismissNotice] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [prefilledFromAccount, setPrefilledFromAccount] = useState(false)

  const [form, setForm] = useState(() => {
    const localAddr = readSavedAddressLocal()
    return {
      shipping_name: localAddr?.shipping_name || user?.name || '',
      shipping_phone: localAddr?.shipping_phone || '',
      shipping_address: localAddr?.shipping_address || '',
      shipping_city: localAddr?.shipping_city || '',
      shipping_state: localAddr?.shipping_state || '',
      shipping_zip: localAddr?.shipping_zip || '',
    }
  })

  // Redirect to cart if cart is empty (unless order was just placed)
  useEffect(() => {
    if (!cartLoading && items.length === 0 && !orderPlacedRef.current) {
      navigate('/cart', { replace: true })
    }
  }, [cartLoading, items.length, navigate])

  // Pre-fill saved shipping address from the backend account history
  useEffect(() => {
    let cancelled = false
    client
      .get('/orders/saved-address')
      .then(({ data }) => {
        if (cancelled) return
        if (!data || Array.isArray(data) || typeof data !== 'object') return
        const hasAnyField = Boolean(data.address || data.phone || data.city || data.state || data.pincode)
        setForm((prev) => ({
          shipping_name: touchedRef.current.shipping_name ? prev.shipping_name : (prev.shipping_name || data.name || ''),
          shipping_phone: touchedRef.current.shipping_phone ? prev.shipping_phone : (prev.shipping_phone || data.phone || ''),
          shipping_address: touchedRef.current.shipping_address ? prev.shipping_address : (prev.shipping_address || data.address || ''),
          shipping_city: touchedRef.current.shipping_city ? prev.shipping_city : (prev.shipping_city || data.city || ''),
          shipping_state: touchedRef.current.shipping_state ? prev.shipping_state : (prev.shipping_state || data.state || ''),
          shipping_zip: touchedRef.current.shipping_zip ? prev.shipping_zip : (prev.shipping_zip || data.pincode || ''),
        }))
        if (hasAnyField) setPrefilledFromAccount(true)
      })
      .catch(() => {
        // Silent fallback when user has no prior orders or request is unmocked
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Fetch authoritative server-side totals (subtotal, shipping, tax, COD fee, stock check)
  useEffect(() => {
    if (items.length === 0) return
    idempotencyKeyRef.current = generateIdempotencyKey()
    let cancelled = false
    setQuoteLoading(true)
    client
      .get('/orders/quote', { params: { payment_method: paymentMethod } })
      .then(({ data }) => {
        if (cancelled) return
        if (data && !Array.isArray(data) && data.total !== undefined) {
          setQuote(data)
        } else {
          setQuote(null)
        }
      })
      .catch(() => {
        if (!cancelled) setQuote(null)
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [items, paymentMethod])

  // Preload Razorpay Checkout script when Razorpay is selected
  useEffect(() => {
    if (paymentMethod === 'razorpay' && items.length > 0) {
      loadRazorpayScript()
    }
  }, [paymentMethod, items.length])

  const updateField = (field) => (e) => {
    touchedRef.current[field] = true
    idempotencyKeyRef.current = generateIdempotencyKey()
    const value = field === 'shipping_zip' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value
    setForm((prev) => ({ ...prev, [field]: value }))
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
    if (submitError) setSubmitError(null)
    if (dismissNotice) setDismissNotice(null)
  }

  // Fallback client preview when server quote is loading or unmocked in isolated tests
  const fallbackSubtotal = totalPrice
  const fallbackShipping = fallbackSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE
  const fallbackTax = Math.round(fallbackSubtotal * TAX_RATE * 100) / 100
  const fallbackCodFee = paymentMethod === 'cod' ? DEFAULT_COD_FEE : 0
  const fallbackTotal = fallbackSubtotal + fallbackShipping + fallbackTax + fallbackCodFee

  const displaySubtotal = quote ? Number(quote.subtotal) : fallbackSubtotal
  const displayShipping = quote ? Number(quote.shipping) : fallbackShipping
  const displayTax = quote ? Number(quote.tax) : fallbackTax
  const displayCodFee = quote ? Number(quote.cod_fee) : fallbackCodFee
  const displayTotal = quote ? Number(quote.total) : fallbackTotal

  const stockIssues = Array.isArray(quote?.issues) ? quote.issues : []
  const codDisabled = Boolean(quote && quote.cod_available === false)
  const addressComplete = validateShippingForm(form).isValid

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submittingRef.current) return
    setSubmitError(null)
    setDismissNotice(null)

    const { errors, normalizedPhone, isValid } = validateShippingForm(form)
    if (!isValid) {
      setFieldErrors(errors)
      const firstErr = Object.values(errors)[0]
      toast.error(firstErr)
      return
    }

    if (stockIssues.length > 0) {
      toast.error('Please update out-of-stock items in your cart first')
      return
    }

    const payload = {
      shipping_name: form.shipping_name.trim(),
      shipping_phone: normalizedPhone,
      shipping_address: form.shipping_address.trim(),
      shipping_city: form.shipping_city.trim(),
      shipping_state: form.shipping_state.trim(),
      shipping_zip: form.shipping_zip.trim(),
    }
    writeSavedAddressLocal(payload)

    submittingRef.current = true
    setSubmitLoading(true)

    if (paymentMethod === 'razorpay') {
      setPaymentStage('creating_order')
      try {
        const { data: orderData } = await client.post('/payment/create-order', {
          shipping_address: {
            name: payload.shipping_name,
            phone: payload.shipping_phone,
            address: payload.shipping_address,
            city: payload.shipping_city,
            state: payload.shipping_state,
            pincode: payload.shipping_zip,
          },
          idempotency_key: idempotencyKeyRef.current,
        })

        const sdkLoaded = await loadRazorpayScript()
        if (!sdkLoaded) {
          throw new Error('Unable to load Razorpay Checkout. Check your internet connection or ad-blocker and try again.')
        }

        setPaymentStage('awaiting_modal')
        let failedInModal = false

        openRazorpayCheckout(orderData, {
          onSuccess: async (rzpResponse) => {
            setPaymentStage('verifying')
            setSubmitLoading(true)
            try {
              const { data: verified } = await client.post('/payment/verify', {
                order_id: orderData.order_id,
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              })
              orderPlacedRef.current = true
              await clearCart()
              toast.success('Payment successful! Order confirmed.')
              navigate(`/order-success/${verified.order_id}`)
            } catch (verifyErr) {
              if (verifyErr.response?.status === 409) {
                idempotencyKeyRef.current = generateIdempotencyKey()
              }
              const msg =
                verifyErr.response?.data?.detail ||
                'Payment verification failed. If money was debited, your order will update automatically.'
              setSubmitError(msg)
              toast.error(msg)
            } finally {
              submittingRef.current = false
              setSubmitLoading(false)
              setPaymentStage('idle')
            }
          },
          onFailure: (rzpError) => {
            failedInModal = true
            const reason =
              rzpError?.description ||
              rzpError?.reason ||
              'Payment failed. Your cart is intact — please retry or choose another payment method.'
            setSubmitError(reason)
            toast.error(reason)
            submittingRef.current = false
            setSubmitLoading(false)
            setPaymentStage('idle')
          },
          onDismiss: () => {
            submittingRef.current = false
            setSubmitLoading(false)
            setPaymentStage('idle')
            if (!failedInModal && !orderPlacedRef.current) {
              setDismissNotice('Payment window closed. Your cart items are still saved — click Retry Payment whenever you are ready.')
            }
          },
        })
      } catch (err) {
        const msg = err.response?.data?.detail || err.message || 'Could not initiate payment. Please try again.'
        setSubmitError(msg)
        toast.error(msg)
        submittingRef.current = false
        setSubmitLoading(false)
        setPaymentStage('idle')
      }
      return
    }

    // Cash on Delivery (POST /api/orders/cod)
    try {
      const { data: order } = await client.post('/orders/cod', {
        shipping_address: {
          name: payload.shipping_name,
          phone: payload.shipping_phone,
          address: payload.shipping_address,
          city: payload.shipping_city,
          state: payload.shipping_state,
          pincode: payload.shipping_zip,
        },
        idempotency_key: idempotencyKeyRef.current,
      })

      const placedId = order.order_id ?? order.id
      orderPlacedRef.current = true
      await clearCart()
      toast.success('Cash on Delivery order placed!')
      navigate(`/order-success/${placedId}`)
    } catch (err) {
      if (err.response?.status === 409) {
        idempotencyKeyRef.current = generateIdempotencyKey()
      }
      const msg = err.response?.data?.detail || 'Could not place Cash on Delivery order. Please try again.'
      setSubmitError(msg)
      toast.error(msg)
    } finally {
      submittingRef.current = false
      setSubmitLoading(false)
    }
  }

  if (cartLoading) {
    return (
      <div className="loading-spinner page">
        <div className="spinner" />
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="container page page-fade">
        <div className="empty-state">
          <ShoppingBag size={64} style={{ margin: '0 auto 16px', color: 'var(--text-muted)' }} />
          <h3>Your cart is empty</h3>
          <p>Add items to your cart before proceeding to checkout.</p>
          <Link to="/cart" className="btn btn-primary" style={{ marginTop: 20 }}>
            Back to Cart
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="checkout-page page page-fade">
      <div className="container">
        <h1 className="section-title" style={{ marginBottom: 20 }}>Checkout</h1>

        {/* 3-Step Indicator */}
        <div className="checkout-steps" aria-label="Checkout steps">
          <div className={`checkout-step ${addressComplete ? 'done' : 'active'}`}>
            <span className="checkout-step-num">{addressComplete ? '✓' : '1'}</span>
            <span>Shipping Address</span>
          </div>
          <div className="checkout-step-divider" />
          <div className={`checkout-step ${addressComplete ? 'active' : ''}`}>
            <span className="checkout-step-num">2</span>
            <span>Payment Method</span>
          </div>
          <div className="checkout-step-divider" />
          <div className={`checkout-step ${paymentStage !== 'idle' ? 'active' : ''}`}>
            <span className="checkout-step-num">3</span>
            <span>Review & Pay</span>
          </div>
        </div>

        <form className="checkout-layout" onSubmit={handleSubmit} noValidate>
          <div className="checkout-forms">
            {dismissNotice && !submitError && (
              <div className="checkout-alert checkout-alert-info" role="status">
                <CheckCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{dismissNotice}</span>
              </div>
            )}
            {submitError && (
              <div className="checkout-alert checkout-alert-danger" role="alert">
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{submitError}</span>
              </div>
            )}

            {/* Step 1: Shipping Address */}
            <div className="checkout-section card">
              <div className="checkout-section-header">
                <div className="checkout-section-title-group">
                  <div className="checkout-section-icon"><MapPin size={18} /></div>
                  <h2>Shipping Information</h2>
                </div>
                {prefilledFromAccount && (
                  <span className="badge badge-success">Saved address loaded</span>
                )}
              </div>

              <div className="checkout-fields">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="shipping-name">Full Name</label>
                    <input
                      className={`form-input ${fieldErrors.shipping_name ? 'input-error' : ''}`}
                      id="shipping-name"
                      placeholder="Aarav Sharma"
                      value={form.shipping_name}
                      onChange={updateField('shipping_name')}
                      required
                    />
                    {fieldErrors.shipping_name && (
                      <span className="field-error" role="alert">{fieldErrors.shipping_name}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="shipping-phone">Mobile Number (India)</label>
                    <input
                      className={`form-input ${fieldErrors.shipping_phone ? 'input-error' : ''}`}
                      id="shipping-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="9876543210"
                      value={form.shipping_phone}
                      onChange={updateField('shipping_phone')}
                      required
                    />
                    {fieldErrors.shipping_phone && (
                      <span className="field-error" role="alert">{fieldErrors.shipping_phone}</span>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="shipping-address">Street Address</label>
                  <input
                    className={`form-input ${fieldErrors.shipping_address ? 'input-error' : ''}`}
                    id="shipping-address"
                    placeholder="Flat 402, Green Park Residency, MG Road"
                    value={form.shipping_address}
                    onChange={updateField('shipping_address')}
                    required
                  />
                  {fieldErrors.shipping_address && (
                    <span className="field-error" role="alert">{fieldErrors.shipping_address}</span>
                  )}
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="shipping-city">City</label>
                    <input
                      className={`form-input ${fieldErrors.shipping_city ? 'input-error' : ''}`}
                      id="shipping-city"
                      placeholder="Mumbai"
                      value={form.shipping_city}
                      onChange={updateField('shipping_city')}
                      required
                    />
                    {fieldErrors.shipping_city && (
                      <span className="field-error" role="alert">{fieldErrors.shipping_city}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="shipping-state">State / UT</label>
                    <select
                      className={`form-input ${fieldErrors.shipping_state ? 'input-error' : ''}`}
                      id="shipping-state"
                      value={form.shipping_state}
                      onChange={updateField('shipping_state')}
                      required
                    >
                      <option value="">Select state</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    {fieldErrors.shipping_state && (
                      <span className="field-error" role="alert">{fieldErrors.shipping_state}</span>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="shipping-zip">6-Digit Pincode</label>
                  <input
                    className={`form-input ${fieldErrors.shipping_zip ? 'input-error' : ''}`}
                    id="shipping-zip"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="400001"
                    value={form.shipping_zip}
                    onChange={updateField('shipping_zip')}
                    required
                  />
                  {fieldErrors.shipping_zip && (
                    <span className="field-error" role="alert">{fieldErrors.shipping_zip}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Step 2: Payment Method Selection */}
            <div className="checkout-section card">
              <div className="checkout-section-header">
                <div className="checkout-section-title-group">
                  <div className="checkout-section-icon"><Wallet size={18} /></div>
                  <h2>Payment Method</h2>
                </div>
              </div>

              <div className="payment-methods-list">
                <label
                  htmlFor="payment-method-razorpay"
                  className={`payment-method-card ${paymentMethod === 'razorpay' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    id="payment-method-razorpay"
                    className="payment-method-radio"
                    value="razorpay"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                  />
                  <div className="payment-method-body">
                    <div className="payment-method-top">
                      <span className="payment-method-title">
                        UPI, Cards, Netbanking & Wallets
                      </span>
                      <span className="badge badge-accent">Instant · Zero Extra Fee</span>
                    </div>
                    <p className="payment-method-desc">
                      Secured by Razorpay — pay via Google Pay, PhonePe, Paytm, RuPay, Visa, Mastercard, or Netbanking.
                    </p>
                    <div className="payment-method-badges">
                      <span className="payment-pill">UPI</span>
                      <span className="payment-pill">Cards</span>
                      <span className="payment-pill">Netbanking</span>
                      <span className="payment-pill">Wallets</span>
                    </div>
                  </div>
                </label>

                <label
                  htmlFor="payment-method-cod"
                  className={`payment-method-card ${paymentMethod === 'cod' ? 'selected' : ''} ${codDisabled ? 'disabled' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    id="payment-method-cod"
                    className="payment-method-radio"
                    value="cod"
                    disabled={codDisabled}
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                  />
                  <div className="payment-method-body">
                    <div className="payment-method-top">
                      <span className="payment-method-title">
                        <Banknote size={16} /> Cash on Delivery
                      </span>
                      <span className="payment-pill">+{formatPrice(DEFAULT_COD_FEE)} COD fee</span>
                    </div>
                    <p className="payment-method-desc">
                      {codDisabled
                        ? quote.cod_message
                        : 'Pay with cash or UPI scanner right at your doorstep.'}
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="checkout-summary">
            <div className="card" style={{ padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>Order Summary</h2>
                {quoteLoading && (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Recalculating...</span>
                )}
              </div>

              {stockIssues.length > 0 && (
                <div className="checkout-alert checkout-alert-danger" role="alert">
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    {stockIssues.map((iss) => (
                      <div key={iss.product_id}>
                        <strong>{iss.name}</strong>: requested {iss.requested}, only {iss.available} left.
                      </div>
                    ))}
                    <Link to="/cart" style={{ color: '#fff', textDecoration: 'underline', display: 'inline-block', marginTop: 4 }}>
                      Return to Cart
                    </Link>
                  </div>
                </div>
              )}

              <div className="checkout-items">
                {items.map((item) => (
                  <div key={item.id} className="checkout-item">
                    <ProductImage
                      src={item.product?.image_url}
                      alt={item.product?.name || 'Order item'}
                      width={56}
                      height={56}
                      className="checkout-item-img"
                      wrapperStyle={{ width: 56, height: 56, borderRadius: 8, flexShrink: 0 }}
                    />
                    <div className="checkout-item-info">
                      <p className="checkout-item-name">{item.product?.name}</p>
                      <p className="checkout-item-qty">×{item.quantity}</p>
                    </div>
                    <span className="checkout-item-price">
                      {formatPrice(getEffectivePrice(item.product) * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="divider" />
              <div className="cart-summary-rows">
                <div className="cart-summary-row">
                  <span>Subtotal</span>
                  <span>{formatPrice(displaySubtotal)}</span>
                </div>
                <div className="cart-summary-row">
                  <span>Shipping</span>
                  <span style={{ color: displayShipping === 0 ? 'var(--success)' : undefined }}>
                    {displayShipping === 0 ? 'FREE' : formatPrice(displayShipping)}
                  </span>
                </div>
                <div className="cart-summary-row">
                  <span>Tax (8%)</span>
                  <span>{formatPrice(displayTax)}</span>
                </div>
                {paymentMethod === 'cod' && (
                  <div className="cart-summary-row">
                    <span>COD Handling Fee</span>
                    <span>{formatPrice(displayCodFee)}</span>
                  </div>
                )}
                <div className="divider" style={{ margin: '8px 0' }} />
                <div className="cart-summary-row total">
                  <span>Total</span>
                  <span>{formatPrice(displayTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg btn-full"
                id="place-order-btn"
                disabled={submitLoading || stockIssues.length > 0 || (paymentMethod === 'cod' && codDisabled)}
                style={{ marginTop: 20 }}
              >
                <CheckCircle size={18} />
                {paymentStage === 'creating_order'
                  ? 'Initializing Razorpay...'
                  : paymentStage === 'awaiting_modal'
                    ? 'Complete Payment in Modal...'
                    : paymentStage === 'verifying'
                      ? 'Verifying Payment...'
                      : submitLoading
                        ? 'Placing Order...'
                        : paymentMethod === 'cod'
                          ? `Place COD Order — ${formatPrice(displayTotal)}`
                          : `${dismissNotice || submitError ? 'Retry Payment' : 'Proceed to Pay'} — ${formatPrice(displayTotal)}`}
              </button>

              <div className="checkout-security-note">
                <Lock size={13} color="var(--success)" />
                <span>256-bit SSL encrypted · Prices verified on server</span>
                <ShieldCheck size={13} color="var(--success)" />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
