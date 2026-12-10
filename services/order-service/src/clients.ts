import {
  AppError,
  UpstreamError,
  fetchJson,
  INTERNAL_KEY_HEADER,
  signAccessToken,
} from '@amour/common'
import type { CartView, StockLine } from './types.js'

export interface CartClient {
  get(userId: string, requestId?: string): Promise<CartView>
  clear(userId: string, requestId?: string): Promise<void>
}

export interface StockClient {
  /** All lines or none. Throws AppError 409 out_of_stock when something is not available. */
  reserve(lines: StockLine[], requestId?: string): Promise<void>
  release(lines: StockLine[], requestId?: string): Promise<void>
  sold(lines: StockLine[], requestId?: string): Promise<void>
}

const upstream =
  (what: string) =>
  (e: unknown): never => {
    if (e instanceof UpstreamError && e.status === 409)
      throw new AppError(
        409,
        'out_of_stock',
        'Not enough stock for one of the items',
        (e.body as { error?: { details?: unknown } })?.error?.details,
      )
    throw new AppError(502, 'upstream_error', `${what} is unavailable`)
  }

/** Reads and empties the user's cart by calling cart-service with a short-lived token for that user. */
export class HttpCartClient implements CartClient {
  constructor(
    private readonly baseUrl: string,
    private readonly jwtSecret: string,
  ) {}
  private auth(userId: string) {
    return {
      authorization: `Bearer ${signAccessToken({ userId, isAdmin: false }, this.jwtSecret, 60)}`,
    }
  }
  get(userId: string, requestId?: string) {
    return fetchJson<CartView>(`${this.baseUrl}/api/v1/cart`, {
      headers: this.auth(userId),
      requestId,
    }).catch(upstream('Cart service'))
  }
  async clear(userId: string, requestId?: string) {
    await fetchJson<void>(`${this.baseUrl}/api/v1/cart`, {
      method: 'DELETE',
      headers: this.auth(userId),
      requestId,
    }).catch(upstream('Cart service'))
  }
}

/** Calls product-service's internal stock endpoints with the shared key. */
export class HttpStockClient implements StockClient {
  constructor(
    private readonly baseUrl: string,
    private readonly internalKey: string,
  ) {}
  private call(path: string, lines: StockLine[], requestId?: string) {
    return fetchJson<void>(`${this.baseUrl}/internal/stock/${path}`, {
      method: 'POST',
      headers: { [INTERNAL_KEY_HEADER]: this.internalKey },
      body: { items: lines },
      requestId,
      // stock changes are not idempotent: never retry them into a double effect
      retries: 0,
    }).catch(upstream('Product service'))
  }
  reserve(lines: StockLine[], requestId?: string) {
    return this.call('reserve', lines, requestId)
  }
  release(lines: StockLine[], requestId?: string) {
    return this.call('release', lines, requestId)
  }
  sold(lines: StockLine[], requestId?: string) {
    return this.call('sold', lines, requestId)
  }
}
