import type { GuestItem } from '../api/types'

export const MAX_QUANTITY = 99

/** Pure helpers for the guest cart. Same rules as cart-service: string ids, capped quantities, 0 removes. */
export function setQuantity(
  items: GuestItem[],
  productId: string,
  quantity: number,
): GuestItem[] {
  const q = Math.min(Math.max(Math.trunc(quantity), 0), MAX_QUANTITY)
  if (q === 0) return items.filter((i) => i.productId !== productId)
  if (!items.some((i) => i.productId === productId))
    return [...items, { productId, quantity: q }]
  return items.map((i) => (i.productId === productId ? { productId, quantity: q } : i))
}

export const addItem = (
  items: GuestItem[],
  productId: string,
  quantity = 1,
): GuestItem[] =>
  setQuantity(
    items,
    productId,
    (items.find((i) => i.productId === productId)?.quantity ?? 0) + quantity,
  )

export const removeItem = (items: GuestItem[], productId: string): GuestItem[] =>
  items.filter((i) => i.productId !== productId)

export const countItems = (items: GuestItem[]): number =>
  items.reduce((n, i) => n + i.quantity, 0)
