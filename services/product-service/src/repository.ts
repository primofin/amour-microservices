import type {
  Product,
  StockLine,
  ProductFilter,
  ProductInput,
  ProductPatch,
} from './types.js'

/** Storage boundary: the service never touches Mongo directly, so it can be tested in memory. */
export interface ProductRepository {
  list(filter: ProductFilter): Promise<{ items: Product[]; total: number }>
  findById(id: string): Promise<Product | null>
  create(input: ProductInput): Promise<Product>
  update(id: string, patch: ProductPatch): Promise<Product | null>
  delete(id: string): Promise<Product | null>
  /**
   * Atomically changes the stock of one colour/size by `delta`. A decrease only succeeds when enough is
   * left. Lines for products without a stock table always succeed (nothing to track). false = refused.
   */
  adjustStock(line: StockLine, delta: number): Promise<boolean>
  /** Adds to the "units sold" counter. */
  addSold(productId: string, quantity: number): Promise<void>
}
