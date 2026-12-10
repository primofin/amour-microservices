const money = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
})

/** "€59.90". One place so cards, product page, cart and checkout always agree. */
export const formatPrice = (n: number): string => money.format(n)

/** Order amounts are stored as integer euro cents. */
export const formatCents = (cents: number): string => formatPrice(cents / 100)

/** Whole-number percent off, or null when there is no real discount. */
export function discountPercent(price: number, originalPrice?: number): number | null {
  if (originalPrice === undefined || !(originalPrice > price) || originalPrice <= 0)
    return null
  const pct = Math.round((1 - price / originalPrice) * 100)
  return pct >= 1 ? pct : null
}

/** 950 -> "950", 1240 -> "1.2k", 12000 -> "12k", 2_500_000 -> "2.5M" (Shopee style). */
export function formatSold(n: number): string {
  const trim = (x: number) => String(Math.round(x * 10) / 10)
  if (n >= 1_000_000) return `${trim(n / 1_000_000)}M`
  if (n >= 1000) return `${trim(n / 1000)}k`
  return String(n)
}

/** Products at or above this many units sold earn the "Best seller" tag. */
export const BEST_SELLER_MIN_SOLD = 2000

/** The single tag shown on a product photo: a discount beats "Best seller". */
export function productTag(p: {
  price: number
  originalPrice?: number
  sold?: number
}): { label: string; dark: boolean } | null {
  const off = discountPercent(p.price, p.originalPrice)
  if (off !== null) return { label: `-${off}%`, dark: true }
  if ((p.sold ?? 0) >= BEST_SELLER_MIN_SOLD) return { label: 'Best seller', dark: false }
  return null
}

const capitalise = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s)

/** Grey line under a product name: "Women · Summer". */
export function productSubtitle(p: { category: string; variants?: string[] }): string {
  return [p.category, ...(p.variants ?? []).slice(0, 1)].map(capitalise).join(' · ')
}
