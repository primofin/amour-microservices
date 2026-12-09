import Page from '../../components/Page'
import EmptyCart from '../../components/EmptyCart'
import CartItem from '../../components/CartItem'
import CheckoutSidebar from '../../components/CheckoutSidebar'
import { useCartView } from '../../hooks/useCart'
import './cart.scss'

export default function Cart() {
  const cart = useCartView()
  const empty = !cart.isLoading && cart.lines.length === 0

  return (
    <Page title="SHOPPING CART" className="cart__wrapper" footer={false}>
      {cart.isLoading && <p role="status">Loading…</p>}
      {cart.error != null && (
        <p role="alert">Could not update your cart. Please try again.</p>
      )}
      {empty && (
        <div className="cart__empty__wrapper">
          <EmptyCart />
        </div>
      )}
      {cart.lines.length > 0 && (
        <div className="cart__content__wrapper">
          <div className="cart__list">
            <h1>
              Cart <small>{cart.totalQuantity} QTY</small>
            </h1>
            <p>
              ! Do not delay with the purchase, adding items to the cart does not mean
              their reservation.
            </p>
            {cart.lines.map((line) => (
              <CartItem
                key={line.product._id}
                line={line}
                onIncrease={() => cart.add(line.product._id)}
                onDecrease={() => cart.setQuantity(line.product._id, line.quantity - 1)}
                onRemove={() => cart.remove(line.product._id)}
              />
            ))}
          </div>
          <div className="cart__checkout-wrapper">
            <CheckoutSidebar totalPrice={cart.subtotal} />
          </div>
        </div>
      )}
    </Page>
  )
}
