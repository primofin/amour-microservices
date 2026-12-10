import { randomBytes } from 'node:crypto'
import type { NewOrder, Order, OrderStatus } from './types.js'

export interface OrderRepository {
  create(order: NewOrder): Promise<Order>
  findById(id: string): Promise<Order | null>
  list(filter: {
    userId?: string
    page: number
    limit: number
  }): Promise<{ items: Order[]; total: number }>
  /**
   * Compare-and-set: applies `patch` only if the order is still in status `from`. Returns the updated order,
   * or null when another request already moved it (this is what makes confirming twice safe).
   */
  transition(id: string, from: OrderStatus, patch: Partial<Order>): Promise<Order | null>
  setSession(id: string, sessionId: string): Promise<Order | null>
  /** Pending orders created before `before`, oldest first. */
  findStalePending(before: Date, limit: number): Promise<Order[]>
}

export class InMemoryOrderRepository implements OrderRepository {
  readonly orders = new Map<string, Order>()

  async create(order: NewOrder) {
    const created: Order = {
      ...structuredClone(order),
      _id: randomBytes(12).toString('hex'),
      status: 'pending',
      createdAt: new Date().toISOString(),
    }
    this.orders.set(created._id, created)
    return structuredClone(created)
  }
  async findById(id: string) {
    const o = this.orders.get(id)
    return o ? structuredClone(o) : null
  }
  async list(f: { userId?: string; page: number; limit: number }) {
    const all = [...this.orders.values()]
      .filter((o) => !f.userId || o.userId === f.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const start = (f.page - 1) * f.limit
    return {
      items: structuredClone(all.slice(start, start + f.limit)),
      total: all.length,
    }
  }
  async transition(id: string, from: OrderStatus, patch: Partial<Order>) {
    const o = this.orders.get(id)
    if (!o || o.status !== from) return null
    Object.assign(o, patch)
    return structuredClone(o)
  }
  async setSession(id: string, sessionId: string) {
    const o = this.orders.get(id)
    if (!o) return null
    o.stripeSessionId = sessionId
    return structuredClone(o)
  }
  async findStalePending(before: Date, limit: number) {
    return structuredClone(
      [...this.orders.values()]
        .filter((o) => o.status === 'pending' && new Date(o.createdAt) < before)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(0, limit),
    )
  }
}
