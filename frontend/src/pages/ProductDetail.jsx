import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ShoppingCart, ArrowLeft, Package } from 'lucide-react'
import client from '../api/client'
import { useCart } from '../context/CartContext'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import { formatPrice, getEffectivePrice, getDiscountPercent } from '../utils/currency'
import './ProductDetail.css'

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addToCart } = useCart()
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [activeImage, setActiveImage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    setQuantity(1)
    client
      .get(`/products/${id}`)
      .then(({ data }) => {
        setProduct(data)
        const gallery = Array.isArray(data.images) && data.images.length > 0
          ? data.images
          : (data.image_url ? [data.image_url] : [])
        setActiveImage(gallery[0] || '')
        return client.get(`/products/${id}/related?limit=4`)
      })
      .then((res) => {
        if (res && Array.isArray(res.data)) setRelated(res.data)
      })
      .catch((err) => {
        setError(err.response?.data?.detail || 'Product not found.')
        setProduct(null)
      })
      .finally(() => setLoading(false))
  }, [id])

  const renderStars = (rating) => {
    const r = Math.min(5, Math.max(0, Number(rating) || 0))
    return '★'.repeat(Math.floor(r)) + '☆'.repeat(5 - Math.floor(r))
  }

  const handleAddToCart = async () => {
    setAdding(true)
    await addToCart(product.id, quantity, product)
    setAdding(false)
  }

  if (loading) return <div className="loading-spinner page"><div className="spinner" /></div>
  if (error || !product) {
    return (
      <div className="container page">
        <div className="empty-state">
          <h3>{error || 'Product not found'}</h3>
          <Link to="/products" className="btn btn-primary" style={{ marginTop: 16 }}>
            Browse Products
          </Link>
        </div>
      </div>
    )
  }

  const isOutOfStock = product.stock === 0
  const effectivePrice = getEffectivePrice(product)
  const discountPct = getDiscountPercent(product)
  const gallery = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : (product.image_url ? [product.image_url] : [])

  return (
    <div className="product-detail-page page page-fade">
      <div className="container">
        <button className="btn btn-ghost btn-sm back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Back
        </button>

        <div className="product-detail-grid">
          {/* Image Gallery */}
          <div>
            <div className="product-detail-image-wrap">
              <ProductImage
                src={activeImage || product.image_url}
                alt={product.name}
                width={640}
                height={640}
                priority
                className="product-detail-image"
                wrapperStyle={{ width: '100%', height: '100%', display: 'block' }}
              />
              <div className="product-detail-badges">
                <span className="badge badge-accent">{product.category}</span>
                {discountPct > 0 && (
                  <span
                    className="badge"
                    style={{
                      background: 'rgba(16, 217, 126, 0.18)',
                      color: '#10d97e',
                      border: '1px solid rgba(16, 217, 126, 0.35)',
                    }}
                  >
                    {discountPct}% OFF
                  </span>
                )}
                {isOutOfStock && (
                  <span
                    className="badge"
                    style={{
                      background: 'var(--danger-bg)',
                      color: 'var(--danger)',
                      border: '1px solid rgba(239,68,68,0.2)',
                    }}
                  >
                    Out of Stock
                  </span>
                )}
              </div>
            </div>

            {gallery.length > 1 && (
              <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    style={{
                      padding: 0,
                      borderRadius: 8,
                      overflow: 'hidden',
                      border: activeImage === imgUrl ? '2px solid var(--accent)' : '1px solid var(--border)',
                      cursor: 'pointer',
                      background: 'transparent',
                    }}
                  >
                    <ProductImage
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      width={64}
                      height={64}
                      wrapperStyle={{ width: 64, height: 64, display: 'block' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="product-detail-info">
            {product.brand && (
              <span style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: 'var(--accent-light)', fontWeight: 700 }}>
                {product.brand} {product.subcategory ? `· ${product.subcategory}` : ''}
              </span>
            )}
            <h1 className="product-detail-name">{product.name}</h1>

            <div className="product-detail-rating">
              <span className="stars">{renderStars(product.rating)}</span>
              <span className="rating-value">{product.rating}</span>
              <span className="rating-count">({(product.review_count || 0).toLocaleString()} reviews)</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
              <div className="product-detail-price">{formatPrice(effectivePrice)}</div>
              {discountPct > 0 && (
                <span style={{ fontSize: 16, color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                  {formatPrice(product.price)}
                </span>
              )}
            </div>

            <p className="product-detail-desc">{product.description}</p>

            {Array.isArray(product.tags) && product.tags.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                {product.tags.map((tag) => (
                  <span key={tag} className="badge" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="divider" />

            <div className="product-detail-stock">
              <Package size={16} />
              {isOutOfStock ? (
                <span style={{ color: 'var(--danger)' }}>Out of stock</span>
              ) : (
                <span style={{ color: 'var(--success)' }}>
                  In stock — {product.stock} available
                </span>
              )}
            </div>

            {!isOutOfStock && (
              <div className="quantity-selector">
                <label className="form-label">Quantity</label>
                <div className="quantity-controls">
                  <button
                    className="qty-btn"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >−</button>
                  <span className="qty-value">{quantity}</span>
                  <button
                    className="qty-btn"
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  >+</button>
                </div>
              </div>
            )}

            <button
              className="btn btn-primary btn-lg btn-full"
              id="add-to-cart-detail-btn"
              onClick={handleAddToCart}
              disabled={isOutOfStock || adding}
            >
              <ShoppingCart size={18} />
              {adding ? 'Adding...' : isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="section" style={{ marginTop: 48 }}>
            <div className="section-header">
              <div>
                <h2 className="section-title">Related Products</h2>
                <p className="section-subtitle">More from {product.category}</p>
              </div>
            </div>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
