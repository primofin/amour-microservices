import { randomBytes } from 'node:crypto'
import type { Logger } from 'pino'
import { AppError, badRequest, forbidden, notFound } from '@amour/common'
import type { CartClient, StockClient } from './clients.js'
import { SESSION_MINUTES, type PaymentProvider } from './payments.js'
import type { OrderRepository } from './repository.js'
import type { Order, OrderLine, Shipping, StockLine } from './types.js'

export interface Caller {
  userId: string
  isAdmin: boolean
}

export interface OrderServiceOptions {
  /** VAT added on top of the product prices, e.g. 0.01. */
  vatRate: number
  /** Where Stripe sends the shopper back to (the public web origin). */
  publicUrl: string
}

const STALE_AFTER_MS = (SESSION_MINUTES + 1) * 60_000
const SWEEP_LIMIT = 20

/** AM-XXXXXXXX from an unambiguous alphabet (no 0/O/1/I). */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const orderNumber = () =>
  'AM-' + [...randomBytes(8)].map((b) => ALPHABET[b % ALPHABET.length]).join('')

const toStock = (lines: OrderLine[]): StockLine[] =>
  lines.map((l) => ({
    productId: l.productId,
    color: l.color,
    size: l.size,
    quantity: l.quantity,
  }))

export class OrderService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly carts: CartClient,
    private readonly stock: StockClient,
    private readonly payments: PaymentProvider,
    private readonly logger: Logger,
    private readonly opts: OrderServiceOptions,
  ) {}

  /**
   * Turns the caller's bag into a pending order, takes the stock and opens a Stripe Checkout Session.
   * Prices and stock come from the services, never from the browser.
   */
  async checkout(user: Caller, shipping: Shipping, requestId?: string) {
    if (!this.payments.enabled) {
      throw new AppError(
        503,
        'payments_not_configured',
        'Payments are not set up on this server yet',
      )
    }
    await this.sweep(requestId)
    const cart = await this.carts.get(user.userId, requestId)
    if (cart.items.length === 0) throw badRequest('Your bag is empty')

    for (const i of cart.items) {
      if (i.stock !== null && i.quantity > i.stock) {
        throw new AppError(
          409,
          'out_of_stock',
          `Only ${i.stock} left of ${i.product.name}`,
          {
            productId: i.product._id,
            available: i.stock,
          },
        )
      }
    }
    const lines: OrderLine[] = cart.items.map((i) => ({
      productId: i.product._id,
      name: i.product.name,
      image: i.product.images[0],
      color: i.color,
      size: i.size,
      unitCents: Math.round(i.product.price * 100),
      quantity: i.quantity,
    }))
    const subtotalCents = lines.reduce((n, l) => n + l.unitCents * l.quantity, 0)
    const vatCents = Math.round(subtotalCents * this.opts.vatRate)

    await this.stock.reserve(toStock(lines), requestId) // 409 if someone bought the last unit meanwhile
    const order = await this.repo.create({
      number: orderNumber(),
      userId: user.userId,
      lines,
      subtotalCents,
      vatCents,
      totalCents: subtotalCents + vatCents,
      currency: 'eur',
      shipping,
    })
    try {
      const base = this.opts.publicUrl.replace(/\/$/, '')
      const session = await this.payments.createSession(order, {
        success: `${base}/checkout/success?order=${order._id}`,
        cancel: `${base}/checkout/cancel?order=${order._id}`,
      })
      const updated = await this.repo.setSession(order._id, session.id)
      return { order: updated ?? order, checkoutUrl: session.url }
    } catch (e) {
      this.logger.error(
        { err: e, orderId: order._id },
        'could not open the payment session',
      )
      await this.cancelPending(order, requestId)
      throw new AppError(
        502,
        'payment_error',
        'Could not start the payment, please try again',
      )
    }
  }

  /**
   * Called when the shopper comes back from Stripe: asks Stripe whether the session was paid. Safe to call
   * any number of times, the order is marked paid (and stock counted as sold) exactly once.
   */
  async confirm(user: Caller, id: string, requestId?: string): Promise<Order> {
    const order = await this.getOwned(user, id)
    return this.reconcile(order, requestId)
  }

  /** Shopper left the payment page: give the stock back. A paid order cannot be cancelled here. */
  async cancel(user: Caller, id: string, requestId?: string): Promise<Order> {
    const order = await this.getOwned(user, id)
    if (order.status === 'paid')
      throw new AppError(409, 'conflict', 'This order is already paid')
    if (order.status === 'cancelled') return order
    // the shopper may have paid in another tab just before: Stripe decides
    const settled = await this.reconcile(order, requestId, { cancelIfUnpaid: false })
    if (settled.status !== 'pending') return settled
    return (await this.cancelPending(settled, requestId)) ?? settled
  }

  async get(user: Caller, id: string): Promise<Order> {
    return this.getOwned(user, id)
  }

  async list(
    user: Caller,
    q: { all?: boolean | undefined; page: number; limit: number },
  ) {
    if (q.all && !user.isAdmin) throw forbidden('Admin access required')
    await this.sweep()
    const { items, total } = await this.repo.list({
      ...(q.all ? {} : { userId: user.userId }),
      page: q.page,
      limit: q.limit,
    })
    return { items, total, page: q.page, limit: q.limit }
  }

  // ------------------------------------------------------------------ internals

  /** Owners and admins only; a stranger gets the same 404 as a missing order. */
  private async getOwned(user: Caller, id: string): Promise<Order> {
    const order = await this.repo.findById(id)
    if (!order || (order.userId !== user.userId && !user.isAdmin))
      throw notFound('Order not found')
    return order
  }

  /** Moves a pending order forward according to what Stripe says about its session. */
  private async reconcile(
    order: Order,
    requestId?: string,
    { cancelIfUnpaid = true }: { cancelIfUnpaid?: boolean } = {},
  ): Promise<Order> {
    if (order.status !== 'pending') return order
    if (!order.stripeSessionId) {
      // the process died between creating the order and opening the session
      return (await this.cancelPending(order, requestId)) ?? order
    }
    const state = await this.payments
      .retrieveSession(order.stripeSessionId)
      .catch((e: unknown) => {
        this.logger.error(
          { err: e, orderId: order._id },
          'could not read the payment session',
        )
        throw new AppError(
          502,
          'payment_error',
          'Could not check the payment, please try again',
        )
      })
    if (state === 'paid') return this.markPaid(order, requestId)
    if (state === 'expired' && cancelIfUnpaid)
      return (await this.cancelPending(order, requestId)) ?? order
    return order
  }

  private async markPaid(order: Order, requestId?: string): Promise<Order> {
    const won = await this.repo.transition(order._id, 'pending', {
      status: 'paid',
      paidAt: new Date().toISOString(),
    })
    // another request already handled it: nothing more to do, and nothing to repeat
    if (!won) return (await this.repo.findById(order._id)) ?? order
    // best effort: the money is taken, so a failure here must not undo the order
    await this.stock
      .sold(toStock(order.lines), requestId)
      .catch((e: unknown) =>
        this.logger.error(
          { err: e, orderId: order._id },
          'could not count the sold units',
        ),
      )
    await this.carts
      .clear(order.userId, requestId)
      .catch((e: unknown) =>
        this.logger.error({ err: e, orderId: order._id }, 'could not empty the bag'),
      )
    return won
  }

  /** pending -> cancelled and the stock goes back, once. Returns null if the order was no longer pending. */
  private async cancelPending(order: Order, requestId?: string): Promise<Order | null> {
    const won = await this.repo.transition(order._id, 'pending', {
      status: 'cancelled',
      cancelledAt: new Date().toISOString(),
    })
    if (!won) return null
    await this.stock
      .release(toStock(order.lines), requestId)
      .catch((e: unknown) =>
        this.logger.error(
          { err: e, orderId: order._id },
          'could not release the reserved stock',
        ),
      )
    if (order.stripeSessionId) await this.payments.expireSession(order.stripeSessionId)
    return won
  }

  /** Abandoned checkouts (shopper closed the tab) free their stock once the Stripe session is over. */
  private async sweep(requestId?: string) {
    const stale = await this.repo
      .findStalePending(new Date(Date.now() - STALE_AFTER_MS), SWEEP_LIMIT)
      .catch(() => [])
    for (const order of stale) {
      await this.reconcile(order, requestId).catch((e: unknown) =>
        this.logger.warn(
          { err: e, orderId: order._id },
          'could not settle a stale order',
        ),
      )
      // still unpaid and past its expiry: Stripe has closed it, so free the stock
      const now = await this.repo.findById(order._id)
      if (now?.status === 'pending') await this.cancelPending(now, requestId)
    }
  }
}
