import type { GuestItem, LineRef } from '../api/types'

export const MAX_QUANTITY = 99

type Ref = string | LineRef
/** A bare product id means "the line without colour or size". */
const toRef = (r: Ref): LineRef => (typeof r === 'string' ? { productId: r } : r)

/** Lines are identified by product, colour and size. */
export const sameLine = (a: LineRef, b: LineRef): boolean =>
  a.productId === b.productId && a.color === b.color && a.size === b.size

const lineOf = (r: LineRef, quantity: number): GuestItem => ({
  productId: r.productId,
  ...(r.color !== undefined && { color: r.color }),
  ...(r.size !== undefined && { size: r.size }),
  quantity,
})

/** Pure helpers for the guest cart. Same rules as cart-service: string ids, capped quantities, 0 removes. */
export function setQuantity(items: GuestItem[], to: Ref, quantity: number): GuestItem[] {
  const r = toRef(to)
  const q = Math.min(Math.max(Math.trunc(quantity), 0), MAX_QUANTITY)
  if (q === 0) return items.filter((i) => !sameLine(i, r))
  if (!items.some((i) => sameLine(i, r))) return [...items, lineOf(r, q)]
  return items.map((i) => (sameLine(i, r) ? lineOf(r, q) : i))
}

export const addItem = (items: GuestItem[], to: Ref, quantity = 1): GuestItem[] => {
  const r = toRef(to)
  return setQuantity(
    items,
    r,
    (items.find((i) => sameLine(i, r))?.quantity ?? 0) + quantity,
  )
}

export const removeItem = (items: GuestItem[], from: Ref): GuestItem[] => {
  const r = toRef(from)
  return items.filter((i) => !sameLine(i, r))
}

export const countItems = (items: GuestItem[]): number =>
  items.reduce((n, i) => n + i.quantity, 0)
