import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight, ArrowLeft } from 'lucide-react'
import client from '../api/client'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import './Products.css'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'price-asc', label: 'Price: Low → High' },
  { value: 'price-desc', label: 'Price: High → Low' },
  { value: 'rating', label: 'Top Rated' },
]

const PRICE_RANGES = [
  { label: 'All Prices', min: null, max: null },
  { label: 'Under ₹1,000', min: null, max: 1000 },
  { label: '₹1,000 – ₹3,000', min: 1000, max: 3000 },
  { label: '₹3,000 – ₹10,000', min: 3000, max: 10000 },
  { label: 'Over ₹10,000', min: 10000, max: null },
]

const RATING_OPTIONS = [
  { label: 'Any Rating', value: null },
  { label: '4.5★ & up', value: 4.5 },
  { label: '4.0★ & up', value: 4.0 },
  { label: '3.5★ & up', value: 3.5 },
]

export default function CategoryPage() {
  const { slug } = useParams()
  const [categoryInfo, setCategoryInfo] = useState(null)
  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [search, setSearch] = useState('')
  const [selectedBrand, setSelectedBrand] = useState('')
  const [selectedSubcat, setSelectedSubcat] = useState('')
  const [priceRange, setPriceRange] = useState(PRICE_RANGES[0])
  const [minRating, setMinRating] = useState(null)
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const LIMIT = 8

  // Reset filters when navigating to another category
  useEffect(() => {
    setSearch('')
    setSelectedBrand('')
    setSelectedSubcat('')
    setPriceRange(PRICE_RANGES[0])
    setMinRating(null)
    setSort('newest')
    setPage(1)

    client
      .get(`/categories/${slug}`)
      .then(({ data }) => setCategoryInfo(data))
      .catch(() => setCategoryInfo(null))
  }, [slug])

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = {
        category: slug,
        sort,
        page,
        limit: LIMIT,
      }
      if (search.trim()) params.search = search.trim()
      if (selectedBrand) params.brand = selectedBrand
      if (selectedSubcat) params.subcategory = selectedSubcat
      if (priceRange.min != null) params.minPrice = priceRange.min
      if (priceRange.max != null) params.maxPrice = priceRange.max
      if (minRating != null) params.minRating = minRating

      const { data } = await client.get('/products', { params })
      if (typeof data === 'string' || !Array.isArray(data?.items)) {
        throw new Error('Unexpected API response while loading category products.')
      }
      setProducts(data.items)
      setTotal(data.total ?? data.items.length)
      setTotalPages(data.pages ?? 1)
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to load category products.')
      setProducts([])
      setTotal(0)
      setTotalPages(1)
    } finally {
      setLoading(false)
    }
  }, [slug, search, selectedBrand, selectedSubcat, priceRange, minRating, sort, page])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const clearFilters = () => {
    setSearch('')
    setSelectedBrand('')
    setSelectedSubcat('')
    setPriceRange(PRICE_RANGES[0])
    setMinRating(null)
    setSort('newest')
    setPage(1)
  }

  const hasFilters = Boolean(search || selectedBrand || selectedSubcat || priceRange.min || priceRange.max || minRating || sort !== 'newest')

  return (
    <div className="products-page">
      {/* Category Header Banner */}
      <div>
        <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 8, paddingLeft: 0 }}>
          <ArrowLeft size={14} /> Back to Index
        </Link>
        <div className="category-masthead">
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6 }}>
              DEPARTMENT
            </div>
            <h1 className="section-title" style={{ marginBottom: 4 }}>
              {categoryInfo?.name || slug}
            </h1>
            <p className="section-subtitle">
              {categoryInfo?.description || `Browse products in ${slug}`}
            </p>
          </div>
          {categoryInfo?.image_url && (
            <ProductImage
              src={categoryInfo.image_url}
              alt={categoryInfo.name}
              width={112}
              height={84}
              priority
              wrapperStyle={{ width: 112, height: 84, border: '1px solid var(--border)', flexShrink: 0 }}
            />
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="products-toolbar">
        <div className="search-wrapper">
          <Search size={16} className="search-icon" />
          <input
            className="search-input"
            placeholder={`Search in ${categoryInfo?.name || slug}…`}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
          {search && (
            <button className="search-clear" onClick={() => setSearch('')}><X size={14} /></button>
          )}
        </div>

        <div className="toolbar-right">
          <select
            className="sort-select"
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1) }}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          <button className="filter-toggle-btn" onClick={() => setFiltersOpen(!filtersOpen)}>
            <SlidersHorizontal size={16} /> Filters
          </button>

          {hasFilters && (
            <button className="clear-filters-btn" onClick={clearFilters}>
              <X size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="products-layout">
        {/* Sidebar Filters */}
        <aside className={`filter-sidebar ${filtersOpen ? 'open' : ''}`}>
          {categoryInfo?.subcategories?.length > 0 && (
            <div className="sidebar-section">
              <h3 className="sidebar-title">Subcategory</h3>
              <button
                className={`cat-pill ${!selectedSubcat ? 'active' : ''}`}
                onClick={() => { setSelectedSubcat(''); setPage(1) }}
              >
                All
              </button>
              {categoryInfo.subcategories.map((sub) => (
                <button
                  key={sub}
                  className={`cat-pill ${selectedSubcat === sub ? 'active' : ''}`}
                  onClick={() => { setSelectedSubcat(selectedSubcat === sub ? '' : sub); setPage(1) }}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}

          <div className="sidebar-section">
            <h3 className="sidebar-title">Price Range</h3>
            {PRICE_RANGES.map((r) => (
              <button
                key={r.label}
                className={`cat-pill ${priceRange.label === r.label ? 'active' : ''}`}
                onClick={() => { setPriceRange(r); setPage(1) }}
              >
                {r.label}
              </button>
            ))}
          </div>

          {categoryInfo?.brands?.length > 0 && (
            <div className="sidebar-section">
              <h3 className="sidebar-title">Brand</h3>
              <button
                className={`cat-pill ${!selectedBrand ? 'active' : ''}`}
                onClick={() => { setSelectedBrand(''); setPage(1) }}
              >
                All Brands
              </button>
              {categoryInfo.brands.map((b) => (
                <button
                  key={b}
                  className={`cat-pill ${selectedBrand === b ? 'active' : ''}`}
                  onClick={() => { setSelectedBrand(selectedBrand === b ? '' : b); setPage(1) }}
                >
                  {b}
                </button>
              ))}
            </div>
          )}

          <div className="sidebar-section">
            <h3 className="sidebar-title">Customer Rating</h3>
            {RATING_OPTIONS.map((r) => (
              <button
                key={r.label}
                className={`cat-pill ${minRating === r.value ? 'active' : ''}`}
                onClick={() => { setMinRating(r.value); setPage(1) }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </aside>

        {/* Main Grid */}
        <div className="products-main">
          <div className="products-meta">
            {loading ? 'Loading…' : `${total} product${total !== 1 ? 's' : ''} found`}
          </div>

          {loading ? (
            <div className="products-grid">
              {Array.from({ length: LIMIT }).map((_, i) => (
                <div key={i} className="product-skeleton" />
              ))}
            </div>
          ) : error ? (
            <div className="products-empty">
              <p>{error}</p>
              <button className="btn-primary" onClick={fetchProducts}>Retry</button>
            </div>
          ) : products.length === 0 ? (
            <div className="products-empty">
              <Search size={48} style={{ opacity: 0.3 }} />
              <p>No products found</p>
              <button className="btn-primary" onClick={clearFilters}>Clear Filters</button>
            </div>
          ) : (
            <div className="products-grid">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="pagination">
              <button className="page-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft size={16} />
              </button>
              <span className="page-info">Page {page} of {totalPages}</span>
              <button className="page-btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
