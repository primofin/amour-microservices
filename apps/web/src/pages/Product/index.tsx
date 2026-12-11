import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFire, faStar } from '@fortawesome/free-solid-svg-icons'
import Page from '../../components/Page'
import Reviews from '../../components/Reviews'
import WishlistButton from '../../components/WishlistButton'
import { useMe } from '../../hooks/useAuth'
import { errorMessage } from '../../components/FormError'
import { useCartView } from '../../hooks/useCart'
import { useDeleteProduct, useProduct } from '../../hooks/useProducts'
import { isStatus } from '../../api/http'
import type { Product as ProductModel } from '../../api/types'
import {
  discountPercent,
  formatPrice,
  formatSold,
  productSubtitle,
  productTag,
} from '../../lib/format'
import {
  colorInStock,
  hasColors,
  hasStockTable,
  isSoldOut,
  sizesOf,
  stockFor,
  stockMessage,
} from '../../lib/variants'
import './product.scss'

export default function Product() {
  const { productId } = useParams()
  const { data: product, isLoading, error } = useProduct(productId)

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
  // keyed so the colour and size choice resets when you move to another product
  return <ProductDetail key={product._id} product={product} />
}

function ProductDetail({ product }: { product: ProductModel }) {
  const navigate = useNavigate()
  const { data: user } = useMe()
  const cart = useCartView()
  const del = useDeleteProduct()
  const [added, setAdded] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [pickedColor, setPickedColor] = useState<string>()
  const [pickedSize, setPickedSize] = useState<string>()
  const [needSize, setNeedSize] = useState(false)

  const tracked = hasStockTable(product)
  const colors = product.colors ?? []
  const sizes = sizesOf(product)
  const soldOut = isSoldOut(product)
  // default to the first colour that still has something in stock
  const color = hasColors(product)
    ? (pickedColor ??
      (colors.find((c) => colorInStock(product, c.name)) ?? colors[0])!.name)
    : undefined
  const colorImages = colors.find((c) => c.name === color)?.images
  const gallery = colorImages && colorImages.length > 0 ? colorImages : product.images
  // a size picked for another colour may not exist or be sold out in this one
  const size =
    pickedSize !== undefined && stockFor(product, color, pickedSize) > 0
      ? pickedSize
      : undefined
  const stock = tracked && size !== undefined ? stockFor(product, color, size) : null
  const inBag =
    cart.lines.find(
      (l) => l.product._id === product._id && l.color === color && l.size === size,
    )?.quantity ?? 0
  const atMax = stock !== null && inBag >= stock

  const off = discountPercent(product.price, product.originalPrice)
  const tag = productTag(product)

  const ready = () => {
    if (tracked && size === undefined) {
      setNeedSize(true)
      return false
    }
    return true
  }
  const line = {
    productId: product._id,
    ...(color !== undefined && { color }),
    ...(size !== undefined && { size }),
  }
  const handleAdd = () => {
    if (!ready()) return
    cart.add(line)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 2000)
  }
  const handleBuyNow = () => {
    if (!ready()) return
    cart.add(line)
    navigate('/checkout/cart')
  }

  return (
    <Page title={`${product.name} | AMOUR`} className="pdp__page">
      <main className="pdp">
        <div
          className={`pdp__gallery${gallery.length % 2 === 1 ? ' pdp__gallery--lead' : ''}`}
        >
          {gallery.map((src, i) => (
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
          {soldOut ? (
            <span className="tag tag--dark">Sold out</span>
          ) : (
            tag && (
              <span className={`tag${tag.dark ? ' tag--dark' : ''}`}>{tag.label}</span>
            )
          )}
          <div className="pdp__title">
            <h1 className="pdp__name">{product.name}</h1>
            <WishlistButton productId={product._id} productName={product.name} />
          </div>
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
              <span className="visually-hidden"> out of 5</span>{' '}
              <a href="#reviews">Reviews</a>
            </p>
          )}

          {product.description && <p className="pdp__desc">{product.description}</p>}

          {colors.length > 0 && (
            <fieldset className="pdp__block pdp__colors">
              <legend className="pdp__label">Colour: {color}</legend>
              <div className="pdp__swatches">
                {colors.map((c) => (
                  <label
                    key={c.name}
                    className={`pdp__swatch${c.name === color ? ' is-selected' : ''}${colorInStock(product, c.name) ? '' : ' is-out'}`}
                  >
                    <input
                      type="radio"
                      name="color"
                      value={c.name}
                      checked={c.name === color}
                      onChange={() => setPickedColor(c.name)}
                    />
                    <span className="pdp__swatch-chip" style={{ background: c.hex }} />
                    <span className="visually-hidden">
                      {c.name}
                      {colorInStock(product, c.name) ? '' : ', sold out'}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {tracked ? (
            <fieldset className="pdp__block pdp__sizes-block">
              <legend className="pdp__label">Select a size</legend>
              <div className="pdp__sizes">
                {sizes.map((s) => {
                  const units = stockFor(product, color, s)
                  return (
                    <label
                      key={s}
                      className={`pdp__size${s === size ? ' is-selected' : ''}${units === 0 ? ' is-out' : ''}`}
                    >
                      <input
                        type="radio"
                        name="size"
                        value={s}
                        checked={s === size}
                        disabled={units === 0}
                        onChange={() => {
                          setPickedSize(s)
                          setNeedSize(false)
                        }}
                      />
                      <span>{s}</span>
                      {units === 0 && <span className="visually-hidden">, sold out</span>}
                    </label>
                  )
                })}
              </div>
              {needSize && (
                <p role="alert" className="pdp__error">
                  Select a size
                </p>
              )}
              {stock !== null && stockMessage(stock) && (
                <p role="status" className="pdp__stock">
                  {stockMessage(stock)}
                </p>
              )}
            </fieldset>
          ) : (
            product.size !== undefined && (
              <div className="pdp__block">
                <p className="pdp__label">Size</p>
                <ul className="pdp__sizes">
                  <li className="pdp__size is-selected">{product.size}</li>
                </ul>
              </div>
            )
          )}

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
              disabled={soldOut || atMax}
              className="btn btn--primary pdp__add"
            >
              {soldOut
                ? 'Sold out'
                : atMax
                  ? 'All available units are in your bag'
                  : added
                    ? 'Added ✓'
                    : 'Add to bag'}
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={soldOut || atMax}
              className="btn"
            >
              Buy now
            </button>
          </div>
          {cart.error != null && (
            <p role="alert" className="pdp__error">
              {errorMessage(cart.error)}
            </p>
          )}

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
      <Reviews productId={product._id} />
    </Page>
  )
}
