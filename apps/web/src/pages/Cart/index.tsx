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
      <main className="container cart__main">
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
          <>
            <h1 className="cart__title">
              Shopping cart <small>{cart.totalQuantity} QTY</small>
            </h1>
            <p className="cart__notice">
              Do not delay with the purchase, adding items to the cart does not mean their
              reservation.
            </p>
            <div className="cart__columns" aria-hidden="true">
              <span>Product</span>
              <span>Unit price</span>
              <span>Quantity</span>
              <span>Total</span>
              <span />
            </div>
            <div className="cart__list">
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
          </>
        )}
      </main>
      {cart.lines.length > 0 && (
        <CheckoutSidebar totalPrice={cart.subtotal} totalQuantity={cart.totalQuantity} />
      )}
    </Page>
  )
}
