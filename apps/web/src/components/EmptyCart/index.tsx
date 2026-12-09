import { Link } from 'react-router'
import './emptyCart.scss'

export default function EmptyCart() {
  return (
    <section className="empty-cart">
      <h1 className="empty-cart__header">Your cart is empty</h1>
      <p>
        If you have added products to your cart during a previous visit, try logging into
        your account.
      </p>
      <p className="empty-cart__break"> OR CONTINUE SHOPPING</p>
      <div className="empty-cart__redirect">
        <Link to="/" className="empty-cart__redirect__item">
          Home
        </Link>
      </div>
    </section>
  )
}
