import mongoose from 'mongoose'

// Field names match the legacy collection so existing data restores without a transform.
// `orderBy` is intentionally gone (belongs to a future order service).
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    images: { type: [String], required: true },
    description: { type: String },
    category: { type: String, required: true, lowercase: true, trim: true, index: true },
    variants: { type: [String] },
    size: { type: mongoose.Schema.Types.Mixed, required: true },
    date: { type: Date, default: Date.now }, // function reference, evaluated per document (legacy bug D9)
  },
  { versionKey: false },
)

productSchema.index({ name: 'text', description: 'text' })
productSchema.index({ date: -1 })
productSchema.index({ variants: 1 })

export const ProductModel = mongoose.model('Product', productSchema)
