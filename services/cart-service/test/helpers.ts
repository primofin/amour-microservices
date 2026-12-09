import { UpstreamError } from '@amour/common'
import type { ProductClient } from '../src/productClient.js'
import type { ProductSummary } from '../src/types.js'

export const id = (n: number) => n.toString(16).padStart(24, '0')

export const product = (n: number, price = 10): ProductSummary => ({
  _id: id(n),
  name: `Product ${n}`,
  price,
  images: [`https://img/${n}.jpg`],
  category: 'women',
  size: 'M',
})

export class FakeProducts implements ProductClient {
  catalog = new Map<string, ProductSummary>()
  down = false
  calls: string[][] = []
  constructor(items: ProductSummary[] = []) {
    items.forEach((p) => this.catalog.set(p._id, p))
  }
  async getMany(ids: string[]) {
    this.calls.push(ids)
    if (this.down) throw new UpstreamError('down')
    return ids.flatMap((i) => this.catalog.get(i) ?? [])
  }
}
