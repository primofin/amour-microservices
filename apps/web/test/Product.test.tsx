import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import Product from '../src/pages/Product'
import { useCartStore } from '../src/state/cartStore'
import { json, mockFetch, product, renderApp, unauthenticated } from './utils'

afterEach(() => vi.unstubAllGlobals())
beforeEach(() => useCartStore.setState({ items: [] }))

const tee = product(1, {
  name: 'Tee',
  size: undefined,
  colors: [
    { name: 'Black', hex: '#111111' },
    { name: 'Sand', hex: '#d8c3a5', images: ['https://img.test/sand-1.jpg'] },
  ],
  skus: [
    { color: 'Black', size: 'S', stock: 3 },
    { color: 'Black', size: 'M', stock: 0 },
    { color: 'Black', size: 'L', stock: 12 },
    { color: 'Sand', size: 'S', stock: 0 },
    { color: 'Sand', size: 'M', stock: 6 },
    { color: 'Sand', size: 'L', stock: 0 },
  ],
})

const noReviews = {
  items: [],
  total: 0,
  page: 1,
  limit: 5,
  count: 0,
  average: null,
  distribution: [0, 0, 0, 0, 0],
}

const open = (p = tee, extra: Record<string, () => Response> = {}) => {
  const mocks = mockFetch({
    'GET /api/v1/auth/me': unauthenticated,
    [`GET /api/v1/products/${p._id}`]: () => json(p),
    [`GET /api/v1/products/${p._id}/reviews`]: () => json(noReviews),
    // hydrates the guest bag
    'GET /api/v1/products': () => json({ items: [p], total: 1, page: 1, limit: 100 }),
    ...extra,
  })
  renderApp(
    <Routes>
      <Route path="/products/:productId" element={<Product />} />
    </Routes>,
    { route: `/products/${p._id}` },
  )
  return mocks
}

describe('Product page with colours and sizes', () => {
  it('selects the first colour in stock and disables sold-out sizes', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Tee' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Black' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'S' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: /^M, sold out/ })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'L' })).toBeEnabled()
  })

  it('asks for a size instead of adding when none is chosen', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Add to bag' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Select a size')
    expect(useCartStore.getState().items).toEqual([])
  })

  it('adds the chosen colour and size to the guest bag', async () => {
    open()
    await userEvent.click(await screen.findByRole('radio', { name: 'L' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add to bag' }))
    expect(useCartStore.getState().items).toEqual([
      { productId: tee._id, color: 'Black', size: 'L', quantity: 1 },
    ])
  })

  it('changing colour swaps the sizes, drops a size that is sold out there, and swaps the photos', async () => {
    open()
    await userEvent.click(await screen.findByRole('radio', { name: 'S' }))
    expect(screen.getByRole('radio', { name: 'S' })).toBeChecked()
    expect(screen.getByRole('status')).toHaveTextContent('Only 3 left')
    await userEvent.click(screen.getByRole('radio', { name: 'Sand' }))
    // S is sold out in Sand, so the choice is cleared; M is available now
    expect(screen.getByRole('radio', { name: /^S, sold out/ })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'M' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: /^S, sold out/ })).not.toBeChecked()
    expect(screen.getByAltText('Tee')).toHaveAttribute(
      'src',
      'https://img.test/sand-1.jpg',
    )
  })

  it('stops offering the product once the whole stock is in the bag', async () => {
    open()
    await userEvent.click(await screen.findByRole('radio', { name: 'S' }))
    const add = screen.getByRole('button', { name: 'Add to bag' })
    await userEvent.click(add) // 1 of 3 (guest bag, no server limit)
    expect(useCartStore.getState().items[0]?.quantity).toBe(1)
    useCartStore
      .getState()
      .setQuantity({ productId: tee._id, color: 'Black', size: 'S' }, 3)
    expect(
      await screen.findByRole('button', { name: /all available units/i }),
    ).toBeDisabled()
  })

  it('shows "Sold out" and no add button when everything is sold out', async () => {
    const gone = { ...tee, skus: tee.skus!.map((s) => ({ ...s, stock: 0 })) }
    open(gone)
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled()
  })

  it('products without a stock table keep the old behaviour: one size, add straight away', async () => {
    open(product(2, { name: 'Scarf', size: 'One size' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add to bag' }))
    expect(useCartStore.getState().items).toEqual([
      { productId: product(2)._id, quantity: 1 },
    ])
    expect(screen.getByText('One size')).toBeInTheDocument()
  })

  it('a signed-in user adds with colour and size, and sees the server answer when stock ran out', async () => {
    const user = {
      _id: 'u1',
      username: 'someone',
      email: 's@e.com',
      isAdmin: false,
      isBan: false,
      date: '',
    }
    const { calls } = open(tee, {
      'GET /api/v1/auth/me': () => json({ user }),
      'GET /api/v1/cart': () => json({ items: [], totalQuantity: 0, subtotal: 0 }),
      'POST /api/v1/cart/items': () =>
        json(
          {
            error: {
              code: 'out_of_stock',
              message: 'Only 3 in stock',
              details: { available: 3 },
            },
          },
          409,
        ),
    })
    await userEvent.click(await screen.findByRole('radio', { name: 'S' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add to bag' }))
    expect(await screen.findByText('Only 3 in stock')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      productId: tee._id,
      color: 'Black',
      size: 'S',
      quantity: 1,
    })
  })
})
