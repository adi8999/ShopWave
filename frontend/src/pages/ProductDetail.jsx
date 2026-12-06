import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ShoppingBag, ArrowLeft, Package } from 'lucide-react'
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
          <ArrowLeft size={15} /> Back to Catalogue
        </button>

        <div className="product-detail-grid">
          <div>
            <div className="product-detail-image-wrap">
              <ProductImage
                src={activeImage || product.image_url}
                alt={product.name}
                width={640}
                height={800}
                priority
                className="product-detail-image"
                wrapperStyle={{ width: '100%', height: '100%', display: 'block' }}
              />
            </div>

            {gallery.length > 1 && (
              <div className="product-detail-thumbs">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`product-detail-thumb-btn ${activeImage === imgUrl ? 'is-active' : ''}`}
                  >
                    <ProductImage
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      width={68}
                      height={84}
                      wrapperStyle={{ width: 68, height: 84, display: 'block' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-detail-info">
            <div className="product-detail-eyebrow">
              {product.category}
              {product.brand ? ` · ${product.brand}` : ''}
              {product.subcategory ? ` · ${product.subcategory}` : ''}
            </div>

            <h1 className="product-detail-name">{product.name}</h1>

            <div className="product-detail-rating">
              <span className="stars">{renderStars(product.rating)}</span>
              <span className="rating-value">{product.rating}</span>
              <span className="rating-count">({(product.review_count || 0).toLocaleString()} reviews)</span>
            </div>

            <div className="product-detail-price-row">
              <div className="product-detail-price">{formatPrice(effectivePrice)}</div>
              {discountPct > 0 && (
                <>
                  <span className="product-detail-list-price">{formatPrice(product.price)}</span>
                  <span className="product-detail-discount">{discountPct}% OFF</span>
                </>
              )}
            </div>

            <p className="product-detail-desc">{product.description}</p>

            {Array.isArray(product.tags) && product.tags.length > 0 && (
              <div className="product-detail-tags">
                {product.tags.map((tag) => (
                  <span key={tag} className="badge">{tag}</span>
                ))}
              </div>
            )}

            <div className="product-detail-stock">
              <Package size={15} />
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
                    type="button"
                    className="qty-btn"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >−</button>
                  <span className="qty-value">{quantity}</span>
                  <button
                    type="button"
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
              <ShoppingBag size={16} />
              {adding ? 'Adding...' : isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
          </div>
        </div>

        {related.length > 0 && (
          <section style={{ marginTop: 72 }}>
            <div className="section-header">
              <div>
                <h2 className="section-title">Related Objects</h2>
                <p className="section-subtitle">Also in {product.category}</p>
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
