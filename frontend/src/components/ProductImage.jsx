import { useState, useEffect } from 'react'
import './ProductImage.css'

export const FALLBACK_IMAGE = '/images/fallback.png'

/**
 * ProductImage
 * Reusable storefront image component with explicit dimensions, alt text,
 * skeleton shimmer while loading, and automatic fallback to /images/fallback.png.
 */
export default function ProductImage({
  src,
  alt,
  width,
  height,
  className = '',
  wrapperClassName = '',
  style,
  wrapperStyle,
  priority = false,
}) {
  const initialSrc = src && typeof src === 'string' && src.trim() ? src : FALLBACK_IMAGE
  const [currentSrc, setCurrentSrc] = useState(initialSrc)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const nextSrc = src && typeof src === 'string' && src.trim() ? src : FALLBACK_IMAGE
    setCurrentSrc(nextSrc)
    setLoaded(false)
  }, [src])

  const handleError = () => {
    if (currentSrc !== FALLBACK_IMAGE) {
      setCurrentSrc(FALLBACK_IMAGE)
    } else {
      setLoaded(true)
    }
  }

  return (
    <span
      className={`sw-img-shell ${loaded ? '' : 'sw-img-loading'} ${wrapperClassName}`.trim()}
      style={wrapperStyle}
    >
      <img
        src={currentSrc}
        alt={alt || 'Product image'}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={`sw-img-el ${className}`.trim()}
        style={{ opacity: loaded ? 1 : 0.85, ...style }}
        onLoad={() => setLoaded(true)}
        onError={handleError}
      />
    </span>
  )
}
