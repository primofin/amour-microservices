import { describe, expect, it } from 'vitest'
import {
  colorInStock,
  isSoldOut,
  lineStockWarning,
  sizesOf,
  skuFor,
  stockFor,
  variantLabel,
} from '../src/lib/variants'
import {
  parseSizes,
  productFormSchema,
  toProductInput,
  toProductPatch,
  fromProduct,
  emptyProductForm,
} from '../src/lib/schemas'
import { product } from './utils'

const shirt = product(1, {
  size: undefined,
  colors: [
    { name: 'Black', hex: '#111111' },
    { name: 'Sand', hex: '#d8c3a5' },
  ],
  skus: [
    { color: 'Black', size: 'S', stock: 3 },
    { color: 'Black', size: 'M', stock: 0 },
    { color: 'Sand', size: 'S', stock: 0 },
    { color: 'Sand', size: 'M', stock: 0 },
  ],
})

describe('variant helpers', () => {
  it('lists sizes once, in entry order, and finds stock per colour and size case-insensitively', () => {
    expect(sizesOf(shirt)).toEqual(['S', 'M'])
    expect(stockFor(shirt, 'black', 's')).toBe(3)
    expect(stockFor(shirt, 'Black', 'XL')).toBe(0)
    expect(skuFor(shirt, 'Sand', 'M')).toMatchObject({ stock: 0 })
  })

  it('knows which colours and products are sold out', () => {
    expect(colorInStock(shirt, 'Black')).toBe(true)
    expect(colorInStock(shirt, 'Sand')).toBe(false)
    expect(isSoldOut(shirt)).toBe(false)
    expect(
      isSoldOut({ ...shirt, skus: shirt.skus!.map((s) => ({ ...s, stock: 0 })) }),
    ).toBe(true)
    expect(isSoldOut(product(2))).toBe(false) // untracked products are never sold out
  })

  it('formats the variant label and the bag warning', () => {
    expect(variantLabel({ color: 'Black', size: 'M' })).toBe('Black · M')
    expect(variantLabel({ size: '41' })).toBe('41')
    expect(lineStockWarning(1, null)).toBe('')
    expect(lineStockWarning(1, 20)).toBe('')
    expect(lineStockWarning(1, 3)).toBe('Only 3 left')
    expect(lineStockWarning(5, 3)).toMatch(/only 3 left/i)
    expect(lineStockWarning(1, 0)).toBe('Out of stock')
    expect(lineStockWarning(10, 8)).toMatch(/only 8 left/i) // stock fell below the quantity
  })
})

describe('admin form mapping', () => {
  const base = {
    ...emptyProductForm,
    name: 'Tee',
    price: '10',
    images: [{ url: 'https://img/1.jpg' }],
    category: 'men',
  }

  it('parses sizes: trimmed, no blanks, no duplicates in any case', () => {
    expect(parseSizes(' XS, S ,, s, M ')).toEqual(['XS', 'S', 'M'])
    expect(parseSizes('')).toEqual([])
  })

  it('without sizes it needs the single size, as before', () => {
    expect(productFormSchema.safeParse(base).success).toBe(false)
    expect(productFormSchema.safeParse({ ...base, size: 'M' }).success).toBe(true)
    expect(toProductInput({ ...base, size: 'M' })).toMatchObject({ size: 'M' })
    expect(toProductInput({ ...base, size: 'M' }).skus).toBeUndefined()
  })

  it('builds colours and a stock table; empty cells count as 0', () => {
    const form = {
      ...base,
      colors: [
        { key: 'c0', name: 'Black', hex: '#111111' },
        { key: 'c1', name: 'Sand', hex: '#d8c3a5' },
      ],
      sizes: 'S, M',
      stock: { 'c0|S': '4', 'c0|M': '', 'c1|S': '7' },
    }
    expect(productFormSchema.safeParse(form).success).toBe(true)
    const input = toProductInput(form)
    expect(input.size).toBeUndefined()
    expect(input.colors).toEqual([
      { name: 'Black', hex: '#111111' },
      { name: 'Sand', hex: '#d8c3a5' },
    ])
    expect(input.skus).toEqual([
      { color: 'Black', size: 'S', stock: 4 },
      { color: 'Black', size: 'M', stock: 0 },
      { color: 'Sand', size: 'S', stock: 7 },
      { color: 'Sand', size: 'M', stock: 0 },
    ])
  })

  it('supports sizes without colours', () => {
    const form = { ...base, sizes: '40, 41', stock: { '_|40': '2', '_|41': '3' } }
    expect(productFormSchema.safeParse(form).success).toBe(true)
    const input = toProductInput(form)
    expect(input.colors).toBeUndefined()
    expect(input.skus).toEqual([
      { size: '40', stock: 2 },
      { size: '41', stock: 3 },
    ])
  })

  it('rejects colours without sizes, unnamed or duplicate colours and bad stock numbers', () => {
    const colour = { key: 'c0', name: 'Black', hex: '#111111' }
    const rejected = (patch: object) =>
      productFormSchema.safeParse({ ...base, size: 'M', ...patch }).success
    expect(rejected({ colors: [colour] })).toBe(false) // no sizes
    expect(rejected({ sizes: 'S', colors: [{ ...colour, name: '' }] })).toBe(false)
    expect(
      rejected({ sizes: 'S', colors: [colour, { ...colour, key: 'c1', name: 'black' }] }),
    ).toBe(false)
    expect(rejected({ sizes: 'S', stock: { '_|S': '-1' } })).toBe(false)
    expect(rejected({ sizes: 'S', stock: { '_|S': '1.5' } })).toBe(false)
    expect(rejected({ sizes: 'S', stock: { '_|S': '5' } })).toBe(true)
  })

  it('round-trips a product through the form', () => {
    const input = toProductInput({
      ...base,
      colors: [{ key: 'c0', name: 'Black', hex: '#111111' }],
      sizes: 'S, M',
      stock: { 'c0|S': '4', 'c0|M': '9' },
    })
    const form = fromProduct(input)
    expect(form.sizes).toBe('S, M')
    expect(form.colors).toMatchObject([{ name: 'Black', hex: '#111111' }])
    expect(toProductInput(form).skus).toEqual(input.skus)
  })

  it('an update that drops the stock table clears colours and skus on the server', () => {
    const patch = toProductPatch({ ...base, size: 'M' })
    expect(patch.skus).toEqual([])
    expect(patch.colors).toEqual([])
    expect(patch.size).toBe('M')
  })
})
