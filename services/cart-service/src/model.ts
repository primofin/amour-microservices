import mongoose from 'mongoose'

const cartSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    items: [
      {
        _id: false,
        productId: { type: String, required: true },
        color: { type: String },
        size: { type: String },
        quantity: { type: Number, required: true, min: 1, max: 99 },
      },
    ],
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: false },
)

cartSchema.index({ userId: 1 }, { unique: true })

export const ttlSeconds = (days: number) => days * 24 * 60 * 60
export const CartModel = mongoose.model('Cart', cartSchema)

/** Idle carts expire (also covers carts of deleted users, which cart-service cannot see). */
export async function ensureIndexes(ttlDays: number) {
  await CartModel.createIndexes()
  await CartModel.collection.createIndex(
    { updatedAt: 1 },
    { expireAfterSeconds: ttlSeconds(ttlDays), name: 'cart_ttl' },
  )
}
