import { AppError, UpstreamError, notFound } from '@amour/common'
import { MAX_QUANTITY, addItem, sameLine, setQuantity } from './cartLogic.js'
import type { ProductClient } from './productClient.js'
import type { CartRepository } from './repository.js'
import type { CartItem, LineRef, PopulatedCart, ProductSummary } from './types.js'
import { findSku, hasStockTable, outOfStock, resolveLine } from './variants.js'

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
    // Lines are pruned when their product was deleted (D18) or the colour/size no longer exists.
    type Live = { item: CartItem; product: ProductSummary; stock: number | null }
    const lines = items.flatMap((i): Live[] => {
      const product = byId.get(i.productId)
      if (!product) return []
      if (!hasStockTable(product)) {
        return i.color === undefined && i.size === undefined
          ? [{ item: i, product, stock: null }]
          : []
      }
      const sku = findSku(product, i.color, i.size)
      return sku ? [{ item: i, product, stock: sku.stock }] : []
    })
    if (lines.length !== items.length) {
      await this.repo.save(
        userId,
        lines.map((l) => l.item),
      )
    }
    const populated = lines.map((l) => ({
      product: l.product,
      quantity: l.item.quantity,
      ...(l.item.color !== undefined && { color: l.item.color }),
      ...(l.item.size !== undefined && { size: l.item.size }),
      stock: l.stock,
    }))
    return {
      items: populated,
      totalQuantity: populated.reduce((n, l) => n + l.quantity, 0),
      subtotal: round2(populated.reduce((s, l) => s + l.product.price * l.quantity, 0)),
    }
  }

  private async requireProduct(productId: string, requestId?: string) {
    const product = (await this.lookup([productId], requestId)).get(productId)
    if (!product) throw notFound('Product not found')
    return product
  }

  async addItem(
    userId: string,
    productId: string,
    quantity: number,
    requestId?: string,
    variant: { color?: string | undefined; size?: string | undefined } = {},
  ) {
    const product = await this.requireProduct(productId, requestId)
    const { ref, stock } = resolveLine(product, variant)
    const current = await this.repo.get(userId)
    const have = current.find((i) => sameLine(i, ref))?.quantity ?? 0
    if (stock !== null && have + quantity > stock) throw outOfStock(stock)
    const next = addItem(current, ref, quantity)
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  /** quantity 0 removes the line. */
  async setItem(
    userId: string,
    productId: string,
    quantity: number,
    requestId?: string,
    variant: { color?: string | undefined; size?: string | undefined } = {},
  ) {
    const current = await this.repo.get(userId)
    let ref: LineRef = { productId, ...variant }
    if (quantity > 0) {
      const product = await this.requireProduct(productId, requestId)
      const resolved = resolveLine(product, variant)
      ref = resolved.ref
      if (resolved.stock !== null && quantity > resolved.stock)
        throw outOfStock(resolved.stock)
    } else {
      // removing: match the stored spelling of the line when the product still exists
      const stored = current.find(
        (i) =>
          i.productId === productId &&
          i.color?.toLowerCase() === variant.color?.toLowerCase() &&
          i.size?.toLowerCase() === variant.size?.toLowerCase(),
      )
      if (stored) ref = stored
    }
    const next = setQuantity(current, ref, quantity)
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  async removeItem(
    userId: string,
    productId: string,
    requestId?: string,
    variant: { color?: string | undefined; size?: string | undefined } = {},
  ) {
    return this.setItem(userId, productId, 0, requestId, variant)
  }

  /**
   * Merges a guest cart into the server cart. Guest lines for unknown products or variants are ignored
   * and quantities are capped at the stock instead of failing the whole merge.
   */
  async merge(userId: string, guest: CartItem[], requestId?: string) {
    const byId = await this.lookup(
      guest.map((g) => g.productId),
      requestId,
    )
    const server = await this.repo.get(userId)
    let next = server
    for (const g of guest) {
      const product = byId.get(g.productId)
      if (!product) continue
      let resolved: ReturnType<typeof resolveLine>
      try {
        resolved = resolveLine(product, g)
      } catch {
        continue
      }
      const have = next.find((i) => sameLine(i, resolved.ref))?.quantity ?? 0
      const cap = Math.min(MAX_QUANTITY, resolved.stock ?? MAX_QUANTITY)
      const quantity = Math.min(have + g.quantity, cap)
      if (quantity > have) next = setQuantity(next, resolved.ref, quantity)
    }
    await this.repo.save(userId, next)
    return this.populate(userId, next, requestId)
  }

  async clear(userId: string) {
    await this.repo.clear(userId)
  }
}
