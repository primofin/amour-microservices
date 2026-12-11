import { AppError, badRequest, notFound, variantIssue } from '@amour/common'
import type { ProductRepository } from './repository.js'
import type { ReviewRepository } from './reviewRepository.js'
import type { WishlistRepository } from './wishlistRepository.js'
import type {
  Product,
  ProductFilter,
  ProductInput,
  ProductPage,
  ProductPatch,
  StockLine,
} from './types.js'

export class ProductService {
  constructor(
    private readonly repo: ProductRepository,
    private readonly reviews?: ReviewRepository,
    private readonly wishlist?: WishlistRepository,
  ) {}

  async list(filter: ProductFilter): Promise<ProductPage> {
    const { items, total } = await this.repo.list(filter)
    return { items, total, page: filter.page, limit: filter.limit }
  }

  async get(id: string): Promise<Product> {
    const product = await this.repo.findById(id)
    if (!product) throw notFound('Product not found')
    return product
  }

  create(input: ProductInput): Promise<Product> {
    return this.repo.create(input)
  }

  async update(id: string, patch: ProductPatch): Promise<Product> {
    // A discount must stay a discount: check the merged result when only one side changes.
    if (patch.price !== undefined || typeof patch.originalPrice === 'number') {
      const current = await this.repo.findById(id)
      if (!current) throw notFound('Product not found')
      const price = patch.price ?? current.price
      const original =
        patch.originalPrice === undefined ? current.originalPrice : patch.originalPrice
      if (original !== null && original !== undefined && original <= price) {
        throw badRequest('Original price must be higher than the price')
      }
    }
    // Colours, sizes and the single size must stay consistent: check the merged result.
    if ('colors' in patch || 'skus' in patch || 'size' in patch) {
      const current = await this.repo.findById(id)
      if (!current) throw notFound('Product not found')
      const issue = variantIssue({
        size: 'size' in patch ? patch.size : current.size,
        colors: 'colors' in patch ? patch.colors : current.colors,
        skus: 'skus' in patch ? patch.skus : current.skus,
      })
      if (issue) throw badRequest(issue)
    }
    const product = await this.repo.update(id, patch)
    if (!product) throw notFound('Product not found')
    return product
  }

  /**
   * Takes stock for an order. All lines or none: the database has no multi-document transactions here, so
   * lines already taken are given back when a later one fails.
   */
  async reserveStock(lines: StockLine[]): Promise<void> {
    const taken: StockLine[] = []
    for (const line of lines) {
      if (!(await this.repo.adjustStock(line, -line.quantity))) {
        await this.releaseStock(taken)
        throw new AppError(409, 'out_of_stock', 'Not enough stock for one of the items', {
          productId: line.productId,
          color: line.color,
          size: line.size,
        })
      }
      taken.push(line)
    }
  }

  /** Gives reserved stock back (cancelled or expired order). */
  async releaseStock(lines: StockLine[]): Promise<void> {
    for (const line of lines) await this.repo.adjustStock(line, line.quantity)
  }

  /** Counts units as sold once an order is paid. */
  async markSold(lines: StockLine[]): Promise<void> {
    for (const line of lines) await this.repo.addSold(line.productId, line.quantity)
  }

  async remove(id: string): Promise<void> {
    const product = await this.repo.delete(id)
    if (!product) throw notFound('Product not found')
    await this.reviews?.deleteByProduct(id)
    await this.wishlist?.deleteByProduct(id)
  }
}
