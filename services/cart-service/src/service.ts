import { AppError, UpstreamError, notFound } from '@amour/common'
import {
  addItem,
  dropProducts,
  mergeCarts,
  removeItem,
  setQuantity,
} from './cartLogic.js'
import type { ProductClient } from './productClient.js'
import type { CartRepository } from './repository.js'
import type { CartItem, PopulatedCart, ProductSummary } from './types.js'

const unavailable = (e: unknown): never => {
  if (e instanceof UpstreamError)
    throw new AppError(502, 'upstream_error', 'Product catalog is unavailable')
  throw e
}

const round2 = (n: number) => Math.round(n * 100) / 100

export class CartService {
  constructor(
    private readonly repo: CartRepository,
    private readonly products: ProductClient,
  ) {}

  private async lookup(
    ids: string[],
    requestId?: string,
  ): Promise<Map<string, ProductSummary>> {
    const found = await this.products.getMany(ids, requestId).catch(unavailable)
    return new Map(found.map((p) => [p._id, p]))
  }

  /** Prices and details always come from product-service. Lines whose product no longer exists are pruned (D18). */
  async get(userId: string, requestId?: string): Promise<PopulatedCart> {
    const items = await this.repo.get(userId)
    return this.populate(userId, items, requestId)
  }

  private async populate(
    userId: string,
    items: CartItem[],
    requestId?: string,
  ): Promise<PopulatedCart> {
    const byId = await this.lookup(
      items.map((i) => i.productId),
      requestId,
    )
    const missing = new Set(
      items.filter((i) => !byId.has(i.productId)).map((i) => i.productId),
    )
    let live = items
    if (missing.size > 0) {
      live = dropProducts(items, missing)
      await this.repo.save(userId, live)
    }
    const lines = live.map((i) => ({
      product: byId.get(i.productId)!,
      quantity: i.quantity,
    }))
    return {
      items: lines,
      totalQuantity: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: round2(lines.reduce((s, l) => s + l.product.price * l.quantity, 0)),
    }
  }

  private async requireProduct(productId: string, requestId?: string) {
    if (!(await this.lookup([productId], requestId)).has(productId))
      throw notFound('Product not found')
  }

  async addItem(userId: string, productId: string, quantity: number, requestId?: string) {
    await this.requireProduct(productId, requestId)
    const next = addItem(await this.repo.get(userId), productId, quantity)
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  /** quantity 0 removes the line. */
  async setItem(userId: string, productId: string, quantity: number, requestId?: string) {
    if (quantity > 0) await this.requireProduct(productId, requestId)
    const next = setQuantity(await this.repo.get(userId), productId, quantity)
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  async removeItem(userId: string, productId: string, requestId?: string) {
    const next = removeItem(await this.repo.get(userId), productId)
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  /** Merges a guest cart into the server cart; guest lines for unknown products are ignored. */
  async merge(userId: string, guest: CartItem[], requestId?: string) {
    const byId = await this.lookup(
      guest.map((g) => g.productId),
      requestId,
    )
    const valid = guest.filter((g) => byId.has(g.productId))
    const next = mergeCarts(await this.repo.get(userId), valid)
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  async clear(userId: string) {
    await this.repo.clear(userId)
  }
}
