import mongoose from 'mongoose'

const wishlistSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    productId: { type: String, required: true },
    date: { type: Date, default: Date.now },
  },
  { versionKey: false },
)

// one row per saved product: a user saves a product once, and "my list, newest first" is one index scan
wishlistSchema.index({ userId: 1, productId: 1 }, { unique: true })
wishlistSchema.index({ userId: 1, date: -1 })
wishlistSchema.index({ productId: 1 })

export const WishlistModel = mongoose.model('Wishlist', wishlistSchema)
