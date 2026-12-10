import type { CartLine, LineRef, Product, Sku } from '../api/types'

/** At or below this many units the product page says "Only N left". */
export const LOW_STOCK = 5

const same = (a: string | undefined, b: string | undefined) =>
  a !== undefined && b !== undefined && a.toLowerCase() === b.toLowerCase()

export const hasStockTable = (p: Product): boolean => (p.skus?.length ?? 0) > 0

export const hasColors = (p: Product): boolean => (p.colors?.length ?? 0) > 0

/** Distinct sizes in the order the admin entered them. */
export const sizesOf = (p: Product): string[] => [
  ...new Set((p.skus ?? []).map((s) => s.size)),
]

export function skuFor(
  p: Product,
  color: string | undefined,
  size: string | undefined,
): Sku | undefined {
  return p.skus?.find(
    (s) => same(s.size, size) && (hasColors(p) ? same(s.color, color) : true),
  )
}

/** Units in stock for a colour and size, 0 when the combination does not exist. */
export const stockFor = (p: Product, color?: string, size?: string): number =>
  skuFor(p, color, size)?.stock ?? 0

/** Every combination is sold out. Products without a stock table are never "sold out". */
export const isSoldOut = (p: Product): boolean =>
  hasStockTable(p) && p.skus!.every((s) => s.stock === 0)

/** Colours that still have at least one size in stock. */
export const colorInStock = (p: Product, color: string): boolean =>
  p.skus?.some((s) => same(s.color, color) && s.stock > 0) ?? false

/** The line a cart entry refers to. */
export const lineRef = (line: CartLine): LineRef => ({
  productId: line.product._id,
  ...(line.color !== undefined && { color: line.color }),
  ...(line.size !== undefined && { size: line.size }),
})

/** "Black · M" for the bag. */
export const variantLabel = (v: { color?: string; size?: string }): string =>
  [v.color, v.size].filter(Boolean).join(' · ')

/** Warning under a bag line: stock fell below what is in the bag, or is running low. '' when fine. */
export function lineStockWarning(quantity: number, stock: number | null): string {
  if (stock === null) return ''
  if (stock <= 0) return 'Out of stock'
  if (quantity > stock) return `Only ${stock} left, reduce the quantity`
  return stock <= LOW_STOCK ? `Only ${stock} left` : ''
}

export const stockMessage = (stock: number): string =>
  stock <= 0 ? 'Out of stock' : stock <= LOW_STOCK ? `Only ${stock} left` : ''
