import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useCart } from '../context/CartContext'
import ProductImage from './ProductImage'
import { formatPrice, getEffectivePrice, getDiscountPercent } from '../utils/currency'
import './ProductCard.css'

export default function ProductCard({ product }) {
  const { addToCart } = useCart()

  const handleAddToCart = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    await addToCart(product.id, 1, product)
  }

  const effectivePrice = getEffectivePrice(product)
  const discountPct = getDiscountPercent(product)
  const productHref = `/products/${product.slug || product.id}`
  const isSoldOut = product.stock === 0

  return (
    <Link to={productHref} className="product-card" id={`product-card-${product.id}`}>
      <div className="product-card-image-wrap">
        <ProductImage
          src={product.image_url}
          alt={product.name}
          width={480}
          height={600}
          className="product-card-image"
          wrapperStyle={{ width: '100%', height: '100%', display: 'block' }}
        />
        {isSoldOut && (
          <span className="product-card-soldout">Out of Stock</span>
        )}
      </div>

      <div className="product-card-body">
        <div className="product-card-eyebrow">
          <span>{product.brand || product.category}</span>
          {product.rating && (
            <span className="product-card-rating-inline">
              {Number(product.rating).toFixed(1)} ★ ({(product.review_count || 0).toLocaleString()})
            </span>
          )}
        </div>

        <h3 className="product-card-name">{product.name}</h3>

        <div className="product-card-footer">
          <div className="product-card-pricing">
            <span className="product-card-price">{formatPrice(effectivePrice)}</span>
            {discountPct > 0 && (
              <>
                <span className="product-card-list-price">{formatPrice(product.price)}</span>
                <span className="product-card-discount">{discountPct}% OFF</span>
              </>
            )}
          </div>

          <button
            type="button"
            className="product-card-add-btn"
            id={`add-to-cart-${product.id}`}
            onClick={handleAddToCart}
            disabled={isSoldOut}
            aria-label={`Add ${product.name} to bag`}
          >
            <Plus size={13} strokeWidth={2} />
            <span>Add</span>
          </button>
        </div>
      </div>
    </Link>
  )
}
