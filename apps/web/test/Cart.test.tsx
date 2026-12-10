import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Cart from '../src/pages/Cart'
import { useCartStore } from '../src/state/cartStore'
import { json, mockFetch, product, renderApp, unauthenticated } from './utils'

afterEach(() => vi.unstubAllGlobals())
beforeEach(() => useCartStore.setState({ items: [] }))

describe('Cart page as a guest', () => {
  it('hydrates {productId, quantity} from GET /products?ids= and shows totals', async () => {
    useCartStore.getState().add(product(1)._id, 2)
    useCartStore.getState().add(product(2)._id, 1)
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': unauthenticated,
      'GET /api/v1/products': () =>
        json({ items: [product(1), product(2)], total: 2, page: 1, limit: 100 }),
    })
    renderApp(<Cart />, { route: '/checkout/cart' })
    expect(await screen.findByText('Product 1')).toBeInTheDocument()
    const hydrate = calls.find((c) => c.url.pathname === '/api/v1/products')!
    expect(hydrate.url.searchParams.get('ids')).toBe(
      `${product(1)._id},${product(2)._id}`,
    )
    expect(screen.getByText(/3 QTY/)).toBeInTheDocument()
    expect(screen.getByText('€40.00')).toBeInTheDocument() // 2*10 + 1*20
  })

  it('changes quantities locally; decreasing the last unit removes the line', async () => {
    useCartStore.getState().add(product(1)._id, 1)
    mockFetch({
      'GET /api/v1/auth/me': unauthenticated,
      'GET /api/v1/products': () =>
        json({ items: [product(1)], total: 1, page: 1, limit: 100 }),
    })
    renderApp(<Cart />, { route: '/checkout/cart' })
    await screen.findByText('Product 1')
    await userEvent.click(
      screen.getByRole('button', { name: /increase quantity of product 1/i }),
    )
    expect(screen.getByLabelText('Quantity of Product 1')).toHaveTextContent('2')
    await userEvent.click(
      screen.getByRole('button', { name: /decrease quantity of product 1/i }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: /decrease quantity of product 1/i }),
    )
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument()
    expect(useCartStore.getState().items).toEqual([])
  })

  it('drops products that no longer exist instead of crashing (legacy defect D18)', async () => {
    useCartStore.getState().add(product(1)._id, 1)
    useCartStore.getState().add(product(9)._id, 4)
    mockFetch({
      'GET /api/v1/auth/me': unauthenticated,
      'GET /api/v1/products': () =>
        json({ items: [product(1)], total: 1, page: 1, limit: 100 }),
    })
    renderApp(<Cart />, { route: '/checkout/cart' })
    expect(await screen.findByText('Product 1')).toBeInTheDocument()
    await vi.waitFor(() =>
      expect(useCartStore.getState().items).toEqual([
        { productId: product(1)._id, quantity: 1 },
      ]),
    )
  })

  it('shows the empty cart state', async () => {
    mockFetch({ 'GET /api/v1/auth/me': unauthenticated })
    renderApp(<Cart />, { route: '/checkout/cart' })
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument()
    expect(
      within(screen.getByTestId('cart-count').parentElement!).getByTestId('cart-count'),
    ).toHaveTextContent('0')
  })
})

describe('Cart page as a signed-in user', () => {
  const user = {
    _id: 'u1',
    username: 'someone',
    email: 's@e.com',
    isAdmin: false,
    isBan: false,
    date: '',
  }
  it('uses the server cart and sends mutations to cart-service', async () => {
    const cart = (q: number) =>
      json({
        items: [{ product: product(1), quantity: q }],
        totalQuantity: q,
        subtotal: 10 * q,
      })
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': () => json({ user }),
      'GET /api/v1/cart': () => cart(1),
      'POST /api/v1/cart/items': () => cart(2),
    })
    renderApp(<Cart />, { route: '/checkout/cart' })
    await screen.findByText('Product 1')
    await userEvent.click(
      screen.getByRole('button', { name: /increase quantity of product 1/i }),
    )
    expect(await screen.findByLabelText('Quantity of Product 1')).toHaveTextContent('2')
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      productId: product(1)._id,
      quantity: 1,
    })
  })
})
