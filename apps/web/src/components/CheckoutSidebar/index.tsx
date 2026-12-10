import { Link } from 'react-router'
import { VAT_RATE } from '../../lib/config'
import { formatPrice } from '../../lib/format'
import './checkoutSidebar.scss'

/** Order summary panel next to the bag. */
export default function CheckoutSidebar({
  totalPrice,
  totalQuantity,
}: {
  totalPrice: number
  totalQuantity: number
}) {
  const withVat = totalPrice * (1 + VAT_RATE)
  return (
    <aside className="summary" aria-label="Order summary">
      <h2 className="summary__title">Order summary</h2>
      <dl className="summary__rows">
        <div>
          <dt>Products price</dt>
          <dd>{formatPrice(totalPrice)}</dd>
        </div>
        <div>
          <dt>Delivery</dt>
          <dd>From {formatPrice(0)}</dd>
        </div>
        <div className="summary__total">
          <dt>
            Total ({totalQuantity} {totalQuantity === 1 ? 'item' : 'items'}, with VAT)
          </dt>
          <dd>{formatPrice(withVat)}</dd>
        </div>
      </dl>
      <Link to="/checkout" className="btn btn--primary summary__link">
        Checkout
      </Link>
    </aside>
  )
}
