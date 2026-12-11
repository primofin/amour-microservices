export interface WishlistRepository {
  /** Product ids, most recently saved first. */
  listIds(userId: string): Promise<string[]>
  /** Saving twice is fine (idempotent). */
  add(userId: string, productId: string): Promise<void>
  remove(userId: string, productId: string): Promise<void>
  deleteByProduct(productId: string): Promise<void>
}
