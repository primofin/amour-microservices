import { Link } from 'react-router'
import { VAT_RATE } from '../../lib/config'
import { formatPrice } from '../../lib/format'
import './checkoutSidebar.scss'

/** Sticky bottom bar (marketplace style): totals on the left, the checkout button on the right. */
export default function CheckoutSidebar({
  totalPrice,
  totalQuantity,
}: {
  totalPrice: number
  totalQuantity: number
}) {
  const withVat = totalPrice * (1 + VAT_RATE)
  return (
    <div className="checkout-bar">
      <div className="container checkout-bar__inner">
        <dl className="checkout-bar__breakdown">
          <div>
            <dt>Products price</dt>
            <dd>{formatPrice(totalPrice)}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>From {formatPrice(0)}</dd>
          </div>
        </dl>
        <div className="checkout-bar__total">
          <span>
            Total ({totalQuantity} {totalQuantity === 1 ? 'item' : 'items'}, with VAT)
          </span>
          <strong className="checkout-bar__amount">{formatPrice(withVat)}</strong>
        </div>
        <Link to="#" className="btn btn--primary checkout-bar__link">
          Check out
        </Link>
      </div>
    </div>
  )
}
