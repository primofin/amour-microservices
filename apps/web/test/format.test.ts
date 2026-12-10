import { describe, expect, it } from 'vitest'
import { discountPercent, formatPrice, formatSold } from '../src/lib/format'

describe('format helpers', () => {
  it('formats prices in euro with two decimals', () => {
    expect(formatPrice(59.9)).toMatch(/59\.90/)
    expect(formatPrice(59.9)).toContain('€')
    expect(formatPrice(0)).toMatch(/0\.00/)
  })

  it('derives the discount percent only for real discounts', () => {
    expect(discountPercent(8, 10)).toBe(20)
    expect(discountPercent(79.9, 100)).toBe(20)
    expect(discountPercent(10, 10)).toBeNull()
    expect(discountPercent(12, 10)).toBeNull()
    expect(discountPercent(10)).toBeNull()
    expect(discountPercent(0, 10)).toBe(100)
    expect(discountPercent(9.99, 10)).toBeNull() // rounds to 0%
  })

  it('shortens sold counts the way marketplaces do', () => {
    expect(formatSold(0)).toBe('0')
    expect(formatSold(950)).toBe('950')
    expect(formatSold(1240)).toBe('1.2k')
    expect(formatSold(12000)).toBe('12k')
    expect(formatSold(2_500_000)).toBe('2.5M')
  })
})
