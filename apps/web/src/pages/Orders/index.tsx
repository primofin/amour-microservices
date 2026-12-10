import Page from '../../components/Page'
import UserAccountNavigation from '../../components/UserAccountNavigation'
import { useOrders } from '../../hooks/useOrders'
import { formatCents } from '../../lib/format'
import { variantLabel } from '../../lib/variants'
import '../UserProfile/userProfile.scss'
import './orders.scss'

const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

/** "My orders", or every customer's orders for admins (`all`). */
export default function Orders({ all = false }: { all?: boolean }) {
  const { data, isLoading, error } = useOrders(all)
  const title = all ? 'ALL ORDERS' : 'MY ORDERS'

  return (
    <Page title={title} className="profile__wrapper" footer={false}>
      <div className="profile__content">
        <h1>{title}</h1>
        <hr />
        <div className="account__container">
          <UserAccountNavigation />
          <div className="account__form-wrapper">
            {isLoading && <p role="status">Loading…</p>}
            {error != null && <p role="alert">Could not load the orders.</p>}
            {data && data.items.length === 0 && <p>No orders yet.</p>}
            <ul className="orders">
              {data?.items.map((o) => (
                <li key={o._id} className="orders__item">
                  <details>
                    <summary>
                      <span className="orders__number">{o.number}</span>
                      <span className={`orders__status orders__status--${o.status}`}>
                        {o.status}
                      </span>
                      <span>{date.format(new Date(o.createdAt))}</span>
                      <span className="orders__total">{formatCents(o.totalCents)}</span>
                    </summary>
                    <ul className="orders__lines">
                      {o.lines.map((l, i) => (
                        <li key={i}>
                          <span>
                            {l.quantity} × {l.name}
                            {variantLabel(l) && <small> {variantLabel(l)}</small>}
                          </span>
                          <span>{formatCents(l.unitCents * l.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="orders__ship">
                      Ship to: {o.shipping.fullName}, {o.shipping.line1}
                      {o.shipping.line2 ? `, ${o.shipping.line2}` : ''},{' '}
                      {o.shipping.postalCode} {o.shipping.city}, {o.shipping.country}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Page>
  )
}
