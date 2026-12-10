import { AppError, badRequest } from '@amour/common'
import type { LineRef, ProductSummary, SkuSummary } from './types.js'

export const hasStockTable = (p: ProductSummary): boolean => (p.skus?.length ?? 0) > 0

const same = (a: string | undefined, b: string | undefined) =>
  a !== undefined && b !== undefined && a.toLowerCase() === b.toLowerCase()

/** The stock entry for a line, or undefined when the product has none for that colour and size. */
export function findSku(
  p: ProductSummary,
  color: string | undefined,
  size: string | undefined,
): SkuSummary | undefined {
  return p.skus?.find(
    (s) => same(s.size, size) && (p.colors?.length ? same(s.color, color) : true),
  )
}

/**
 * Checks that a requested line is valid for the product and returns it with the stored spelling of the
 * colour and size. Products without a stock table accept only the plain line.
 */
export function resolveLine(
  p: ProductSummary,
  req: { color?: string | undefined; size?: string | undefined },
): { ref: LineRef; stock: number | null } {
  if (!hasStockTable(p)) {
    if (req.color !== undefined || req.size !== undefined)
      throw badRequest('This product has no colour or size options')
    return { ref: { productId: p._id }, stock: null }
  }
  if (!p.colors?.length && req.color !== undefined)
    throw badRequest('This product has no colours')
  if (p.colors?.length && req.color === undefined) throw badRequest('Choose a colour')
  if (req.size === undefined) throw badRequest('Choose a size')
  const sku = findSku(p, req.color, req.size)
  if (!sku) throw badRequest('That colour and size is not available')
  return {
    ref: {
      productId: p._id,
      ...(p.colors?.length && sku.color !== undefined && { color: sku.color }),
      size: sku.size,
    },
    stock: sku.stock,
  }
}

export const outOfStock = (stock: number) =>
  new AppError(
    409,
    'out_of_stock',
    stock === 0 ? 'Out of stock' : `Only ${stock} in stock`,
    { available: stock },
  )
