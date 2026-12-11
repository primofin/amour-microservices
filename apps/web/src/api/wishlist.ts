import { http } from './http'
import type { Product } from './types'

export const wishlistApi = {
  list: () => http<{ items: Product[]; total: number }>('/wishlist'),
  add: (productId: string) => http<void>(`/wishlist/${productId}`, { method: 'PUT' }),
  remove: (productId: string) =>
    http<void>(`/wishlist/${productId}`, { method: 'DELETE' }),
}
