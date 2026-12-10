import Stripe from 'stripe'
import type { Order } from './types.js'

export type SessionState = 'paid' | 'unpaid' | 'expired'

export interface PaymentProvider {
  /** false until a payment key is configured: checkout then answers 503 before touching any stock. */
  readonly enabled: boolean
  createSession(
    order: Order,
    urls: { success: string; cancel: string },
  ): Promise<{ id: string; url: string }>
  retrieveSession(id: string): Promise<SessionState>
  expireSession(id: string): Promise<void>
}

/** Stripe's minimum lifetime for a Checkout Session is 30 minutes. */
export const SESSION_MINUTES = 31

/** Stripe Checkout line items for an order. Amounts add up to `order.totalCents` exactly. Exported for tests. */
export function sessionParams(
  order: Order,
  urls: { success: string; cancel: string },
  nowSeconds = Math.floor(Date.now() / 1000),
): Stripe.Checkout.SessionCreateParams {
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = order.lines.map((l) => ({
    quantity: l.quantity,
    price_data: {
      currency: order.currency,
      unit_amount: l.unitCents,
      product_data: {
        name: l.name,
        ...([l.color, l.size].some(Boolean) && {
          description: [l.color, l.size].filter(Boolean).join(' · '),
        }),
        ...(l.image?.startsWith('https://') && { images: [l.image] }),
      },
    },
  }))
  if (order.vatCents > 0) {
    items.push({
      quantity: 1,
      price_data: {
        currency: order.currency,
        unit_amount: order.vatCents,
        product_data: { name: 'VAT' },
      },
    })
  }
  return {
    mode: 'payment',
    client_reference_id: order._id,
    metadata: { orderId: order._id, number: order.number },
    payment_intent_data: { metadata: { orderId: order._id, number: order.number } },
    line_items: items,
    success_url: urls.success,
    cancel_url: urls.cancel,
    expires_at: nowSeconds + SESSION_MINUTES * 60,
  }
}

export class StripePaymentProvider implements PaymentProvider {
  readonly enabled = true
  private readonly stripe: Stripe
  constructor(secretKey: string) {
    this.stripe = new Stripe(secretKey)
  }
  async createSession(order: Order, urls: { success: string; cancel: string }) {
    // the idempotency key makes a retried request return the same session instead of a second one
    const session = await this.stripe.checkout.sessions.create(
      sessionParams(order, urls),
      {
        idempotencyKey: `order-${order._id}`,
      },
    )
    if (!session.url) throw new Error('Stripe returned no checkout URL')
    return { id: session.id, url: session.url }
  }
  async retrieveSession(id: string): Promise<SessionState> {
    const s = await this.stripe.checkout.sessions.retrieve(id)
    if (s.payment_status === 'paid') return 'paid'
    return s.status === 'expired' ? 'expired' : 'unpaid'
  }
  async expireSession(id: string) {
    await this.stripe.checkout.sessions.expire(id).catch(() => {
      /* already completed or expired */
    })
  }
}

/** Used when no key is configured. */
export class DisabledPaymentProvider implements PaymentProvider {
  readonly enabled = false
  async createSession(): Promise<never> {
    throw new Error('payments are not configured')
  }
  async retrieveSession(): Promise<SessionState> {
    return 'unpaid'
  }
  async expireSession() {}
}
