import type { Review, ReviewInput, ReviewStats } from './types.js'

export interface ReviewRepository {
  list(
    productId: string,
    page: number,
    limit: number,
  ): Promise<{ items: Review[]; total: number }>
  stats(productId: string): Promise<ReviewStats>
  /** One review per user and product: a second call replaces the first. */
  upsert(productId: string, userId: string, input: ReviewInput): Promise<Review>
  findById(id: string): Promise<Review | null>
  delete(id: string): Promise<void>
  deleteByProduct(productId: string): Promise<void>
}
