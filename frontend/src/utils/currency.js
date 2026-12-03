export function formatPrice(value) {
  const num = Number(value || 0)
  const hasDecimals = Math.abs(num - Math.round(num)) > 0.001
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

export function getEffectivePrice(product) {
  const price = Number(product?.price || 0)
  const discount = product?.discount_price != null ? Number(product.discount_price) : null
  if (discount !== null && discount > 0 && discount < price) {
    return discount
  }
  return price
}

export function getDiscountPercent(product) {
  const price = Number(product?.price || 0)
  const discount = product?.discount_price != null ? Number(product.discount_price) : null
  if (discount !== null && discount > 0 && discount < price && price > 0) {
    return Math.round(((price - discount) / price) * 100)
  }
  return 0
}
