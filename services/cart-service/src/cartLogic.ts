import type { CartItem } from './types.js'

export const MAX_QUANTITY = 99

const clamp = (n: number) => Math.min(Math.max(n, 0), MAX_QUANTITY)

/** Pure functions: ids are compared as strings only, quantities are capped, nothing mutates its input. */

export function addItem(items: CartItem[], productId: string, quantity = 1): CartItem[] {
  return setQuantity(
    items,
    productId,
    (items.find((i) => i.productId === productId)?.quantity ?? 0) + quantity,
  )
}

/** quantity <= 0 removes the line. */
export function setQuantity(
  items: CartItem[],
  productId: string,
  quantity: number,
): CartItem[] {
  const q = clamp(quantity)
  const rest = items.filter((i) => i.productId !== productId)
  if (q === 0) return rest
  const existing = items.findIndex((i) => i.productId === productId)
  if (existing === -1) return [...rest, { productId, quantity: q }]
  return items.map((i) => (i.productId === productId ? { productId, quantity: q } : i))
}

export function removeItem(items: CartItem[], productId: string): CartItem[] {
  return items.filter((i) => i.productId !== productId)
}

/** Guest items are added on top of the server cart: quantities for the same product are summed (capped). */
export function mergeCarts(server: CartItem[], guest: CartItem[]): CartItem[] {
  return guest.reduce((acc, g) => addItem(acc, g.productId, g.quantity), server)
}

export const dropProducts = (items: CartItem[], missing: Set<string>): CartItem[] =>
  items.filter((i) => !missing.has(i.productId))
