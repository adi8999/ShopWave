import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import client from '../api/client'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import { formatPrice, getEffectivePrice } from '../utils/currency'
import './Home.css'

const STANDARDS = [
  {
    index: '01',
    title: 'Authenticated Checkout',
    desc: 'Server-verified INR pricing with encrypted Razorpay & Cash on Delivery.',
  },
  {
    index: '02',
    title: 'Complimentary Dispatch',
    desc: 'Free insured shipping across India on orders of ₹999 and above.',
  },
  {
    index: '03',
    title: '30-Day Returns',
    desc: 'Straightforward returns and full refunds on eligible unused items.',
  },
  {
    index: '04',
    title: 'Curated Provenance',
    desc: 'Every object selected for material quality, utility, and longevity.',
  },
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

  const heroProduct = useMemo(() => {
    for (const cat of categories) {
      const list = featuredByCat[cat.slug]
      if (Array.isArray(list) && list.length > 0) {
        return list[0]
      }
    }
    return null
  }, [categories, featuredByCat])

  return (
    <div className="home page-fade">
      {/* Editorial Split Hero */}
      <section className="editorial-hero">
        <div className="container editorial-hero-grid">
          <div className="editorial-hero-copy">
            <div className="editorial-kicker">
              EDITION 04 — CURATED LIVING &amp; ESSENTIALS
            </div>

            <h1 className="editorial-hero-title">
              Considered objects for <em>enduring daily use.</em>
            </h1>

            <p className="editorial-hero-lead">
              An edited catalogue spanning personal electronics, apparel, homeware,
              grooming, literature, and pantry staples — selected for utility and lasting form.
            </p>

            <div className="editorial-hero-actions">
              <Link to="/products" className="btn btn-primary btn-lg" id="hero-shop-btn">
                Explore Catalogue <ArrowRight size={15} />
              </Link>
              <a href="#departments" className="btn btn-secondary btn-lg">
                Browse Departments
              </a>
            </div>

            <dl className="editorial-ledger">
              <div className="editorial-ledger-item">
                <dt>Catalogue</dt>
                <dd>{totalProductCount || 64} Objects</dd>
              </div>
              <div className="editorial-ledger-item">
                <dt>Departments</dt>
                <dd>{categories.length || 8} Curated</dd>
              </div>
              <div className="editorial-ledger-item">
                <dt>Dispatch</dt>
                <dd>Free ≥ ₹999</dd>
              </div>
            </dl>
          </div>

          <div className="editorial-hero-showcase">
            {heroProduct ? (
              <Link
                to={`/products/${heroProduct.slug || heroProduct.id}`}
                className="editorial-hero-plate"
              >
                <div className="editorial-hero-image-frame">
                  <ProductImage
                    src={heroProduct.image_url}
                    alt={heroProduct.name}
                    width={640}
                    height={800}
                    priority
                    wrapperStyle={{ width: '100%', height: '100%', display: 'block' }}
                  />
                </div>
                <div className="editorial-hero-caption">
                  <div>
                    <span className="editorial-caption-eyebrow">
                      FEATURED SELECTION · {heroProduct.brand || heroProduct.category}
                    </span>
                    <div className="editorial-caption-title">{heroProduct.name}</div>
                  </div>
                  <div className="editorial-caption-price">
                    <span>{formatPrice(getEffectivePrice(heroProduct))}</span>
                    <ArrowUpRight size={15} />
                  </div>
                </div>
              </Link>
            ) : (
              <div className="editorial-hero-plate is-placeholder" aria-hidden="true">
                <div className="editorial-hero-image-frame" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Architectural Department Index */}
      <section className="editorial-section container" id="departments">
        <div className="section-header">
          <div>
            <div className="editorial-section-index">INDEX / 01</div>
            <h2 className="section-title">Departments</h2>
          </div>
          <Link to="/products" className="editorial-inline-link">
            Full catalogue <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div className="department-grid">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="department-skeleton" />
            ))}
          </div>
        ) : error ? (
          <div className="empty-state">
            <p style={{ marginBottom: 16 }}>{error}</p>
            <button className="btn btn-primary" onClick={loadStorefront}>Retry</button>
          </div>
        ) : (
          <div className="department-grid">
            {categories.map((cat, idx) => (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className="department-cell"
                id={`category-${cat.slug}`}
              >
                <div className="department-cell-top">
                  <span className="department-num">{String(idx + 1).padStart(2, '0')}</span>
                  <ArrowUpRight size={15} className="department-arrow" />
                </div>

                <div className="department-thumb">
                  <ProductImage
                    src={cat.image_url}
                    alt={cat.name}
                    width={320}
                    height={240}
                    wrapperStyle={{ width: '100%', height: '100%', display: 'block' }}
                  />
                </div>

                <div className="department-meta">
                  <h3 className="department-name">{cat.name}</h3>
                  <span className="department-count">
                    {cat.product_count ?? 0} item{(cat.product_count ?? 0) !== 1 ? 's' : ''}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Curated Products Per Department */}
      {!loading && !error && categories.slice(0, 4).map((cat, idx) => {
        const items = featuredByCat[cat.slug] || []
        if (items.length === 0) return null
        return (
          <section className="editorial-section container" key={cat.slug}>
            <div className="section-header">
              <div>
                <div className="editorial-section-index">
                  SELECTION / {String(idx + 2).padStart(2, '0')}
                </div>
                <h2 className="section-title">{cat.name}</h2>
                {cat.description && (
                  <p className="section-subtitle">{cat.description}</p>
                )}
              </div>
              <Link to={`/category/${cat.slug}`} className="editorial-inline-link">
                All {cat.name} <ArrowRight size={14} />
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

      {/* House Standards Strip */}
      <section className="standards-strip">
        <div className="container">
          <div className="standards-grid">
            {STANDARDS.map((item) => (
              <div className="standards-cell" key={item.index}>
                <span className="standards-index">{item.index}</span>
                <h3 className="standards-title">{item.title}</h3>
                <p className="standards-desc">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
