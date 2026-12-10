import mongoose from 'mongoose'

// Field names match the legacy collection so existing data restores without a transform.
// `orderBy` is intentionally gone (belongs to a future order service).
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    rating: { type: Number, min: 0, max: 5 },
    sold: { type: Number, min: 0, default: 0 },
    images: { type: [String], required: true },
    description: { type: String },
    category: { type: String, required: true, lowercase: true, trim: true, index: true },
    variants: { type: [String] },
    // single size for products without a stock table (skus)
    size: {
      type: mongoose.Schema.Types.Mixed,
      required: function (this: { skus?: unknown[] }) {
        return !this.skus?.length
      },
    },
    colors: {
      type: [
        {
          _id: false,
          name: String,
          hex: String,
          images: { type: [String], default: undefined },
        },
      ],
      default: undefined,
    },
    skus: {
      type: [
        {
          _id: false,
          color: String,
          size: { type: String, required: true },
          stock: { type: Number, required: true, min: 0 },
        },
      ],
      default: undefined,
    },
    date: { type: Date, default: Date.now }, // function reference, evaluated per document (legacy bug D9)
  },
  { versionKey: false },
)

productSchema.index({ name: 'text', description: 'text' })
productSchema.index({ date: -1 })
productSchema.index({ variants: 1 })
productSchema.index({ sold: -1 })
productSchema.index({ price: 1 })

export const ProductModel = mongoose.model('Product', productSchema)
