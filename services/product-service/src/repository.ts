import type { Product, ProductFilter, ProductInput, ProductPatch } from './types.js'

/** Storage boundary: the service never touches Mongo directly, so it can be tested in memory. */
export interface ProductRepository {
  list(filter: ProductFilter): Promise<{ items: Product[]; total: number }>
  findById(id: string): Promise<Product | null>
  create(input: ProductInput): Promise<Product>
  update(id: string, patch: ProductPatch): Promise<Product | null>
  delete(id: string): Promise<Product | null>
}
