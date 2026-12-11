import type { WishlistRepository } from './wishlistRepository.js'

export class InMemoryWishlistRepository implements WishlistRepository {
  /** userId -> product ids, oldest first. */
  private readonly lists = new Map<string, string[]>()

  async listIds(userId: string) {
    return [...(this.lists.get(userId) ?? [])].reverse()
  }
  async add(userId: string, productId: string) {
    const list = this.lists.get(userId) ?? []
    if (!list.includes(productId)) list.push(productId)
    this.lists.set(userId, list)
  }
  async remove(userId: string, productId: string) {
    this.lists.set(
      userId,
      (this.lists.get(userId) ?? []).filter((id) => id !== productId),
    )
  }
  async deleteByProduct(productId: string) {
    for (const [user, list] of this.lists)
      this.lists.set(
        user,
        list.filter((id) => id !== productId),
      )
  }
}
