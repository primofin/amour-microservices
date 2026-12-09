import type { CartItem } from './types.js'

export interface CartRepository {
  get(userId: string): Promise<CartItem[]>
  save(userId: string, items: CartItem[]): Promise<void>
  clear(userId: string): Promise<void>
}

export class InMemoryCartRepository implements CartRepository {
  private readonly carts = new Map<string, CartItem[]>()
  async get(userId: string) {
    return structuredClone(this.carts.get(userId) ?? [])
  }
  async save(userId: string, items: CartItem[]) {
    this.carts.set(userId, structuredClone(items))
  }
  async clear(userId: string) {
    this.carts.delete(userId)
  }
}
