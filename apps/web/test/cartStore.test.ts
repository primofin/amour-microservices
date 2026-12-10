import { describe, expect, it } from 'vitest'
import { CART_STORAGE_KEY, migrateLegacyCart, useCartStore } from '../src/state/cartStore'

const id = (n: number) => n.toString(16).padStart(24, '0')
const reset = () => useCartStore.setState({ items: [] })

describe('guest cart store', () => {
  it('stores only ids and quantities and adds to existing lines', () => {
    reset()
    const s = useCartStore.getState()
    s.add(id(1))
    s.add(id(1))
    s.add(id(2), 3)
    expect(useCartStore.getState().items).toEqual([
      { productId: id(1), quantity: 2 },
      { productId: id(2), quantity: 3 },
    ])
  })

  it('setQuantity updates, 0 removes exactly that line, and quantities are capped at 99', () => {
    reset()
    const s = useCartStore.getState()
    s.add(id(1), 2)
    s.add(id(2), 1)
    s.add(id(3), 1)
    s.setQuantity(id(1), 0)
    expect(useCartStore.getState().items.map((i) => i.productId)).toEqual([id(2), id(3)])
    s.setQuantity(id(2), 500)
    expect(useCartStore.getState().items[0]?.quantity).toBe(99)
  })

  it('decrementing from 1 removes the line, from 3 keeps it', () => {
    reset()
    const s = useCartStore.getState()
    s.add(id(1), 3)
    s.setQuantity(id(1), 2)
    expect(useCartStore.getState().items[0]?.quantity).toBe(2)
    s.setQuantity(id(1), 0)
    expect(useCartStore.getState().items).toEqual([])
  })

  it('remove, removeMany and clear', () => {
    reset()
    const s = useCartStore.getState()
    s.add(id(1))
    s.add(id(2))
    s.add(id(3))
    s.remove(id(1))
    s.removeMany([id(2)])
    expect(useCartStore.getState().items).toEqual([{ productId: id(3), quantity: 1 }])
    s.clear()
    expect(useCartStore.getState().items).toEqual([])
  })

  it('persists to localStorage under amour-cart', () => {
    reset()
    useCartStore.getState().add(id(7), 2)
    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}')
    expect(saved.state.items).toEqual([{ productId: id(7), quantity: 2 }])
  })

  it('migrates the legacy `itemsInCartLocal` (full products) down to ids and quantities', () => {
    localStorage.setItem(
      'itemsInCartLocal',
      JSON.stringify([
        { product: { _id: id(1), name: 'x', price: 5 }, quantity: 2 },
        { product: { _id: id(2) }, quantity: 500 },
        { product: {}, quantity: 1 },
        { quantity: 1 },
      ]),
    )
    migrateLegacyCart()
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).state.items).toEqual([
      { productId: id(1), quantity: 2 },
      { productId: id(2), quantity: 99 },
    ])
    expect(localStorage.getItem('itemsInCartLocal')).toBeNull()
  })

  it('does not overwrite an existing new-format cart and ignores corrupt legacy data', () => {
    localStorage.setItem(CART_STORAGE_KEY, '{"state":{"items":[]},"version":0}')
    localStorage.setItem(
      'itemsInCartLocal',
      JSON.stringify([{ product: { _id: id(1) }, quantity: 1 }]),
    )
    migrateLegacyCart()
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).state.items).toEqual([])
    localStorage.clear()
    localStorage.setItem('itemsInCartLocal', '{not json')
    expect(() => migrateLegacyCart()).not.toThrow()
  })
})

describe('guest cart lines with colour and size', () => {
  const black = (size: string) => ({ productId: id(1), color: 'Black', size })

  it('keeps variants of one product as separate lines and stores colour and size', () => {
    reset()
    const s = useCartStore.getState()
    s.add(black('S'))
    s.add(black('S'))
    s.add(black('M'), 2)
    expect(useCartStore.getState().items).toEqual([
      { ...black('S'), quantity: 2 },
      { ...black('M'), quantity: 2 },
    ])
    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}')
    expect(saved.state.items[0]).toEqual({ ...black('S'), quantity: 2 })
  })

  it('changes and removes only the matching line', () => {
    reset()
    const s = useCartStore.getState()
    s.add(black('S'), 2)
    s.add(black('M'), 2)
    s.setQuantity(black('S'), 5)
    s.remove(black('M'))
    expect(useCartStore.getState().items).toEqual([{ ...black('S'), quantity: 5 }])
    s.remove(id(1)) // the plain line does not match a variant line
    expect(useCartStore.getState().items).toHaveLength(1)
  })

  it('removeMany drops every line of a deleted product', () => {
    reset()
    const s = useCartStore.getState()
    s.add(black('S'))
    s.add(black('M'))
    s.add(id(2))
    s.removeMany([id(1)])
    expect(useCartStore.getState().items).toEqual([{ productId: id(2), quantity: 1 }])
  })
})
