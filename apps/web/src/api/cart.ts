import { http } from './http'
import type { GuestItem, ServerCart } from './types'

export const cartApi = {
  get: () => http<ServerCart>('/cart'),
  add: (productId: string, quantity = 1) =>
    http<ServerCart>('/cart/items', { method: 'POST', body: { productId, quantity } }),
  setQuantity: (productId: string, quantity: number) =>
    http<ServerCart>(`/cart/items/${productId}`, { method: 'PATCH', body: { quantity } }),
  remove: (productId: string) =>
    http<ServerCart>(`/cart/items/${productId}`, { method: 'DELETE' }),
  merge: (items: GuestItem[]) =>
    http<ServerCart>('/cart/merge', { method: 'POST', body: { items } }),
  clear: () => http<void>('/cart', { method: 'DELETE' }),
}
