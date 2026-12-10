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
    expect(await screen.findByText('Your bag is empty')).toBeInTheDocument()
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
    expect(await screen.findByText('Your bag is empty')).toBeInTheDocument()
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

describe('Cart page with colours, sizes and stock', () => {
  const tee = product(1, {
    name: 'Tee',
    size: undefined,
    colors: [{ name: 'Black', hex: '#111111' }],
    skus: [
      { color: 'Black', size: 'S', stock: 2 },
      { color: 'Black', size: 'M', stock: 9 },
    ],
  })
  const guestMocks = (items = [tee]) =>
    mockFetch({
      'GET /api/v1/auth/me': unauthenticated,
      'GET /api/v1/products': () =>
        json({ items, total: items.length, page: 1, limit: 100 }),
    })

  it('shows colour and size per line, with separate lines per variant', async () => {
    const s = useCartStore.getState()
    s.add({ productId: tee._id, color: 'Black', size: 'S' }, 1)
    s.add({ productId: tee._id, color: 'Black', size: 'M' }, 1)
    guestMocks()
    renderApp(<Cart />, { route: '/checkout/cart' })
    expect(await screen.findByText('Black · S')).toBeInTheDocument()
    expect(screen.getByText('Black · M')).toBeInTheDocument()
    expect(screen.getAllByText('Tee')).toHaveLength(2)
  })

  it('warns when stock is low and stops the + button at the stock', async () => {
    useCartStore.getState().add({ productId: tee._id, color: 'Black', size: 'S' }, 2)
    guestMocks()
    renderApp(<Cart />, { route: '/checkout/cart' })
    expect(await screen.findByText('Only 2 left')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /increase quantity of tee/i }),
    ).toBeDisabled()
  })

  it('changes only the clicked variant line', async () => {
    const s = useCartStore.getState()
    s.add({ productId: tee._id, color: 'Black', size: 'S' }, 1)
    s.add({ productId: tee._id, color: 'Black', size: 'M' }, 1)
    guestMocks()
    renderApp(<Cart />, { route: '/checkout/cart' })
    await screen.findByText('Black · M')
    const buttons = screen.getAllByRole('button', { name: /increase quantity of tee/i })
    await userEvent.click(buttons[1]!) // the M line
    expect(useCartStore.getState().items).toEqual([
      { productId: tee._id, color: 'Black', size: 'S', quantity: 1 },
      { productId: tee._id, color: 'Black', size: 'M', quantity: 2 },
    ])
  })

  it('drops guest lines whose colour or size no longer exists', async () => {
    const s = useCartStore.getState()
    s.add({ productId: tee._id, color: 'Black', size: 'S' }, 1)
    s.add({ productId: tee._id, color: 'Black', size: 'XXL' }, 1) // not in the stock table
    s.add(tee._id, 1) // missing the options this product now needs
    guestMocks()
    renderApp(<Cart />, { route: '/checkout/cart' })
    await screen.findByText('Black · S')
    await vi.waitFor(() =>
      expect(useCartStore.getState().items).toEqual([
        { productId: tee._id, color: 'Black', size: 'S', quantity: 1 },
      ]),
    )
  })

  it('signed in: identifies the variant line when adding, changing and removing', async () => {
    const user = {
      _id: 'u1',
      username: 'someone',
      email: 's@e.com',
      isAdmin: false,
      isBan: false,
      date: '',
    }
    const cartOf = (q: number) =>
      json({
        items:
          q === 0
            ? []
            : [{ product: tee, quantity: q, color: 'Black', size: 'M', stock: 9 }],
        totalQuantity: q,
        subtotal: 10 * q,
      })
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': () => json({ user }),
      'GET /api/v1/cart': () => cartOf(2),
      'POST /api/v1/cart/items': () => cartOf(3),
      [`PATCH /api/v1/cart/items/${tee._id}`]: () => cartOf(2),
      [`DELETE /api/v1/cart/items/${tee._id}`]: () => cartOf(0),
    })
    renderApp(<Cart />, { route: '/checkout/cart' })
    await screen.findByText('Black · M')
    await userEvent.click(
      screen.getByRole('button', { name: /increase quantity of tee/i }),
    )
    await vi.waitFor(() =>
      expect(screen.getByLabelText('Quantity of Tee')).toHaveTextContent('3'),
    )
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      productId: tee._id,
      color: 'Black',
      size: 'M',
      quantity: 1,
    })
    await userEvent.click(
      screen.getByRole('button', { name: /decrease quantity of tee/i }),
    )
    await vi.waitFor(() =>
      expect(screen.getByLabelText('Quantity of Tee')).toHaveTextContent('2'),
    )
    const patch = calls.find((c) => c.method === 'PATCH')!
    expect(patch.url.searchParams.get('color')).toBe('Black')
    expect(patch.url.searchParams.get('size')).toBe('M')
    expect(patch.body).toEqual({ quantity: 2 })
    await userEvent.click(screen.getByRole('button', { name: /remove tee/i }))
    await screen.findByText('Your bag is empty')
    const del = calls.find((c) => c.method === 'DELETE')!
    expect(del.url.searchParams.get('color')).toBe('Black')
    expect(del.url.searchParams.get('size')).toBe('M')
  })
})
