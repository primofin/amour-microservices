import { badRequest, notFound } from '@amour/common'
import type { ProductRepository } from './repository.js'
import type { WishlistRepository } from './wishlistRepository.js'
import type { Product } from './types.js'

export const WISHLIST_MAX = 100

export class WishlistService {
  constructor(
    private readonly wishlist: WishlistRepository,
    private readonly products: ProductRepository,
  ) {}

  /** The saved products, most recently saved first. */
  async list(userId: string): Promise<{ items: Product[]; total: number }> {
    const ids = await this.wishlist.listIds(userId)
    if (ids.length === 0) return { items: [], total: 0 }
    const { items } = await this.products.list({ ids, page: 1, limit: WISHLIST_MAX })
    const byId = new Map(items.map((p) => [p._id, p]))
    // keep the saved order; a product deleted in the meantime just drops out
    const ordered = ids.flatMap((id) => byId.get(id) ?? [])
    return { items: ordered, total: ordered.length }
  }

  async add(userId: string, productId: string): Promise<void> {
    if (!(await this.products.findById(productId))) throw notFound('Product not found')
    const ids = await this.wishlist.listIds(userId)
    if (!ids.includes(productId) && ids.length >= WISHLIST_MAX)
      throw badRequest(`The wishlist holds at most ${WISHLIST_MAX} products`)
    await this.wishlist.add(userId, productId)
  }

  remove(userId: string, productId: string): Promise<void> {
    return this.wishlist.remove(userId, productId)
  }
}
