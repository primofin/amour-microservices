import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFire, faStar } from '@fortawesome/free-solid-svg-icons'
import Page from '../../components/Page'
import { useMe } from '../../hooks/useAuth'
import { useCartView } from '../../hooks/useCart'
import { useDeleteProduct, useProduct } from '../../hooks/useProducts'
import { isStatus } from '../../api/http'
import {
  discountPercent,
  formatPrice,
  formatSold,
  productSubtitle,
  productTag,
} from '../../lib/format'
import './product.scss'

export default function Product() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { data: user } = useMe()
  const { data: product, isLoading, error } = useProduct(productId)
  const cart = useCartView()
  const del = useDeleteProduct()
  const [added, setAdded] = useState(false)
  const [confirming, setConfirming] = useState(false)

  if (isLoading)
    return (
      <Page title="AMOUR">
        <p role="status" className="container pdp__status">
          Loading…
        </p>
      </Page>
    )
  if (!product) {
    return (
      <Page title="Product not found">
        <p role="alert" className="container pdp__status">
          {isStatus(error, 404) ? 'Product not found' : 'Could not load this product.'}
        </p>
      </Page>
    )
  }

  const off = discountPercent(product.price, product.originalPrice)
  const tag = productTag(product)
  const handleAdd = () => {
    cart.add(product._id)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 2000)
  }
  const handleBuyNow = () => {
    cart.add(product._id)
    navigate('/checkout/cart')
  }

  return (
    <Page title={`${product.name} | AMOUR`} className="pdp__page">
      <main className="pdp">
        <div
          className={`pdp__gallery${product.images.length % 2 === 1 ? ' pdp__gallery--lead' : ''}`}
        >
          {product.images.map((src, i) => (
            <img
              key={src}
              className="pdp__image"
              src={src}
              alt={i === 0 ? product.name : ''}
              loading={i === 0 ? 'eager' : 'lazy'}
            />
          ))}
          {(product.sold ?? 0) > 0 && (
            <p className="pdp__pill">
              <FontAwesomeIcon icon={faFire} aria-hidden="true" />{' '}
              <strong>{formatSold(product.sold!)}</strong> sold
            </p>
          )}
        </div>

        <div className="pdp__info">
          <nav className="pdp__crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/${product.category}`}>{product.category}</Link>
          </nav>
          {tag && (
            <span className={`tag${tag.dark ? ' tag--dark' : ''}`}>{tag.label}</span>
          )}
          <h1 className="pdp__name">{product.name}</h1>
          <p className="pdp__sub">{productSubtitle(product)}</p>

          <p className="pdp__prices">
            <span className="pdp__price">{formatPrice(product.price)}</span>
            {off !== null && product.originalPrice !== undefined && (
              <s className="pdp__original">{formatPrice(product.originalPrice)}</s>
            )}
          </p>
          {product.rating !== undefined && product.rating > 0 && (
            <p className="pdp__rating">
              <FontAwesomeIcon icon={faStar} aria-hidden="true" />{' '}
              <strong>{product.rating.toFixed(1)}</strong>
              <span className="visually-hidden"> out of 5</span>
            </p>
          )}

          {product.description && <p className="pdp__desc">{product.description}</p>}

          <div className="pdp__block">
            <p className="pdp__label">Size</p>
            <ul className="pdp__sizes">
              <li className="pdp__size is-selected">{product.size}</li>
            </ul>
          </div>

          {product.variants && product.variants.length > 0 && (
            <div className="pdp__block">
              <p className="pdp__label">Details</p>
              <ul className="pdp__chips">
                {product.variants.map((variant) => (
                  <li key={variant} className="pdp__chip">
                    #{variant}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pdp__actions">
            <button
              type="button"
              onClick={handleAdd}
              className="btn btn--primary pdp__add"
            >
              {added ? 'Added ✓' : 'Add to bag'}
            </button>
            <button type="button" onClick={handleBuyNow} className="btn">
              Buy now
            </button>
          </div>

          <details className="pdp__more">
            <summary>Delivery</summary>
            <p>Free delivery to store on every order.</p>
          </details>

          {user?.isAdmin && (
            <div className="pdp__admin">
              <Link to={`/products/update/${product._id}`} className="btn">
                Update the product info
              </Link>
              {confirming ? (
                <button
                  className="btn btn--primary"
                  disabled={del.isPending}
                  onClick={() =>
                    del.mutate(product._id, { onSuccess: () => navigate('/') })
                  }
                >
                  Confirm: delete permanently
                </button>
              ) : (
                <button className="btn" onClick={() => setConfirming(true)}>
                  Delete this product
                </button>
              )}
              {del.isError && <p role="alert">Could not delete the product.</p>}
            </div>
          )}
        </div>
      </main>
    </Page>
  )
}
