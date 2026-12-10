import { badRequest, notFound, variantIssue } from '@amour/common'
import type { ProductRepository } from './repository.js'
import type {
  Product,
  ProductFilter,
  ProductInput,
  ProductPage,
  ProductPatch,
} from './types.js'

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

  async update(id: string, patch: ProductPatch): Promise<Product> {
    // A discount must stay a discount: check the merged result when only one side changes.
    if (patch.price !== undefined || typeof patch.originalPrice === 'number') {
      const current = await this.repo.findById(id)
      if (!current) throw notFound('Product not found')
      const price = patch.price ?? current.price
      const original =
        patch.originalPrice === undefined ? current.originalPrice : patch.originalPrice
      if (original !== null && original !== undefined && original <= price) {
        throw badRequest('Original price must be higher than the price')
      }
    }
    // Colours, sizes and the single size must stay consistent: check the merged result.
    if ('colors' in patch || 'skus' in patch || 'size' in patch) {
      const current = await this.repo.findById(id)
      if (!current) throw notFound('Product not found')
      const issue = variantIssue({
        size: 'size' in patch ? patch.size : current.size,
        colors: 'colors' in patch ? patch.colors : current.colors,
        skus: 'skus' in patch ? patch.skus : current.skus,
      })
      if (issue) throw badRequest(issue)
    }
    const product = await this.repo.update(id, patch)
    if (!product) throw notFound('Product not found')
    return product
  }

  async remove(id: string): Promise<void> {
    const product = await this.repo.delete(id)
    if (!product) throw notFound('Product not found')
  }
}
