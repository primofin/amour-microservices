import { describe, expect, it } from 'vitest'
import { addItem, mergeCarts, removeItem, setQuantity } from '../src/cartLogic.js'
import { id } from './helpers.js'

const A = id(1)
const B = id(2)
const C = id(3)

describe('cart logic', () => {
  it('adds new lines and increments existing ones', () => {
    expect(addItem([], A)).toEqual([{ productId: A, quantity: 1 }])
    expect(addItem([{ productId: A, quantity: 1 }], A, 2)).toEqual([
      { productId: A, quantity: 3 },
    ])
  })

  it('compares ids as strings only, never by reference (legacy defect D6)', () => {
    const lookalike = String(A) // different string instance, same value
    expect(addItem([{ productId: A, quantity: 1 }], lookalike)).toHaveLength(1)
  })

  it('setQuantity to 0 removes exactly that line, not the last one (legacy defect D6)', () => {
    const items = [
      { productId: A, quantity: 2 },
      { productId: B, quantity: 1 },
      { productId: C, quantity: 5 },
    ]
    expect(setQuantity(items, A, 0).map((i) => i.productId)).toEqual([B, C])
    expect(removeItem(items, B).map((i) => i.productId)).toEqual([A, C])
  })

  it('decreasing from 1 to 0 removes the line; from 3 to 2 keeps it (legacy `quantity = 1` bug)', () => {
    expect(setQuantity([{ productId: A, quantity: 1 }], A, 0)).toEqual([])
    expect(setQuantity([{ productId: A, quantity: 3 }], A, 2)).toEqual([
      { productId: A, quantity: 2 },
    ])
  })

  it('removing a product not in the cart changes nothing', () => {
    const items = [{ productId: A, quantity: 1 }]
    expect(removeItem(items, B)).toEqual(items)
  })

  it('caps quantities at 99 and does not mutate input', () => {
    const items = [{ productId: A, quantity: 98 }]
    expect(addItem(items, A, 50)[0]?.quantity).toBe(99)
    expect(items[0]?.quantity).toBe(98)
  })

  describe('mergeCarts', () => {
    it('sums quantities of shared products and keeps the rest', () => {
      const merged = mergeCarts(
        [
          { productId: A, quantity: 2 },
          { productId: B, quantity: 1 },
        ],
        [
          { productId: A, quantity: 3 },
          { productId: C, quantity: 4 },
        ],
      )
      expect(merged).toEqual([
        { productId: A, quantity: 5 },
        { productId: B, quantity: 1 },
        { productId: C, quantity: 4 },
      ])
    })
    it('merging an empty guest cart or into an empty server cart is a no-op / copy', () => {
      const server = [{ productId: A, quantity: 1 }]
      expect(mergeCarts(server, [])).toEqual(server)
      expect(mergeCarts([], server)).toEqual(server)
    })
    it('is capped at 99 per line', () => {
      expect(
        mergeCarts([{ productId: A, quantity: 90 }], [{ productId: A, quantity: 90 }]),
      ).toEqual([{ productId: A, quantity: 99 }])
    })
  })
})

describe('lines with colour and size', () => {
  const black = (size: string) => ({ productId: A, color: 'Black', size })

  it('keeps different colours and sizes of one product as separate lines', () => {
    let items = addItem([], black('S'), 1)
    items = addItem(items, black('M'), 2)
    items = addItem(items, { productId: A, color: 'Sand', size: 'S' }, 1)
    expect(items).toHaveLength(3)
    expect(
      addItem(items, black('S'), 2).find((i) => i.size === 'S' && i.color === 'Black'),
    ).toMatchObject({ quantity: 3 })
  })

  it('removes only the matching variant line', () => {
    const items = [
      { ...black('S'), quantity: 1 },
      { ...black('M'), quantity: 1 },
    ]
    expect(removeItem(items, black('S'))).toEqual([{ ...black('M'), quantity: 1 }])
    expect(setQuantity(items, black('M'), 0)).toEqual([{ ...black('S'), quantity: 1 }])
  })

  it('a plain product id never matches a variant line', () => {
    const items = [{ ...black('S'), quantity: 1 }]
    expect(removeItem(items, A)).toEqual(items)
    expect(addItem(items, A)).toHaveLength(2)
  })

  it('mergeCarts sums matching variant lines', () => {
    const merged = mergeCarts(
      [{ ...black('S'), quantity: 1 }],
      [
        { ...black('S'), quantity: 2 },
        { ...black('M'), quantity: 1 },
      ],
    )
    expect(merged.map((i) => [i.size, i.quantity])).toEqual([
      ['S', 3],
      ['M', 1],
    ])
  })
})
