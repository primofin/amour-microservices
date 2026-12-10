import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCartPlus, faStar, faTruck } from '@fortawesome/free-solid-svg-icons'
import Page from '../../components/Page'
import { useMe } from '../../hooks/useAuth'
import { useCartView } from '../../hooks/useCart'
import { useDeleteProduct, useProduct } from '../../hooks/useProducts'
import { isStatus } from '../../api/http'
import { discountPercent, formatPrice, formatSold } from '../../lib/format'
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
  const [imageIndex, setImageIndex] = useState(0)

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
  const image = product.images[imageIndex] ?? product.images[0]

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
      <main className="container">
        <nav className="pdp__crumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">›</span>
          <Link to={`/${product.category}`}>{product.category}</Link>
          <span aria-hidden="true">›</span>
          <span className="pdp__crumb-current">{product.name}</span>
        </nav>

        <section className="pdp__card">
          <div className="pdp__gallery">
            <img className="pdp__image" src={image} alt={product.name} />
            {product.images.length > 1 && (
              <ul className="pdp__thumbs">
                {product.images.map((src, i) => (
                  <li key={src}>
                    <button
                      type="button"
                      className={`pdp__thumb${i === imageIndex ? ' is-active' : ''}`}
                      aria-label={`Show image ${i + 1}`}
                      aria-current={i === imageIndex}
                      onClick={() => setImageIndex(i)}
                    >
                      <img src={src} alt="" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pdp__info">
            <h2 className="pdp__name">{product.name}</h2>

            <div className="pdp__stats">
              {product.rating !== undefined && product.rating > 0 && (
                <span className="pdp__stat">
                  <strong className="pdp__rating">
                    {product.rating.toFixed(1)}{' '}
                    <FontAwesomeIcon icon={faStar} aria-hidden="true" />
                  </strong>
                  <span className="visually-hidden">out of 5</span>
                </span>
              )}
              {(product.sold ?? 0) > 0 && (
                <span className="pdp__stat">
                  <strong>{formatSold(product.sold!)}</strong> sold
                </span>
              )}
            </div>

            <div className="pdp__price-panel">
              <span className="pdp__price">{formatPrice(product.price)}</span>
              {off !== null && product.originalPrice !== undefined && (
                <>
                  <s className="pdp__original">{formatPrice(product.originalPrice)}</s>
                  <span className="pdp__off">{off}% off</span>
                </>
              )}
            </div>

            <dl className="pdp__facts">
              <dt>Size</dt>
              <dd>{product.size}</dd>
              {product.variants && product.variants.length > 0 && (
                <>
                  <dt>Variants</dt>
                  <dd className="pdp__chips">
                    {product.variants.map((variant) => (
                      <span key={variant} className="pdp__chip">
                        #{variant}
                      </span>
                    ))}
                  </dd>
                </>
              )}
              <dt>Shipping</dt>
              <dd>
                <FontAwesomeIcon icon={faTruck} aria-hidden="true" /> Free delivery to
                store
              </dd>
            </dl>

            <div className="pdp__actions">
              <button type="button" onClick={handleAdd} className="btn pdp__add-btn">
                <FontAwesomeIcon icon={faCartPlus} aria-hidden="true" />
                {added ? 'Added ✓' : 'Add to cart'}
              </button>
              <button type="button" onClick={handleBuyNow} className="btn btn--primary">
                Buy now
              </button>
            </div>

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
        </section>

        {product.description && (
          <section className="pdp__card pdp__description">
            <h3 className="pdp__section-title">Product description</h3>
            <p>{product.description}</p>
          </section>
        )}
      </main>
    </Page>
  )
}
