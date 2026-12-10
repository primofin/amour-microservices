import { variantIssue } from '@amour/common'
import { variantsFor } from '../src/seedVariants.js'
import { PHOTO_CREDITS } from '@amour/common/credits'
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
    expect(catalog.every((p) => p.images.length >= 1)).toBe(true)
  })

  it('interleaves categories so the first screen is not a single category', () => {
    expect(catalog.slice(0, 3).map((p) => p.category)).toEqual(['women', 'men', 'kids'])
  })

  it('every credited product exists and uses exactly its credited photo URLs', () => {
    for (const entry of Object.values(PHOTO_CREDITS)) {
      const product = catalog.find((p) => p.name === entry.product)
      expect(product, entry.product).toBeDefined()
      expect(product!.images).toEqual(entry.photos.map((p) => p.url))
      expect(entry.photos.every((p) => p.author && p.license && p.source)).toBe(true)
    }
  })
})

describe('demo catalogue colours, sizes and stock', () => {
  it('every product has a valid stock table and no single size', () => {
    for (const p of catalog) {
      expect(p.skus?.length, p.name).toBeGreaterThan(0)
      expect(p.size, p.name).toBeUndefined()
      expect(variantIssue(p), p.name).toBeNull()
    }
  })

  it('every colour has a size in stock, and some sizes are sold out for realism', () => {
    for (const p of catalog)
      for (const c of p.colors ?? [])
        expect(
          p.skus!.some((s) => s.color === c.name && s.stock > 0),
          `${p.name} / ${c.name}`,
        ).toBe(true)
    const all = catalog.flatMap((p) => p.skus ?? [])
    expect(all.some((s) => s.stock === 0)).toBe(true)
    expect(all.some((s) => s.stock > 0 && s.stock <= 3)).toBe(true)
  })

  it('is deterministic', () => {
    expect(variantsFor('linen-dress')).toEqual(variantsFor('linen-dress'))
  })
})
