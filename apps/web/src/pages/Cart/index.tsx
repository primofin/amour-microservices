import Page from '../../components/Page'
import EmptyCart from '../../components/EmptyCart'
import CartItem from '../../components/CartItem'
import CheckoutSidebar from '../../components/CheckoutSidebar'
import { useCartView } from '../../hooks/useCart'
import { lineRef } from '../../lib/variants'
import './cart.scss'

export default function Cart() {
  const cart = useCartView()
  const empty = !cart.isLoading && cart.lines.length === 0

  return (
    <Page title="SHOPPING BAG" className="cart__wrapper" footer={false}>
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
              Bag <small>{cart.totalQuantity} QTY</small>
            </h1>
            <p className="cart__notice">
              Do not delay with the purchase, adding items to the bag does not mean their
              reservation.
            </p>
            <div className="cart__layout">
              <div className="cart__list">
                {cart.lines.map((line) => (
                  <CartItem
                    key={`${line.product._id}|${line.color ?? ''}|${line.size ?? ''}`}
                    line={line}
                    onIncrease={() => cart.add(lineRef(line))}
                    onDecrease={() => cart.setQuantity(lineRef(line), line.quantity - 1)}
                    onRemove={() => cart.remove(lineRef(line))}
                  />
                ))}
              </div>
              <CheckoutSidebar
                totalPrice={cart.subtotal}
                totalQuantity={cart.totalQuantity}
              />
            </div>
          </>
        )}
      </main>
    </Page>
  )
}
