import { ReviewModel } from './reviewModel.js'
import type { ReviewRepository } from './reviewRepository.js'
import type { Review, ReviewInput, ReviewStats } from './types.js'

interface Row {
  _id: unknown
  productId: string
  userId: string
  authorName: string
  rating: number
  comment: string
  date?: Date
}

const toReview = (r: Row): Review => ({
  _id: String(r._id),
  productId: r.productId,
  userId: r.userId,
  authorName: r.authorName,
  rating: r.rating,
  comment: r.comment,
  date: (r.date ?? new Date(0)).toISOString(),
})

export class MongoReviewRepository implements ReviewRepository {
  async list(productId: string, page: number, limit: number) {
    const [rows, total] = await Promise.all([
      ReviewModel.find({ productId })
        .sort({ date: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<Row[]>(),
      ReviewModel.countDocuments({ productId }),
    ])
    return { items: rows.map(toReview), total }
  }

  async stats(productId: string): Promise<ReviewStats> {
    const groups = await ReviewModel.aggregate<{ _id: number; n: number }>([
      { $match: { productId } },
      { $group: { _id: '$rating', n: { $sum: 1 } } },
    ])
    const distribution = [0, 0, 0, 0, 0]
    for (const g of groups) if (g._id >= 1 && g._id <= 5) distribution[g._id - 1] = g.n
    const count = distribution.reduce((a, b) => a + b, 0)
    const sum = distribution.reduce((a, n, i) => a + n * (i + 1), 0)
    return { count, average: count ? sum / count : null, distribution }
  }

  async upsert(productId: string, userId: string, input: ReviewInput) {
    const row = await ReviewModel.findOneAndUpdate(
      { productId, userId },
      { $set: { ...input, date: new Date() } },
      { upsert: true, returnDocument: 'after', runValidators: true },
    ).lean<Row>()
    return toReview(row!)
  }

  async findById(id: string) {
    const row = await ReviewModel.findById(id).lean<Row>()
    return row ? toReview(row) : null
  }

  async delete(id: string) {
    await ReviewModel.deleteOne({ _id: id })
  }

  async deleteByProduct(productId: string) {
    await ReviewModel.deleteMany({ productId })
  }
}
