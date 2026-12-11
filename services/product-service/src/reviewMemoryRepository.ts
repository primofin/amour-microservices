import { randomBytes } from 'node:crypto'
import type { ReviewRepository } from './reviewRepository.js'
import type { Review, ReviewInput, ReviewStats } from './types.js'

export class InMemoryReviewRepository implements ReviewRepository {
  private readonly items = new Map<string, Review>()

  private of(productId: string) {
    return [...this.items.values()]
      .filter((r) => r.productId === productId)
      .sort((a, b) => b.date.localeCompare(a.date))
  }
  async list(productId: string, page: number, limit: number) {
    const all = this.of(productId)
    return { items: all.slice((page - 1) * limit, page * limit), total: all.length }
  }
  async stats(productId: string): Promise<ReviewStats> {
    const distribution = [0, 0, 0, 0, 0]
    for (const r of this.of(productId)) distribution[r.rating - 1]!++
    const count = distribution.reduce((a, b) => a + b, 0)
    const sum = distribution.reduce((a, n, i) => a + n * (i + 1), 0)
    return { count, average: count ? sum / count : null, distribution }
  }
  async upsert(productId: string, userId: string, input: ReviewInput) {
    const existing = this.of(productId).find((r) => r.userId === userId)
    const review: Review = {
      _id: existing?._id ?? randomBytes(12).toString('hex'),
      productId,
      userId,
      ...input,
      date: new Date().toISOString(),
    }
    this.items.set(review._id, review)
    return review
  }
  async findById(id: string) {
    return this.items.get(id) ?? null
  }
  async delete(id: string) {
    this.items.delete(id)
  }
  async deleteByProduct(productId: string) {
    for (const r of this.of(productId)) this.items.delete(r._id)
  }
}
