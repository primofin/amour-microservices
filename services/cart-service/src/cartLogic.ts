import type { CartItem, LineRef } from './types.js'

export const MAX_QUANTITY = 99

const clamp = (n: number) => Math.min(Math.max(n, 0), MAX_QUANTITY)

/** A bare product id means "the line without colour or size". */
const ref = (r: string | LineRef): LineRef =>
  typeof r === 'string' ? { productId: r } : r

/** Lines are identified by product, colour and size, compared as plain strings. */
export const sameLine = (a: LineRef, b: LineRef): boolean =>
  a.productId === b.productId && a.color === b.color && a.size === b.size

const lineOf = (r: LineRef, quantity: number): CartItem => ({
  productId: r.productId,
  ...(r.color !== undefined && { color: r.color }),
  ...(r.size !== undefined && { size: r.size }),
  quantity,
})

/** Pure functions: nothing mutates its input, quantities are capped. */

export function addItem(
  items: CartItem[],
  to: string | LineRef,
  quantity = 1,
): CartItem[] {
  const r = ref(to)
  return setQuantity(
    items,
    r,
    (items.find((i) => sameLine(i, r))?.quantity ?? 0) + quantity,
  )
}

/** quantity <= 0 removes the line. */
export function setQuantity(
  items: CartItem[],
  to: string | LineRef,
  quantity: number,
): CartItem[] {
  const r = ref(to)
  const q = clamp(quantity)
  const rest = items.filter((i) => !sameLine(i, r))
  if (q === 0) return rest
  if (!items.some((i) => sameLine(i, r))) return [...rest, lineOf(r, q)]
  return items.map((i) => (sameLine(i, r) ? lineOf(r, q) : i))
}

export function removeItem(items: CartItem[], from: string | LineRef): CartItem[] {
  const r = ref(from)
  return items.filter((i) => !sameLine(i, r))
}

/** Guest items are added on top of the server cart: quantities for the same line are summed (capped). */
export function mergeCarts(server: CartItem[], guest: CartItem[]): CartItem[] {
  return guest.reduce((acc, g) => addItem(acc, g, g.quantity), server)
}

/** Drops every line of the given products. */
export const dropProducts = (items: CartItem[], missing: Set<string>): CartItem[] =>
  items.filter((i) => !missing.has(i.productId))
