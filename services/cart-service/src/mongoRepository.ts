import { CartModel } from './model.js'
import type { CartRepository } from './repository.js'
import type { CartItem } from './types.js'

export class MongoCartRepository implements CartRepository {
  async get(userId: string): Promise<CartItem[]> {
    const doc = await CartModel.findOne({ userId }).lean<{ items: CartItem[] }>()
    return (doc?.items ?? []).map((i) => ({
      productId: i.productId,
      ...(i.color !== undefined && { color: i.color }),
      ...(i.size !== undefined && { size: i.size }),
      quantity: i.quantity,
    }))
  }
  async save(userId: string, items: CartItem[]) {
    await CartModel.updateOne({ userId }, { $set: { items } }, { upsert: true })
  }
  async clear(userId: string) {
    await CartModel.deleteOne({ userId })
  }
}
