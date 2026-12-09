import { Link } from 'react-router'
import { VAT_RATE } from '../../lib/config'
import './checkoutSidebar.scss'

export default function CheckoutSidebar({ totalPrice }: { totalPrice: number }) {
  return (
    <>
      <div className="checkout-sidebar__content">
        <div className="checkout-sidebar__section">
          <h3>Products price</h3>
          <p>{totalPrice.toFixed(2)} EUR</p>
        </div>
        <div className="checkout-sidebar__section">
          <h3>Delivery</h3>
          <p>From 0.00</p>
        </div>
        <div className="checkout-sidebar__section">
          <h2>
            Total<span> (with vat)</span>
          </h2>
          <p className="checkout-sidebar__total">
            {(totalPrice * (1 + VAT_RATE)).toFixed(2)} EUR
          </p>
        </div>
      </div>
      <Link to="#" className="checkout-sidebar__link">
        Go to checkout
      </Link>
    </>
  )
}
