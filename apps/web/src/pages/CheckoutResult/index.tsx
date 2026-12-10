import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { Order } from '../../api/types'
import Page from '../../components/Page'
import { useCancelOrder, useConfirmOrder } from '../../hooks/useOrders'
import { formatCents } from '../../lib/format'
import { variantLabel } from '../../lib/variants'
import '../Checkout/checkout.scss'

/** Stripe may take a moment to mark a session paid: ask again a few times before giving up. */
const RETRIES = 4
const RETRY_MS = 1500

/** Where Stripe sends the shopper back to (`/checkout/success` and `/checkout/cancel`, `?order=<id>`). */
export default function CheckoutResult({ outcome }: { outcome: 'success' | 'cancel' }) {
  const orderId = useSearchParams()[0].get('order')
  const confirm = useConfirmOrder()
  const cancel = useCancelOrder()
  const started = useRef(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (!orderId || started.current) return
    started.current = true
    if (outcome === 'cancel') cancel.mutate(orderId)
    else confirm.mutate(orderId)
  }, [orderId, outcome, confirm, cancel])

  // success but not paid yet: poll a little
  const order = confirm.data
  useEffect(() => {
    if (outcome !== 'success' || !orderId || order?.status !== 'pending') return
    if (tries >= RETRIES) return
    const t = setTimeout(() => {
      setTries((n) => n + 1)
      confirm.mutate(orderId)
    }, RETRY_MS)
    return () => clearTimeout(t)
  }, [outcome, orderId, order, tries, confirm])

  return (
    <Page title="ORDER" className="checkout__wrapper" footer={false}>
      <main className="container checkout">
        {!orderId && (
          <p role="alert">This page needs an order. Check your orders list.</p>
        )}
        {orderId && outcome === 'cancel' && (
          <Cancelled
            done={cancel.isSuccess}
            order={cancel.data}
            failed={cancel.isError}
          />
        )}
        {orderId && outcome === 'success' && (
          <Success
            order={order}
            failed={confirm.isError}
            gaveUp={order?.status === 'pending' && tries >= RETRIES}
          />
        )}
      </main>
    </Page>
  )
}

function Cancelled({
  done,
  order,
  failed,
}: {
  done: boolean
  order?: Order | undefined
  failed: boolean
}) {
  // the payment may have gone through in another tab: say what the server says
  if (order?.status === 'paid')
    return (
      <>
        <h1 className="checkout__title">Payment received</h1>
        <p>
          Your order <strong>{order.number}</strong> was already paid.{' '}
          <Link to="/orders">View orders</Link>
        </p>
      </>
    )
  return (
    <>
      <h1 className="checkout__title">Payment cancelled</h1>
      {failed && (
        <p role="alert">
          We could not update your order. It will be released automatically.
        </p>
      )}
      <p>{done ? 'No money was taken and your bag is kept.' : 'Cancelling…'}</p>
      <Link to="/checkout/cart" className="btn btn--primary">
        Back to my bag
      </Link>
    </>
  )
}

function Success({
  order,
  failed,
  gaveUp,
}: {
  order?: Order | undefined
  failed: boolean
  gaveUp: boolean
}) {
  if (failed && !order)
    return (
      <>
        <h1 className="checkout__title">We are checking your payment</h1>
        <p role="alert">
          We could not reach the payment service. If you were charged, your order will
          show in <Link to="/orders">your orders</Link> shortly.
        </p>
      </>
    )
  if (!order) return <p role="status">Confirming your payment…</p>
  if (order.status === 'cancelled')
    return (
      <>
        <h1 className="checkout__title">Payment not completed</h1>
        <p>This order was cancelled and no money was taken.</p>
        <Link to="/checkout/cart" className="btn btn--primary">
          Back to my bag
        </Link>
      </>
    )
  if (order.status === 'pending')
    return gaveUp ? (
      <>
        <h1 className="checkout__title">Still processing</h1>
        <p>
          Your payment has not been confirmed yet. Check{' '}
          <Link to="/orders">your orders</Link> in a minute.
        </p>
      </>
    ) : (
      <p role="status">Confirming your payment…</p>
    )
  return (
    <>
      <h1 className="checkout__title">Thank you!</h1>
      <p>
        Your order <strong>{order.number}</strong> is confirmed. It ships to{' '}
        {order.shipping.fullName}, {order.shipping.city}.
      </p>
      <ul className="checkout__lines">
        {order.lines.map((l, i) => (
          <li key={i}>
            <span>
              {l.quantity} × {l.name}
              {variantLabel(l) && <small> {variantLabel(l)}</small>}
            </span>
            <span>{formatCents(l.unitCents * l.quantity)}</span>
          </li>
        ))}
        <li>
          <strong>Total (with VAT)</strong>
          <strong>{formatCents(order.totalCents)}</strong>
        </li>
      </ul>
      <p>
        <Link to="/orders">View my orders</Link> · <Link to="/">Continue shopping</Link>
      </p>
    </>
  )
}
