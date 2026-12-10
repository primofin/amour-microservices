import mongoose from 'mongoose'

const orderSchema = new mongoose.Schema(
  {
    number: { type: String, required: true },
    userId: { type: String, required: true },
    status: { type: String, enum: ['pending', 'paid', 'cancelled'], default: 'pending' },
    lines: [
      {
        _id: false,
        productId: { type: String, required: true },
        name: { type: String, required: true },
        image: String,
        color: String,
        size: String,
        unitCents: { type: Number, required: true, min: 0 },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    subtotalCents: { type: Number, required: true },
    vatCents: { type: Number, required: true },
    totalCents: { type: Number, required: true },
    currency: { type: String, default: 'eur' },
    shipping: {
      _id: false,
      fullName: { type: String, required: true },
      line1: { type: String, required: true },
      line2: String,
      city: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
    },
    stripeSessionId: String,
    paidAt: Date,
    cancelledAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
)

orderSchema.index({ number: 1 }, { unique: true })
orderSchema.index({ userId: 1, createdAt: -1 })
orderSchema.index({ status: 1, createdAt: 1 })

export const OrderModel = mongoose.model('Order', orderSchema)
