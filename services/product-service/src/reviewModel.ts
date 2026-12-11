import mongoose from 'mongoose'

const reviewSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    userId: { type: String, required: true },
    authorName: { type: String, required: true, trim: true, maxlength: 40 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    date: { type: Date, default: Date.now },
  },
  { versionKey: false },
)

// one review per user and product; also serves "reviews of a product, newest first"
reviewSchema.index({ productId: 1, userId: 1 }, { unique: true })
reviewSchema.index({ productId: 1, date: -1 })

export const ReviewModel = mongoose.model('Review', reviewSchema)
