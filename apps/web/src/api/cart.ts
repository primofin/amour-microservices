import { http } from './http'
import type { GuestItem, LineRef, ServerCart } from './types'

/** `?color=…&size=…` identifying a variant line (empty for products without options). */
const lineQuery = (r: LineRef): string => {
  const q = new URLSearchParams()
  if (r.color !== undefined) q.set('color', r.color)
  if (r.size !== undefined) q.set('size', r.size)
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const cartApi = {
  get: () => http<ServerCart>('/cart'),
  add: (line: LineRef, quantity = 1) =>
    http<ServerCart>('/cart/items', { method: 'POST', body: { ...line, quantity } }),
  setQuantity: (line: LineRef, quantity: number) =>
    http<ServerCart>(`/cart/items/${line.productId}${lineQuery(line)}`, {
      method: 'PATCH',
      body: { quantity },
    }),
  remove: (line: LineRef) =>
    http<ServerCart>(`/cart/items/${line.productId}${lineQuery(line)}`, {
      method: 'DELETE',
    }),
  merge: (items: GuestItem[]) =>
    http<ServerCart>('/cart/merge', { method: 'POST', body: { items } }),
  clear: () => http<void>('/cart', { method: 'DELETE' }),
}
