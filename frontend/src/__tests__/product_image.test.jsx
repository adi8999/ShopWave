import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ProductImage, { FALLBACK_IMAGE } from '../components/ProductImage'

describe('ProductImage', () => {
  it('renders with alt, dimensions, skeleton shimmer, and falls back to /images/fallback.png on error', () => {
    const { container } = render(
      <ProductImage
        src="https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp"
        alt="Puma Future Rider Running Trainers"
        width={400}
        height={300}
      />
    )

    const img = screen.getByRole('img', { name: 'Puma Future Rider Running Trainers' })
    expect(img).toHaveAttribute(
      'src',
      'https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp'
    )
    expect(img).toHaveAttribute('width', '400')
    expect(img).toHaveAttribute('height', '300')
    expect(container.querySelector('.sw-img-loading')).toBeInTheDocument()

    // Simulate broken remote image -> swaps to local /images/fallback.png
    fireEvent.error(img)
    expect(img).toHaveAttribute('src', FALLBACK_IMAGE)

    // Simulate fallback image loaded -> removes skeleton shimmer
    fireEvent.load(img)
    expect(container.querySelector('.sw-img-loading')).not.toBeInTheDocument()
  })

  it('uses /images/fallback.png immediately when src is empty', () => {
    render(<ProductImage src="" alt="Missing Image Product" width={96} height={96} />)
    const img = screen.getByRole('img', { name: 'Missing Image Product' })
    expect(img).toHaveAttribute('src', FALLBACK_IMAGE)
  })
})
