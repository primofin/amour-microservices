import { AppError, createLogger } from '@amour/common'
import type { CartClient, StockClient } from '../src/clients.js'
import type { PaymentProvider, SessionState } from '../src/payments.js'
import type { CartView, Shipping, StockLine } from '../src/types.js'

export const logger = createLogger({ service: 'test', level: 'silent' })
export const id = (n: number) => n.toString(16).padStart(24, '0')

export const shipping: Shipping = {
  fullName: 'Ada Lovelace',
  line1: '1 Analytical Way',
  city: 'Helsinki',
  postalCode: '00100',
  country: 'FI',
}

/** A bag line. `stock` null = product without a stock table. */
export const cartLine = (
  n: number,
  price: number,
  quantity: number,
  opts: { color?: string; size?: string; stock?: number | null } = {},
): CartView['items'][number] => ({
  product: {
    _id: id(n),
    name: `Product ${n}`,
    price,
    images: [`https://img.test/${n}.jpg`],
  },
  quantity,
  ...(opts.color !== undefined && { color: opts.color }),
  ...(opts.size !== undefined && { size: opts.size }),
  stock: opts.stock === undefined ? 50 : opts.stock,
})

export class FakeCarts implements CartClient {
  carts = new Map<string, CartView>()
  cleared: string[] = []
  down = false
  async get(userId: string) {
    if (this.down)
      throw new AppError(502, 'upstream_error', 'Cart service is unavailable')
    return this.carts.get(userId) ?? { items: [] }
  }
  async clear(userId: string) {
    if (this.down) throw new Error('down')
    this.carts.delete(userId)
    this.cleared.push(userId)
  }
}

const key = (l: StockLine) => `${l.productId}|${l.color ?? ''}|${l.size ?? ''}`

/** Mirrors product-service: reserving is all-or-nothing and never goes below zero. */
export class FakeStock implements StockClient {
  available = new Map<string, number>()
  reserved: StockLine[][] = []
  released: StockLine[][] = []
  soldCalls: StockLine[][] = []
  failSold = false
  set(l: StockLine, units: number) {
    this.available.set(key(l), units)
  }
  async reserve(lines: StockLine[]) {
    const taken: StockLine[] = []
    for (const l of lines) {
      const have = this.available.get(key(l))
      // lines for products without a stock table (no size) are not tracked
      if (have !== undefined && have < l.quantity) {
        for (const t of taken)
          this.available.set(key(t), (this.available.get(key(t)) ?? 0) + t.quantity)
        throw new AppError(409, 'out_of_stock', 'Not enough stock for one of the items')
      }
      if (have !== undefined) this.available.set(key(l), have - l.quantity)
      taken.push(l)
    }
    this.reserved.push(lines)
  }
  async release(lines: StockLine[]) {
    for (const l of lines)
      if (this.available.has(key(l)))
        this.available.set(key(l), this.available.get(key(l))! + l.quantity)
    this.released.push(lines)
  }
  async sold(lines: StockLine[]) {
    if (this.failSold) throw new Error('product-service down')
    this.soldCalls.push(lines)
  }
}

export class FakePayments implements PaymentProvider {
  enabled = true
  sessions = new Map<string, SessionState>()
  expired: string[] = []
  failCreate = false
  failRetrieve = false
  urls: { success: string; cancel: string }[] = []
  private n = 0
  async createSession(_order: unknown, urls: { success: string; cancel: string }) {
    if (this.failCreate) throw new Error('stripe down')
    const sid = `cs_test_${++this.n}`
    this.sessions.set(sid, 'unpaid')
    this.urls.push(urls)
    return { id: sid, url: `https://checkout.test/${sid}` }
  }
  async retrieveSession(sid: string) {
    if (this.failRetrieve) throw new Error('stripe down')
    return this.sessions.get(sid) ?? 'unpaid'
  }
  async expireSession(sid: string) {
    this.expired.push(sid)
    if (this.sessions.get(sid) === 'unpaid') this.sessions.set(sid, 'expired')
  }
}
