import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'
import { isStatus } from '../../api/http'
import Page from '../../components/Page'
import { FieldError, FormStatus, errorMessage } from '../../components/FormError'
import { useCartView } from '../../hooks/useCart'
import { useCheckout } from '../../hooks/useOrders'
import { VAT_RATE } from '../../lib/config'
import { formatPrice } from '../../lib/format'
import { shippingSchema, type ShippingForm } from '../../lib/schemas'
import { variantLabel } from '../../lib/variants'
import './checkout.scss'

/** Friendly wording for the failures a shopper can actually act on. */
export function checkoutError(e: unknown): string {
  if (isStatus(e, 503))
    return 'Payments are not set up on this store yet, so this demo cannot take an order.'
  if (isStatus(e, 409))
    return 'Something in your bag just sold out. Review your bag and try again.'
  return errorMessage(e)
}

export default function Checkout() {
  const cart = useCartView()
  const checkout = useCheckout()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ShippingForm>({
    resolver: zodResolver(shippingSchema),
    defaultValues: { country: 'FI' },
  })

  const withVat = cart.subtotal * (1 + VAT_RATE)
  const empty = !cart.isLoading && cart.lines.length === 0

  const field = (
    name: keyof ShippingForm,
    label: string,
    extra?: { autoComplete: string },
  ) => (
    <>
      <label htmlFor={name} className="form__content__label">
        {label}
      </label>
      <input
        id={name}
        className="form__content__input"
        autoComplete={extra?.autoComplete}
        {...register(name)}
      />
      <FieldError message={errors[name]?.message} />
    </>
  )

  return (
    <Page title="CHECKOUT" className="checkout__wrapper" footer={false}>
      <main className="container checkout">
        <h1 className="checkout__title">Checkout</h1>
        {cart.isLoading && <p role="status">Loading…</p>}
        {empty && (
          <p>
            Your bag is empty. <Link to="/">Keep shopping</Link>
          </p>
        )}
        {cart.lines.length > 0 && (
          <div className="checkout__layout">
            <form
              className="form__content checkout__form"
              noValidate
              onSubmit={handleSubmit(({ line2, ...rest }) =>
                checkout.mutate({ ...rest, ...(line2 ? { line2 } : {}) }),
              )}
            >
              <h2 className="checkout__heading">Delivery address</h2>
              {field('fullName', 'Full name', { autoComplete: 'name' })}
              {field('line1', 'Address', { autoComplete: 'address-line1' })}
              {field('line2', 'Apartment, suite (optional)', {
                autoComplete: 'address-line2',
              })}
              {field('postalCode', 'Postal code', { autoComplete: 'postal-code' })}
              {field('city', 'City', { autoComplete: 'address-level2' })}
              {field('country', 'Country (2-letter code, e.g. FI)', {
                autoComplete: 'country',
              })}
              <FormStatus
                error={checkout.isError ? checkoutError(checkout.error) : null}
              />
              <button
                type="submit"
                className="btn btn--primary checkout__pay"
                disabled={checkout.isPending || checkout.isSuccess}
              >
                {checkout.isPending || checkout.isSuccess
                  ? 'Taking you to the payment page…'
                  : `Pay ${formatPrice(withVat)}`}
              </button>
              <p className="checkout__note">
                You pay on Stripe&apos;s secure page. Demo store: use the test card{' '}
                <code>4242 4242 4242 4242</code>, any future date and any CVC.
              </p>
            </form>
            <aside className="summary" aria-label="Your order">
              <h2 className="summary__title">Your order</h2>
              <ul className="checkout__lines">
                {cart.lines.map((l) => (
                  <li key={`${l.product._id}|${l.color ?? ''}|${l.size ?? ''}`}>
                    <span>
                      {l.quantity} × {l.product.name}
                      {variantLabel(l) && <small> {variantLabel(l)}</small>}
                    </span>
                    <span>{formatPrice(l.product.price * l.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="summary__rows">
                <div className="summary__total">
                  <dt>Total (with VAT)</dt>
                  <dd>{formatPrice(withVat)}</dd>
                </div>
              </dl>
              <Link to="/checkout/cart" className="checkout__edit">
                Edit bag
              </Link>
            </aside>
          </div>
        )}
      </main>
    </Page>
  )
}
