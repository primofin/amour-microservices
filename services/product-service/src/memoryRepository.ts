import { randomBytes } from 'node:crypto'
import type { ProductRepository } from './repository.js'
import type { Product, ProductFilter, ProductInput } from './types.js'

export class InMemoryProductRepository implements ProductRepository {
  private readonly items = new Map<string, Product>()

  async list(f: ProductFilter) {
    const terms = f.q?.toLowerCase().split(/\s+/).filter(Boolean) ?? []
    const all = [...this.items.values()]
      .filter((p) => !f.category || p.category === f.category)
      .filter((p) => !f.variant || p.variants?.includes(f.variant))
      .filter((p) => !f.ids || f.ids.includes(p._id))
      .filter((p) => {
        const hay = `${p.name} ${p.description ?? ''}`.toLowerCase()
        return terms.every((t) => hay.includes(t))
      })
      .sort((a, b) => b.date.localeCompare(a.date))
    const start = (f.page - 1) * f.limit
    return { items: all.slice(start, start + f.limit), total: all.length }
  }
  async findById(id: string) {
    return this.items.get(id) ?? null
  }
  async create(input: ProductInput) {
    const p: Product = {
      ...input,
      _id: randomBytes(12).toString('hex'),
      date: new Date().toISOString(),
    }
    this.items.set(p._id, p)
    return p
  }
  async update(id: string, patch: Partial<ProductInput>) {
    const current = this.items.get(id)
    if (!current) return null
    const next = { ...current, ...patch }
    this.items.set(id, next)
    return next
  }
  async delete(id: string) {
    const current = this.items.get(id) ?? null
    this.items.delete(id)
    return current
  }
}
