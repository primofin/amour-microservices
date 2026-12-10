import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { mergeGuestCart } from '../src/lib/mergeGuestCart'
import { useCartStore } from '../src/state/cartStore'
import { json, mockFetch, product } from './utils'

afterEach(() => vi.unstubAllGlobals())
beforeEach(() => useCartStore.setState({ items: [] }))

const serverCart = {
  items: [{ product: product(1), quantity: 3 }],
  totalQuantity: 3,
  subtotal: 30,
}

describe('mergeGuestCart', () => {
  it('posts the guest items, stores the server cart in the cache and clears the local cart', async () => {
    const { calls } = mockFetch({ 'POST /api/v1/cart/merge': () => json(serverCart) })
    useCartStore.getState().add(product(1)._id, 2)
    useCartStore.getState().add(product(2)._id)
    const qc = new QueryClient()
    expect(await mergeGuestCart(qc)).toBe(true)
    expect(calls[0]?.body).toEqual({
      items: [
        { productId: product(1)._id, quantity: 2 },
        { productId: product(2)._id, quantity: 1 },
      ],
    })
    expect(qc.getQueryData(['cart'])).toEqual(serverCart)
    expect(useCartStore.getState().items).toEqual([])
  })

  it('does nothing (no request) for an empty guest cart', async () => {
    const { fn } = mockFetch({})
    expect(await mergeGuestCart(new QueryClient())).toBe(false)
    expect(fn).not.toHaveBeenCalled()
  })

  it('keeps the local cart when the merge fails, so nothing is lost', async () => {
    mockFetch({
      'POST /api/v1/cart/merge': () =>
        json({ error: { code: 'upstream_error', message: 'down' } }, 502),
    })
    useCartStore.getState().add(product(1)._id, 2)
    await expect(mergeGuestCart(new QueryClient())).rejects.toMatchObject({ status: 502 })
    expect(useCartStore.getState().items).toEqual([
      { productId: product(1)._id, quantity: 2 },
    ])
  })
})

describe('mergeGuestCart with variants', () => {
  it('sends colour and size with every guest line', async () => {
    const { calls } = mockFetch({ 'POST /api/v1/cart/merge': () => json(serverCart) })
    useCartStore
      .getState()
      .add({ productId: product(1)._id, color: 'Black', size: 'M' }, 2)
    await mergeGuestCart(new QueryClient())
    expect(calls[0]?.body).toEqual({
      items: [{ productId: product(1)._id, color: 'Black', size: 'M', quantity: 2 }],
    })
  })
})
