import { forbidden, notFound } from '@amour/common'
import type { AuthUser } from '@amour/common'
import type { ProductRepository } from './repository.js'
import type { ReviewRepository } from './reviewRepository.js'
import type { Review, ReviewInput, ReviewPage } from './types.js'

const round1 = (n: number) => Math.round(n * 10) / 10

export class ReviewService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly products: ProductRepository,
  ) {}

  private async requireProduct(productId: string) {
    if (!(await this.products.findById(productId))) throw notFound('Product not found')
  }

  async list(productId: string, page: number, limit: number): Promise<ReviewPage> {
    await this.requireProduct(productId)
    const [{ items, total }, stats] = await Promise.all([
      this.reviews.list(productId, page, limit),
      this.reviews.stats(productId),
    ])
    return { items, total, page, limit, ...stats }
  }

  /** Creates the user's review of the product, or replaces the one they already wrote. */
  async save(productId: string, userId: string, input: ReviewInput): Promise<Review> {
    await this.requireProduct(productId)
    const review = await this.reviews.upsert(productId, userId, input)
    await this.syncRating(productId)
    return review
  }

  /** The author or an admin can delete a review. */
  async remove(productId: string, reviewId: string, auth: AuthUser): Promise<void> {
    const review = await this.reviews.findById(reviewId)
    if (!review || review.productId !== productId) throw notFound('Review not found')
    if (!auth.isAdmin && review.userId !== auth.userId) throw forbidden()
    await this.reviews.delete(reviewId)
    await this.syncRating(productId)
  }

  /**
   * `product.rating` is the average of the reviews, one decimal. With no reviews left it is left alone
   * (the admin-typed or seeded rating stays).
   */
  private async syncRating(productId: string) {
    const { average } = await this.reviews.stats(productId)
    if (average !== null)
      await this.products.update(productId, { rating: round1(average) })
  }
}
