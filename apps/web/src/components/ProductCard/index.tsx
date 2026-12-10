import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faStar } from '@fortawesome/free-solid-svg-icons'
import type { Product } from '../../api/types'
import {
  discountPercent,
  formatPrice,
  productSubtitle,
  productTag,
} from '../../lib/format'
import './productCard.scss'

export default function ProductCard({ product }: { product: Product }) {
  const discounted = discountPercent(product.price, product.originalPrice) !== null
  const tag = productTag(product)
  const [main, alt] = product.images
  return (
    <article className="product__wrapper">
      <figure className="product__figure">
        <div className="product__media">
          {/* stretched link: the whole card is clickable, its accessible name stays the product name */}
          <Link to={`/products/${product._id}`} className="product__link">
            <img
              className="product__photo"
              src={main}
              alt={product.name}
              loading="lazy"
            />
          </Link>
          {alt && (
            <img
              className="product__photo product__photo--alt"
              src={alt}
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          )}
          {tag && (
            <span className={`tag product__tag${tag.dark ? ' tag--dark' : ''}`}>
              {tag.label}
            </span>
          )}
        </div>
        <figcaption className="product__body">
          <div className="product__row">
            <h3 className="product__name">{product.name}</h3>
            {product.rating !== undefined && product.rating > 0 && (
              <span
                className="product__rating"
                title={`Rated ${product.rating} out of 5`}
              >
                <FontAwesomeIcon icon={faStar} aria-hidden="true" />{' '}
                {product.rating.toFixed(1)}
              </span>
            )}
          </div>
          <p className="product__sub">{productSubtitle(product)}</p>
          <p className="product__prices">
            <span className="product__price">{formatPrice(product.price)}</span>
            {discounted && product.originalPrice !== undefined && (
              <s className="product__original">{formatPrice(product.originalPrice)}</s>
            )}
          </p>
        </figcaption>
      </figure>
    </article>
  )
}
