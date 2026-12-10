import { describe, expect, it } from 'vitest'
import { productInputSchema } from '@amour/common'
import { catalog, kids, men, women } from '../src/seedData.js'

describe('demo catalogue', () => {
  it('is valid input for the real create schema (incl. the discount rule)', () => {
    for (const p of catalog) {
      const parsed = productInputSchema.safeParse(p)
      expect(parsed.success, `${p.name}: ${parsed.error?.message}`).toBe(true)
    }
  })

  it('has unique names (the seed uses the name as its idempotency key)', () => {
    const names = catalog.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('covers every category with a realistic mix of data', () => {
    expect([women.length, men.length, kids.length]).toEqual([12, 12, 12])
    expect(catalog.map((p) => p.category)).toEqual(
      expect.arrayContaining(['women', 'men', 'kids']),
    )
    const discounted = catalog.filter((p) => p.originalPrice !== undefined)
    expect(discounted.length).toBeGreaterThanOrEqual(10)
    expect(discounted.length).toBeLessThan(catalog.length) // not everything is on sale
    expect(catalog.every((p) => p.rating !== undefined && p.rating <= 5)).toBe(true)
    expect(catalog.every((p) => (p.sold ?? 0) > 0)).toBe(true)
    expect(catalog.every((p) => p.images.length >= 2)).toBe(true)
  })

  it('interleaves categories so the first screen is not a single category', () => {
    expect(catalog.slice(0, 3).map((p) => p.category)).toEqual(['women', 'men', 'kids'])
  })
})
