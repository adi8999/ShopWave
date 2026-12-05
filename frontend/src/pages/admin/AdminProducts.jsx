import { useCallback, useEffect, useState } from 'react'
import { Plus, RefreshCw, Edit2, Package } from 'lucide-react'
import { z } from 'zod'
import client from '../../api/client'
import ProductImage from '../../components/ProductImage'
import { formatPrice } from '../../utils/currency'
import './AdminOrders.css'
import './AdminProducts.css'

const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  category: z.string().trim().min(2, 'Category is required'),
  price: z.coerce.number().positive('Price must be greater than 0'),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
  low_stock_threshold: z.coerce.number().int().min(0, 'Threshold cannot be negative'),
  brand: z.string().trim().optional(),
  image_url: z
    .string()
    .trim()
    .refine(
      (v) =>
        v === '' ||
        v.startsWith('/') ||
        v.startsWith('http://') ||
        v.startsWith('https://'),
      'Image URL must start with http(s):// or /'
    )
    .optional(),
  description: z.string().trim().optional(),
  is_active: z.boolean().default(true),
})

const EMPTY_FORM = {
  name: '',
  category: '',
  price: '',
  stock: '0',
  low_stock_threshold: '5',
  brand: '',
  image_url: '',
  description: '',
  is_active: true,
}

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [limit] = useState(20)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [sortBy, setSortBy] = useState('id')
  const [sortDir, setSortDir] = useState('asc')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionMsg, setActionMsg] = useState('')

  // Inline stock edits + confirmation modal
  const [stockDrafts, setStockDrafts] = useState({})
  const [pendingStockConfirm, setPendingStockConfirm] = useState(null)
  const [savingStock, setSavingStock] = useState(false)

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [formValues, setFormValues] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [savingForm, setSavingForm] = useState(false)
  const [formSubmitError, setFormSubmitError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [searchInput])

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {
        category,
        low_stock: lowStockOnly,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        limit,
      }
      if (search) params.search = search

      const { data } = await client.get('/api/admin/products', { params })
      const items = Array.isArray(data?.items) ? data.items : []
      setProducts(items)
      setCategories(Array.isArray(data?.categories) ? data.categories : [])
      setTotal(Number(data?.total || 0))
      setPages(Math.max(1, Number(data?.pages || 1)))
      const drafts = {}
      items.forEach((p) => {
        drafts[p.id] = String(p.stock)
      })
      setStockDrafts(drafts)
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load products')
    } finally {
      setLoading(false)
    }
  }, [category, lowStockOnly, sortBy, sortDir, page, limit, search])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const openCreateModal = () => {
    setEditingProduct(null)
    setFormValues(EMPTY_FORM)
    setFormErrors({})
    setFormSubmitError('')
    setModalOpen(true)
  }

  const openEditModal = (product) => {
    setEditingProduct(product)
    setFormValues({
      name: product.name || '',
      category: product.category || '',
      price: String(product.price ?? ''),
      stock: String(product.stock ?? 0),
      low_stock_threshold: String(product.low_stock_threshold ?? 5),
      brand: product.brand || '',
      image_url: product.image_url || '',
      description: product.description || '',
      is_active: Boolean(product.is_active),
    })
    setFormErrors({})
    setFormSubmitError('')
    setModalOpen(true)
  }

  const handleFormSubmit = async (e) => {
    e.preventDefault()
    setFormErrors({})
    setFormSubmitError('')

    const parsed = productFormSchema.safeParse(formValues)
    if (!parsed.success) {
      const nextErrors = {}
      parsed.error.issues.forEach((issue) => {
        const key = issue.path[0]
        if (key && !nextErrors[key]) nextErrors[key] = issue.message
      })
      setFormErrors(nextErrors)
      return
    }

    setSavingForm(true)
    try {
      const payload = {
        ...parsed.data,
        image_url: parsed.data.image_url || null,
        brand: parsed.data.brand || null,
        description: parsed.data.description || null,
      }
      if (editingProduct) {
        await client.put(`/api/admin/products/${editingProduct.id}`, payload)
        setActionMsg(`Updated "${parsed.data.name}".`)
      } else {
        await client.post('/api/admin/products', payload)
        setActionMsg(`Created "${parsed.data.name}".`)
      }
      setModalOpen(false)
      await fetchProducts()
    } catch (err) {
      setFormSubmitError(err?.response?.data?.detail || 'Failed to save product')
    } finally {
      setSavingForm(false)
    }
  }

  const handleRequestStockAdjust = (product) => {
    const raw = stockDrafts[product.id]
    const nextStock = Number(raw)
    if (!Number.isInteger(nextStock) || nextStock < 0) return
    if (nextStock === product.stock) return
    setPendingStockConfirm({ product, nextStock })
  }

  const handleConfirmStockAdjust = async () => {
    if (!pendingStockConfirm) return
    setSavingStock(true)
    try {
      const { product, nextStock } = pendingStockConfirm
      await client.patch(`/api/admin/products/${product.id}/stock`, {
        stock: nextStock,
      })
      setActionMsg(`Updated stock for "${product.name}" to ${nextStock}.`)
      setPendingStockConfirm(null)
      await fetchProducts()
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update stock')
      setPendingStockConfirm(null)
    } finally {
      setSavingStock(false)
    }
  }

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <h1 className="admin-orders-title">Products Management</h1>
          <p className="admin-orders-subtitle">
            {total} catalog products · live units sold &amp; revenue from paid orders
          </p>
        </div>

        <div className="admin-orders-toolbar">
          <button
            type="button"
            className="admin-btn"
            onClick={fetchProducts}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={openCreateModal}
          >
            <Plus size={15} />
            Add Product
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="admin-panel" role="status" style={{ borderColor: 'rgba(16,185,129,0.5)' }}>
          {actionMsg}
        </div>
      )}

      <section className="admin-panel" aria-label="Product filters">
        <div className="admin-products-toolbar">
          <input
            type="search"
            className="admin-input"
            aria-label="Search products"
            placeholder="Search by product name, category, or brand..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />

          <select
            className="admin-select"
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => {
                setLowStockOnly(e.target.checked)
                setPage(1)
              }}
            />
            Low stock only
          </label>

          <select
            className="admin-select"
            aria-label="Sort products by"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(':')
              setSortBy(col)
              setSortDir(dir)
              setPage(1)
            }}
          >
            <option value="id:asc">Sort: Default</option>
            <option value="revenue:desc">Revenue (High to Low)</option>
            <option value="units_sold:desc">Units Sold (High to Low)</option>
            <option value="stock:asc">Stock (Low to High)</option>
            <option value="price:desc">Price (High to Low)</option>
          </select>
        </div>
      </section>

      <section className="admin-panel">
        {loading ? (
          <div className="admin-table-wrap" aria-busy="true" aria-label="Loading products">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Units Sold</th>
                  <th>Revenue</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="admin-skeleton-row">
                    {Array.from({ length: 7 }).map((__, colIdx) => (
                      <td key={colIdx}>
                        <div className="admin-skeleton-bar" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : error ? (
          <div className="admin-state-box" role="alert">
            <h3>Unable to load products</h3>
            <p>{error}</p>
            <button type="button" className="admin-btn admin-btn-primary" onClick={fetchProducts}>
              Retry
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="admin-state-box">
            <Package size={24} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
            <h3>No products match these filters</h3>
            <p>Try clearing search or toggling off the low-stock filter.</p>
          </div>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Units Sold</th>
                    <th>Revenue</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => {
                    const isLow = product.stock < product.low_stock_threshold
                    const draftVal = stockDrafts[product.id] ?? String(product.stock)
                    const stockChanged = Number(draftVal) !== product.stock
                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="admin-product-cell">
                            <ProductImage
                              src={product.image_url}
                              alt={product.name}
                              className="admin-product-thumb"
                            />
                            <div>
                              <div style={{ fontWeight: 600 }}>{product.name}</div>
                              {!product.is_active && (
                                <span className="admin-badge admin-badge-inactive">Inactive</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{product.category}</td>
                        <td>{formatPrice(product.price)}</td>
                        <td>
                          <div className="admin-stock-inline">
                            <input
                              type="number"
                              min="0"
                              className="admin-stock-input"
                              aria-label={`Stock for ${product.name}`}
                              value={draftVal}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                            />
                            {stockChanged && (
                              <button
                                type="button"
                                className="admin-btn admin-btn-primary admin-btn-sm"
                                onClick={() => handleRequestStockAdjust(product)}
                              >
                                Save
                              </button>
                            )}
                            {isLow && (
                              <span className="admin-badge admin-badge-cancelled">Low</span>
                            )}
                          </div>
                        </td>
                        <td>{product.units_sold}</td>
                        <td style={{ fontWeight: 600 }}>{formatPrice(product.revenue_generated)}</td>
                        <td>
                          <button
                            type="button"
                            className="admin-btn admin-btn-sm"
                            onClick={() => openEditModal(product)}
                          >
                            <Edit2 size={13} />
                            Edit
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span>
                Page {page} of {pages} ({total} products)
              </span>
              <div className="admin-pagination-controls">
                <button
                  type="button"
                  className="admin-btn admin-btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {pendingStockConfirm && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stock-confirm-title">
          <div className="admin-modal">
            <h3 id="stock-confirm-title">Confirm Stock Adjustment</h3>
            <p>
              Update stock for <strong>{pendingStockConfirm.product.name}</strong> from{' '}
              <strong>{pendingStockConfirm.product.stock}</strong> to{' '}
              <strong>{pendingStockConfirm.nextStock}</strong>?
            </p>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setPendingStockConfirm(null)}
                disabled={savingStock}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={handleConfirmStockAdjust}
                disabled={savingStock}
              >
                {savingStock ? 'Saving...' : 'Confirm Stock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
          <div className="admin-modal" style={{ maxWidth: 560 }}>
            <h3 id="product-modal-title">
              {editingProduct ? `Edit ${editingProduct.name}` : 'Create New Product'}
            </h3>
            <form className="admin-form-grid" onSubmit={handleFormSubmit} noValidate>
              <div className="admin-form-field is-full">
                <label htmlFor="prod-name">Product Name</label>
                <input
                  id="prod-name"
                  className="admin-input"
                  value={formValues.name}
                  onChange={(e) => setFormValues((v) => ({ ...v, name: e.target.value }))}
                />
                {formErrors.name && <span className="admin-field-error">{formErrors.name}</span>}
              </div>

              <div className="admin-form-field">
                <label htmlFor="prod-category">Category</label>
                <input
                  id="prod-category"
                  className="admin-input"
                  value={formValues.category}
                  onChange={(e) => setFormValues((v) => ({ ...v, category: e.target.value }))}
                />
                {formErrors.category && <span className="admin-field-error">{formErrors.category}</span>}
              </div>

              <div className="admin-form-field">
                <label htmlFor="prod-brand">Brand</label>
                <input
                  id="prod-brand"
                  className="admin-input"
                  value={formValues.brand}
                  onChange={(e) => setFormValues((v) => ({ ...v, brand: e.target.value }))}
                />
              </div>

              <div className="admin-form-field">
                <label htmlFor="prod-price">Price (INR)</label>
                <input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  className="admin-input"
                  value={formValues.price}
                  onChange={(e) => setFormValues((v) => ({ ...v, price: e.target.value }))}
                />
                {formErrors.price && <span className="admin-field-error">{formErrors.price}</span>}
              </div>

              <div className="admin-form-field">
                <label htmlFor="prod-stock">Stock</label>
                <input
                  id="prod-stock"
                  type="number"
                  className="admin-input"
                  value={formValues.stock}
                  onChange={(e) => setFormValues((v) => ({ ...v, stock: e.target.value }))}
                />
                {formErrors.stock && <span className="admin-field-error">{formErrors.stock}</span>}
              </div>

              <div className="admin-form-field">
                <label htmlFor="prod-threshold">Low-Stock Threshold</label>
                <input
                  id="prod-threshold"
                  type="number"
                  className="admin-input"
                  value={formValues.low_stock_threshold}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, low_stock_threshold: e.target.value }))
                  }
                />
                {formErrors.low_stock_threshold && (
                  <span className="admin-field-error">{formErrors.low_stock_threshold}</span>
                )}
              </div>

              <div className="admin-form-field">
                <label htmlFor="prod-image">Image URL</label>
                <input
                  id="prod-image"
                  className="admin-input"
                  placeholder="https://... or /images/..."
                  value={formValues.image_url}
                  onChange={(e) => setFormValues((v) => ({ ...v, image_url: e.target.value }))}
                />
                {formErrors.image_url && (
                  <span className="admin-field-error">{formErrors.image_url}</span>
                )}
              </div>

              <div className="admin-form-field is-full">
                <label htmlFor="prod-desc">Description</label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  className="admin-input"
                  value={formValues.description}
                  onChange={(e) => setFormValues((v) => ({ ...v, description: e.target.value }))}
                />
              </div>

              <div className="admin-form-field is-full">
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <input
                    type="checkbox"
                    checked={formValues.is_active}
                    onChange={(e) => setFormValues((v) => ({ ...v, is_active: e.target.checked }))}
                  />
                  Active in storefront
                </label>
              </div>

              {formSubmitError && (
                <div className="admin-form-field is-full admin-field-error" role="alert">
                  {formSubmitError}
                </div>
              )}

              <div className="admin-form-field is-full admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => setModalOpen(false)}
                  disabled={savingForm}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn admin-btn-primary"
                  disabled={savingForm}
                >
                  {savingForm ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
