import { OrderModel } from './model.js'
import type { OrderRepository } from './repository.js'
import type { NewOrder, Order, OrderStatus } from './types.js'

type Row = Omit<Order, '_id' | 'createdAt' | 'paidAt' | 'cancelledAt'> & {
  _id: unknown
  createdAt: Date
  paidAt?: Date | null
  cancelledAt?: Date | null
}

const toOrder = (row: Row): Order => ({
  _id: String(row._id),
  number: row.number,
  userId: row.userId,
  status: row.status,
  lines: row.lines.map((l) => ({
    productId: l.productId,
    name: l.name,
    image: l.image ?? undefined,
    color: l.color ?? undefined,
    size: l.size ?? undefined,
    unitCents: l.unitCents,
    quantity: l.quantity,
  })),
  subtotalCents: row.subtotalCents,
  vatCents: row.vatCents,
  totalCents: row.totalCents,
  currency: 'eur',
  shipping: {
    fullName: row.shipping.fullName,
    line1: row.shipping.line1,
    line2: row.shipping.line2 ?? undefined,
    city: row.shipping.city,
    postalCode: row.shipping.postalCode,
    country: row.shipping.country,
  },
  stripeSessionId: row.stripeSessionId ?? undefined,
  createdAt: row.createdAt.toISOString(),
  paidAt: row.paidAt?.toISOString(),
  cancelledAt: row.cancelledAt?.toISOString(),
})

export class MongoOrderRepository implements OrderRepository {
  async create(order: NewOrder) {
    const doc = await OrderModel.create(order)
    return toOrder(doc.toObject() as unknown as Row)
  }
  async findById(id: string) {
    const row = await OrderModel.findById(id).lean<Row>()
    return row ? toOrder(row) : null
  }
  async list(f: { userId?: string; page: number; limit: number }) {
    const query = f.userId ? { userId: f.userId } : {}
    const [rows, total] = await Promise.all([
      OrderModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip((f.page - 1) * f.limit)
        .limit(f.limit)
        .lean<Row[]>(),
      OrderModel.countDocuments(query),
    ])
    return { items: rows.map(toOrder), total }
  }
  async transition(id: string, from: OrderStatus, patch: Partial<Order>) {
    const row = await OrderModel.findOneAndUpdate(
      { _id: id, status: from },
      { $set: patch },
      { returnDocument: 'after' },
    ).lean<Row>()
    return row ? toOrder(row) : null
  }
  async setSession(id: string, sessionId: string) {
    const row = await OrderModel.findByIdAndUpdate(
      id,
      { $set: { stripeSessionId: sessionId } },
      { returnDocument: 'after' },
    ).lean<Row>()
    return row ? toOrder(row) : null
  }
  async findStalePending(before: Date, limit: number) {
    const rows = await OrderModel.find({ status: 'pending', createdAt: { $lt: before } })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean<Row[]>()
    return rows.map(toOrder)
  }
}
