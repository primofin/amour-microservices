import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrashCan } from '@fortawesome/free-solid-svg-icons'
import type { CartLine } from '../../api/types'
import { discountPercent, formatPrice } from '../../lib/format'
import './cartItem.scss'

interface Props {
  line: CartLine
  onIncrease: () => void
  onDecrease: () => void
  onRemove: () => void
}

export default function CartItem({ line, onIncrease, onDecrease, onRemove }: Props) {
  const { product, quantity } = line
  const discounted = discountPercent(product.price, product.originalPrice) !== null
  return (
    <div className="cart-item__wrapper">
      <div className="cart-item__product">
        <img className="cart-item__img" src={product.images[0]} alt="" />
        <Link to={`/products/${product._id}`} className="cart-item__name">
          {product.name}
        </Link>
      </div>
      <div className="cart-item__unit">
        {discounted && product.originalPrice !== undefined && (
          <s className="cart-item__original">{formatPrice(product.originalPrice)}</s>
        )}
        <span>{formatPrice(product.price)}</span>
      </div>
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
          onClick={onIncrease}
        >
          +
        </button>
      </div>
      <div className="cart-item__price">{formatPrice(product.price * quantity)}</div>
      <button
        type="button"
        aria-label={`Remove ${product.name}`}
        className="cart-item__delete-button"
        onClick={onRemove}
      >
        <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
      </button>
    </div>
  )
}
