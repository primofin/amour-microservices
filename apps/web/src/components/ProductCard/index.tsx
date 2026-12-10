import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faStar } from '@fortawesome/free-solid-svg-icons'
import type { Product } from '../../api/types'
import { discountPercent, formatPrice, formatSold } from '../../lib/format'
import './productCard.scss'

export default function ProductCard({ product }: { product: Product }) {
  const off = discountPercent(product.price, product.originalPrice)
  return (
    <article className="product__wrapper">
      <figure className="product__figure">
        {/* stretched link: the whole card is clickable, the accessible name stays the product name */}
        <Link to={`/products/${product._id}`} className="product__link">
          <img
            className="product__photo"
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
          />
        </Link>
        {off !== null && <span className="product__badge">-{off}%</span>}
        <figcaption className="product__body">
          <h3 className="product__name">{product.name}</h3>
          <p className="product__prices">
            <span className="product__price">{formatPrice(product.price)}</span>
            {off !== null && product.originalPrice !== undefined && (
              <s className="product__original">{formatPrice(product.originalPrice)}</s>
            )}
          </p>
          <p className="product__meta">
            {product.rating !== undefined && product.rating > 0 && (
              <span
                className="product__rating"
                title={`Rated ${product.rating} out of 5`}
              >
                <FontAwesomeIcon icon={faStar} aria-hidden="true" />{' '}
                {product.rating.toFixed(1)}
              </span>
            )}
            {(product.sold ?? 0) > 0 && (
              <span className="product__sold">{formatSold(product.sold!)} sold</span>
            )}
          </p>
        </figcaption>
      </figure>
    </article>
  )
}
