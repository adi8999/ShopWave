import { Link } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '../context/CartContext'
import ProductImage from './ProductImage'
import { formatPrice, getEffectivePrice, getDiscountPercent } from '../utils/currency'
import './ProductCard.css'

export default function ProductCard({ product }) {
  const { addToCart } = useCart()

  const renderStars = (rating) => {
    const r = Math.min(5, Math.max(0, Number(rating) || 0))
    const full = Math.floor(r)
    const half = r % 1 >= 0.5
    let stars = '★'.repeat(full)
    if (half) stars += '½'
    stars += '☆'.repeat(5 - full - (half ? 1 : 0))
    return stars
  }

  const handleAddToCart = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    await addToCart(product.id, 1, product)
  }

  const effectivePrice = getEffectivePrice(product)
  const discountPct = getDiscountPercent(product)
  const productHref = `/products/${product.slug || product.id}`

  return (
    <Link to={productHref} className="product-card" id={`product-card-${product.id}`}>
      <div className="product-card-image-wrap">
        <ProductImage
          src={product.image_url}
          alt={product.name}
          width={400}
          height={300}
          className="product-card-image"
          wrapperStyle={{ width: '100%', height: '100%', display: 'block' }}
        />
        <div className="product-card-overlay">
          <span className="product-card-category badge badge-accent">{product.category}</span>
          {discountPct > 0 && (
            <span
              className="badge"
              style={{
                background: 'rgba(16, 217, 126, 0.18)',
                color: '#10d97e',
                border: '1px solid rgba(16, 217, 126, 0.35)',
                fontWeight: 700,
              }}
            >
              {discountPct}% OFF
            </span>
          )}
          {product.stock === 0 && (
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

      <div className="product-card-body">
        {product.brand && (
          <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--text-muted)', fontWeight: 600 }}>
            {product.brand}
          </span>
        )}
        <h3 className="product-card-name">{product.name}</h3>
        <p className="product-card-desc">{product.description}</p>

        <div className="product-card-rating">
          <span className="stars">{renderStars(product.rating)}</span>
          <span className="product-card-review-count">({(product.review_count || 0).toLocaleString()})</span>
        </div>

        <div className="product-card-footer">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
            <span className="product-card-price">{formatPrice(effectivePrice)}</span>
            {discountPct > 0 && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                {formatPrice(product.price)}
              </span>
            )}
          </div>
          <button
            className="btn btn-primary btn-sm product-card-add-btn"
            id={`add-to-cart-${product.id}`}
            onClick={handleAddToCart}
            disabled={product.stock === 0}
          >
            <ShoppingCart size={14} />
            Add
          </button>
        </div>
      </div>
    </Link>
  )
}
