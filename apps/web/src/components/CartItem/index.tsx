import { Link } from 'react-router'
import type { CartLine } from '../../api/types'
import trashIcon from '../../assets/icons/icons8-trash.svg'
import './cartItem.scss'

interface Props {
  line: CartLine
  onIncrease: () => void
  onDecrease: () => void
  onRemove: () => void
}

export default function CartItem({ line, onIncrease, onDecrease, onRemove }: Props) {
  const { product, quantity } = line
  return (
    <div className="cart-item__wrapper">
      <img className="cart-item__img" src={product.images[0]} alt="" />
      <Link to={`/products/${product._id}`} className="cart-item__name">
        {product.name}
      </Link>
      <div className="cart-item__quantity">Quantity: {quantity}</div>
      <div className="cart-item__util">
        <button
          className="cart-item__util__add"
          aria-label={`Increase quantity of ${product.name}`}
          onClick={onIncrease}
        >
          +
        </button>
        <button
          className="cart-item__util__sub"
          aria-label={`Decrease quantity of ${product.name}`}
          onClick={onDecrease}
        >
          -
        </button>
      </div>
      <button
        aria-label={`Remove ${product.name}`}
        className="cart-item__delete-button"
        onClick={onRemove}
      >
        <img src={trashIcon} alt="" />
      </button>
      <div className="cart-item__price">{product.price}</div>
    </div>
  )
}
