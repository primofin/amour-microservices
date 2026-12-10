import { randomBytes } from 'node:crypto'
import type { ProductRepository } from './repository.js'
import type {
  Product,
  ProductFilter,
  ProductInput,
  ProductPatch,
  StockLine,
} from './types.js'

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
      .sort((a, b) => {
        if (f.sort === 'sold') return b.sold - a.sold || b.date.localeCompare(a.date)
        if (f.sort === 'priceAsc') return a.price - b.price
        if (f.sort === 'priceDesc') return b.price - a.price
        return b.date.localeCompare(a.date)
      })
    const start = (f.page - 1) * f.limit
    return { items: all.slice(start, start + f.limit), total: all.length }
  }
  async findById(id: string) {
    return this.items.get(id) ?? null
  }
  async create(input: ProductInput) {
    const p: Product = {
      ...input,
      sold: input.sold ?? 0,
      _id: randomBytes(12).toString('hex'),
      date: new Date().toISOString(),
    }
    this.items.set(p._id, p)
    return p
  }
  async update(id: string, patch: ProductPatch) {
    const current = this.items.get(id)
    if (!current) return null
    const { originalPrice, ...rest } = patch
    const next: Product = { ...current, ...rest } as Product
    if (originalPrice === null) delete next.originalPrice
    else if (originalPrice !== undefined) next.originalPrice = originalPrice
    this.items.set(id, next)
    return next
  }
  async delete(id: string) {
    const current = this.items.get(id) ?? null
    this.items.delete(id)
    return current
  }

  async adjustStock(line: StockLine, delta: number) {
    const p = this.items.get(line.productId)
    if (!p) return false
    if (line.size === undefined) return !p.skus?.length
    const sku = p.skus?.find(
      (s) => s.size === line.size && (line.color === undefined || s.color === line.color),
    )
    if (!sku || (delta < 0 && sku.stock < -delta)) return false
    sku.stock += delta
    return true
  }
  async addSold(productId: string, quantity: number) {
    const p = this.items.get(productId)
    if (p) p.sold += quantity
  }
}
