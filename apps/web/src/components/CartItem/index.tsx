import { Link } from 'react-router'
import type { CartLine } from '../../api/types'
import { discountPercent, formatPrice, productSubtitle } from '../../lib/format'
import { lineStockWarning, variantLabel } from '../../lib/variants'
import './cartItem.scss'

interface Props {
  line: CartLine
  onIncrease: () => void
  onDecrease: () => void
  onRemove: () => void
}

export default function CartItem({ line, onIncrease, onDecrease, onRemove }: Props) {
  const { product, quantity } = line
  const stock = line.stock ?? null
  const atMax = stock !== null && quantity >= stock
  const warning = lineStockWarning(quantity, stock)
  const discounted = discountPercent(product.price, product.originalPrice) !== null
  return (
    <div className="cart-item__wrapper">
      <Link to={`/products/${product._id}`} className="cart-item__media" tabIndex={-1}>
        <img className="cart-item__img" src={product.images[0]} alt="" />
      </Link>
      <div className="cart-item__details">
        <Link to={`/products/${product._id}`} className="cart-item__name">
          {product.name}
        </Link>
        <p className="cart-item__sub">{productSubtitle(product)}</p>
        {(line.color !== undefined || line.size !== undefined) && (
          <p className="cart-item__variant">{variantLabel(line)}</p>
        )}
        <p className="cart-item__unit">
          {formatPrice(product.price)}
          {discounted && product.originalPrice !== undefined && (
            <s className="cart-item__original">{formatPrice(product.originalPrice)}</s>
          )}
        </p>
        <div className="cart-item__controls">
          <div className="cart-item__util">
            <button
              type="button"
              className="cart-item__util__sub"
              aria-label={`Decrease quantity of ${product.name}`}
              onClick={onDecrease}
            >
              −
            </button>
            <output className="cart-item__qty" aria-label={`Quantity of ${product.name}`}>
              {quantity}
            </output>
            <button
              type="button"
              className="cart-item__util__add"
              aria-label={`Increase quantity of ${product.name}`}
              disabled={atMax}
              onClick={onIncrease}
            >
              +
            </button>
          </div>
          <button
            type="button"
            aria-label={`Remove ${product.name}`}
            className="link-underline cart-item__delete-button"
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
        {warning && (
          <p className="cart-item__stock" role="status">
            {warning}
          </p>
        )}
      </div>
      <div className="cart-item__price">{formatPrice(product.price * quantity)}</div>
    </div>
  )
}
