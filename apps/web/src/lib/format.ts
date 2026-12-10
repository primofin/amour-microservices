const money = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
})

/** "€59.90". One place so cards, product page, cart and checkout always agree. */
export const formatPrice = (n: number): string => money.format(n)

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
