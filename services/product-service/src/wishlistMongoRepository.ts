import { WishlistModel } from './wishlistModel.js'
import type { WishlistRepository } from './wishlistRepository.js'

export class MongoWishlistRepository implements WishlistRepository {
  async listIds(userId: string) {
    const rows = await WishlistModel.find({ userId })
      .sort({ date: -1, _id: -1 })
      .lean<{ productId: string }[]>()
    return rows.map((r) => r.productId)
  }

  async add(userId: string, productId: string) {
    // $setOnInsert keeps the original date when it is saved again
    await WishlistModel.updateOne(
      { userId, productId },
      { $setOnInsert: { date: new Date() } },
      { upsert: true },
    )
  }

  async remove(userId: string, productId: string) {
    await WishlistModel.deleteOne({ userId, productId })
  }

  async deleteByProduct(productId: string) {
    await WishlistModel.deleteMany({ productId })
  }
}
