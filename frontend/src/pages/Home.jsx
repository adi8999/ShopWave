import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Truck, RefreshCw, Star } from 'lucide-react'
import client from '../api/client'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import './Home.css'

const FEATURES = [
  { icon: <ShieldCheck size={24} />, title: 'Secure Payments', desc: 'End-to-end encrypted checkout' },
  { icon: <Truck size={24} />, title: 'Fast Delivery', desc: 'Free shipping on qualifying orders' },
  { icon: <RefreshCw size={24} />, title: 'Easy Returns', desc: '30-day hassle-free returns' },
  { icon: <Star size={24} />, title: 'Top Rated', desc: 'Curated products, verified reviews' },
]

export default function Home() {
  const [categories, setCategories] = useState([])
  const [featuredByCat, setFeaturedByCat] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadStorefront = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data: catData } = await client.get('/categories')
      if (!Array.isArray(catData)) {
        throw new Error('Unexpected response from /api/categories')
      }
      setCategories(catData)

      // Fetch 4 featured top-rated products for the first 4 categories
      const showcaseCats = catData.slice(0, 4)
      const results = await Promise.all(
        showcaseCats.map((cat) =>
          client
            .get('/products', { params: { category: cat.slug, sort: 'rating', limit: 4 } })
            .then(({ data }) => [cat.slug, Array.isArray(data?.items) ? data.items : []])
            .catch(() => [cat.slug, []])
        )
      )
      setFeaturedByCat(Object.fromEntries(results))
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not load storefront catalog.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStorefront()
  }, [loadStorefront])

  const totalProductCount = categories.reduce((sum, c) => sum + (c.product_count || 0), 0)

  return (
    <div className="home page-fade">
      {/* Hero */}
      <section className="hero">
        <div className="hero-bg-glow" />
        <div className="container hero-content">
          <div className="hero-badge badge badge-accent">
            ✨ New arrivals across {categories.length || 8} categories
          </div>
          <h1 className="hero-title">
            Shop smarter.<br />
            <span className="hero-title-accent">Live better.</span>
          </h1>
          <p className="hero-subtitle">
            Discover curated electronics, fashion, home & kitchen, beauty, sports, books, toys, and groceries —
            all in one fast storefront.
          </p>
          <div className="hero-actions">
            <Link to="/products" className="btn btn-primary btn-lg" id="hero-shop-btn">
              Start Shopping <ArrowRight size={18} />
            </Link>
            <Link to="/register" className="btn btn-secondary btn-lg">
              Create Account
            </Link>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <span className="hero-stat-value">{totalProductCount || '64'}+</span>
              <span className="hero-stat-label">Products</span>
            </div>
            <div className="hero-stat-divider" />
            <div className="hero-stat">
              <span className="hero-stat-value">{categories.length || 8}</span>
              <span className="hero-stat-label">Categories</span>
            </div>
            <div className="hero-stat-divider" />
            <div className="hero-stat">
              <span className="hero-stat-value">4.7★</span>
              <span className="hero-stat-label">Avg Rating</span>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="section container">
        <div className="section-header">
          <div>
            <h2 className="section-title">Shop by Category</h2>
            <p className="section-subtitle">Explore every department</p>
          </div>
          <Link to="/products" className="btn btn-ghost">
            All products <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="categories-grid">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="product-skeleton" style={{ height: 120 }} />
            ))}
          </div>
        ) : error ? (
          <div className="empty-state" style={{ padding: 32 }}>
            <p style={{ marginBottom: 12 }}>{error}</p>
            <button className="btn btn-primary" onClick={loadStorefront}>Retry</button>
          </div>
        ) : (
          <div className="categories-grid">
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className="category-card"
                id={`category-${cat.slug}`}
                style={{ gap: 14 }}
              >
                <ProductImage
                  src={cat.image_url}
                  alt={cat.name}
                  width={56}
                  height={56}
                  wrapperStyle={{ width: 56, height: 56, borderRadius: 10, flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="category-name">{cat.name}</div>
                  <div className="category-desc">
                    {cat.product_count ?? 0} product{(cat.product_count ?? 0) !== 1 ? 's' : ''}
                  </div>
                </div>
                <ArrowRight size={16} className="category-arrow" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Products Per Category */}
      {!loading && !error && categories.slice(0, 4).map((cat) => {
        const items = featuredByCat[cat.slug] || []
        if (items.length === 0) return null
        return (
          <section className="section container" key={cat.slug}>
            <div className="section-header">
              <div>
                <h2 className="section-title">Top in {cat.name}</h2>
                <p className="section-subtitle">{cat.description}</p>
              </div>
              <Link to={`/category/${cat.slug}`} className="btn btn-ghost">
                View all {cat.name} <ArrowRight size={16} />
              </Link>
            </div>
            <div className="product-grid">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )
      })}

      {/* Features */}
      <section className="section">
        <div className="container">
          <div className="features-grid">
            {FEATURES.map((f) => (
              <div className="feature-card" key={f.title}>
                <div className="feature-icon">{f.icon}</div>
                <div>
                  <div className="feature-title">{f.title}</div>
                  <div className="feature-desc">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
