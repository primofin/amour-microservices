import { notFound } from '@amour/common'
import type { ProductRepository } from './repository.js'
import type { Product, ProductFilter, ProductInput, ProductPage } from './types.js'

export class ProductService {
  constructor(private readonly repo: ProductRepository) {}

  async list(filter: ProductFilter): Promise<ProductPage> {
    const { items, total } = await this.repo.list(filter)
    return { items, total, page: filter.page, limit: filter.limit }
  }

  async get(id: string): Promise<Product> {
    const product = await this.repo.findById(id)
    if (!product) throw notFound('Product not found')
    return product
  }

  create(input: ProductInput): Promise<Product> {
    return this.repo.create(input)
  }

  async update(id: string, patch: Partial<ProductInput>): Promise<Product> {
    const product = await this.repo.update(id, patch)
    if (!product) throw notFound('Product not found')
    return product
  }

  async remove(id: string): Promise<void> {
    const product = await this.repo.delete(id)
    if (!product) throw notFound('Product not found')
  }
}
