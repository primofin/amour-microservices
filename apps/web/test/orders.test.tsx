import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Order } from '../src/api/types'
import Checkout from '../src/pages/Checkout'
import CheckoutResult from '../src/pages/CheckoutResult'
import Orders from '../src/pages/Orders'
import { json, mockFetch, product, renderApp } from './utils'

const me = { _id: 'u1', email: 'a@b.co', username: 'ada', isAdmin: false }
const authed = () => json({ user: me })

const order = (extra: Partial<Order> = {}): Order => ({
  _id: 'a'.repeat(24),
  number: 'AM-ABCD2345',
  userId: 'u1',
  status: 'paid',
  lines: [
    {
      productId: '1',
      name: 'Denim jacket',
      color: 'Blue',
      size: 'M',
      unitCents: 8900,
      quantity: 2,
    },
  ],
  subtotalCents: 17800,
  vatCents: 178,
  totalCents: 17978,
  currency: 'eur',
  shipping: {
    fullName: 'Ada Lovelace',
    line1: '1 Way',
    city: 'Helsinki',
    postalCode: '00100',
    country: 'FI',
  },
  createdAt: '2026-01-02T10:00:00.000Z',
  ...extra,
})

const serverCart = () => {
  const p = product(1, { price: 20 })
  return json({
    items: [{ product: p, quantity: 2, stock: null }],
    totalQuantity: 2,
    subtotal: 40,
  })
}

const assign = vi.fn()
beforeEach(() => {
  assign.mockClear()
  vi.stubGlobal('location', { ...window.location, assign })
})
afterEach(() => vi.unstubAllGlobals())

const fill = async (overrides: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    'Full name': 'Ada Lovelace',
    Address: '1 Analytical Way',
    'Postal code': '00100',
    City: 'Helsinki',
    ...overrides,
  }
  for (const [label, value] of Object.entries(values)) {
    await userEvent.type(screen.getByLabelText(label), value)
  }
}

describe('Checkout page', () => {
  it('validates the address before calling the server', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': authed,
      'GET /api/v1/cart': serverCart,
    })
    renderApp(<Checkout />, { route: '/checkout' })
    await userEvent.click(await screen.findByRole('button', { name: /^pay/i }))
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows the total with VAT on the pay button', async () => {
    mockFetch({ 'GET /api/v1/auth/me': authed, 'GET /api/v1/cart': serverCart })
    renderApp(<Checkout />, { route: '/checkout' })
    // 2 x 20.00 = 40.00, +1% VAT
    expect(await screen.findByRole('button', { name: 'Pay €40.40' })).toBeInTheDocument()
  })

  it('sends only the address (never prices) and goes to the Stripe page', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': authed,
      'GET /api/v1/cart': serverCart,
      'POST /api/v1/orders': () =>
        json(
          {
            order: order({ status: 'pending' }),
            checkoutUrl: 'https://checkout.stripe.test/s1',
          },
          201,
        ),
    })
    renderApp(<Checkout />, { route: '/checkout' })
    await screen.findByRole('button', { name: /^pay/i })
    await fill()
    await userEvent.click(screen.getByRole('button', { name: /^pay/i }))
    await vi.waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://checkout.stripe.test/s1'),
    )
    const post = calls.find((c) => c.method === 'POST')!
    expect(post.body).toEqual({
      shipping: {
        fullName: 'Ada Lovelace',
        line1: '1 Analytical Way',
        postalCode: '00100',
        city: 'Helsinki',
        country: 'FI',
      },
    })
  })

  it('explains that payments are not set up (503)', async () => {
    mockFetch({
      'GET /api/v1/auth/me': authed,
      'GET /api/v1/cart': serverCart,
      'POST /api/v1/orders': () =>
        json({ error: { code: 'payments_not_configured', message: 'x' } }, 503),
    })
    renderApp(<Checkout />, { route: '/checkout' })
    await screen.findByRole('button', { name: /^pay/i })
    await fill()
    await userEvent.click(screen.getByRole('button', { name: /^pay/i }))
    expect(await screen.findByText(/payments are not set up/i)).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })

  it('tells the shopper when something sold out (409)', async () => {
    mockFetch({
      'GET /api/v1/auth/me': authed,
      'GET /api/v1/cart': serverCart,
      'POST /api/v1/orders': () =>
        json({ error: { code: 'out_of_stock', message: 'x' } }, 409),
    })
    renderApp(<Checkout />, { route: '/checkout' })
    await screen.findByRole('button', { name: /^pay/i })
    await fill()
    await userEvent.click(screen.getByRole('button', { name: /^pay/i }))
    expect(await screen.findByText(/just sold out/i)).toBeInTheDocument()
  })

  it('has nothing to pay with an empty bag', async () => {
    mockFetch({
      'GET /api/v1/auth/me': authed,
      'GET /api/v1/cart': () => json({ items: [], totalQuantity: 0, subtotal: 0 }),
    })
    renderApp(<Checkout />, { route: '/checkout' })
    expect(await screen.findByText(/your bag is empty/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^pay/i })).not.toBeInTheDocument()
  })
})

describe('Checkout result page', () => {
  const id = 'a'.repeat(24)

  it('success: confirms with the server and shows the order number', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': authed,
      [`POST /api/v1/orders/${id}/confirm`]: () => json(order()),
      'GET /api/v1/cart': () => json({ items: [], totalQuantity: 0, subtotal: 0 }),
    })
    renderApp(<CheckoutResult outcome="success" />, {
      route: `/checkout/success?order=${id}`,
    })
    expect(await screen.findByText('Thank you!')).toBeInTheDocument()
    expect(screen.getByText('AM-ABCD2345')).toBeInTheDocument()
    expect(screen.getByText('€179.78')).toBeInTheDocument()
    // strict-mode/double renders must not confirm twice
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })

  it('success but the order is not paid: says so instead of thanking', async () => {
    mockFetch({
      'GET /api/v1/auth/me': authed,
      [`POST /api/v1/orders/${id}/confirm`]: () => json(order({ status: 'cancelled' })),
    })
    renderApp(<CheckoutResult outcome="success" />, {
      route: `/checkout/success?order=${id}`,
    })
    expect(await screen.findByText('Payment not completed')).toBeInTheDocument()
    expect(screen.queryByText('Thank you!')).not.toBeInTheDocument()
  })

  it('success: keeps asking while the payment is still pending, then confirms', async () => {
    let n = 0
    mockFetch({
      'GET /api/v1/auth/me': authed,
      [`POST /api/v1/orders/${id}/confirm`]: () =>
        json(order({ status: ++n < 2 ? 'pending' : 'paid' })),
      'GET /api/v1/cart': () => json({ items: [], totalQuantity: 0, subtotal: 0 }),
    })
    renderApp(<CheckoutResult outcome="success" />, {
      route: `/checkout/success?order=${id}`,
    })
    expect(
      await screen.findByText('Thank you!', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(n).toBe(2)
  })

  it('cancel: releases the order and keeps the bag', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': authed,
      [`POST /api/v1/orders/${id}/cancel`]: () => json(order({ status: 'cancelled' })),
    })
    renderApp(<CheckoutResult outcome="cancel" />, {
      route: `/checkout/cancel?order=${id}`,
    })
    expect(await screen.findByText('Payment cancelled')).toBeInTheDocument()
    expect(await screen.findByText(/your bag is kept/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to my bag/i })).toHaveAttribute(
      'href',
      '/checkout/cart',
    )
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })

  it('without an order id it asks for one', async () => {
    mockFetch({ 'GET /api/v1/auth/me': authed })
    renderApp(<CheckoutResult outcome="success" />, { route: '/checkout/success' })
    expect(await screen.findByRole('alert')).toHaveTextContent(/needs an order/i)
  })
})

describe('Orders page', () => {
  const page = (items: Order[]) =>
    json({ items, total: items.length, page: 1, limit: 20 })

  it('lists my orders with status, total and lines', async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': authed,
      'GET /api/v1/orders': () =>
        page([
          order(),
          order({ _id: 'b'.repeat(24), number: 'AM-ZZZZ9999', status: 'cancelled' }),
        ]),
    })
    renderApp(<Orders />, { route: '/orders' })
    expect(await screen.findByText('AM-ABCD2345')).toBeInTheDocument()
    expect(screen.getByText('AM-ZZZZ9999')).toBeInTheDocument()
    expect(screen.getByText('paid')).toBeInTheDocument()
    expect(screen.getByText('cancelled')).toBeInTheDocument()
    expect(screen.getAllByText('€179.78')).toHaveLength(2)
    expect(screen.getAllByText(/2 × Denim jacket/)).toHaveLength(2)
    expect(calls.find((c) => c.url.pathname === '/api/v1/orders')!.url.search).toBe('')
  })

  it("admins view everyone's orders with ?all=true", async () => {
    const { calls } = mockFetch({
      'GET /api/v1/auth/me': () => json({ user: { ...me, isAdmin: true } }),
      'GET /api/v1/orders': () => page([order()]),
    })
    renderApp(<Orders all />, { route: '/admin/orders' })
    expect(await screen.findByText('AM-ABCD2345')).toBeInTheDocument()
    expect(calls.find((c) => c.url.pathname === '/api/v1/orders')!.url.search).toBe(
      '?all=true',
    )
    expect(screen.getByRole('heading', { name: 'ALL ORDERS' })).toBeInTheDocument()
  })

  it('says when there are no orders', async () => {
    mockFetch({ 'GET /api/v1/auth/me': authed, 'GET /api/v1/orders': () => page([]) })
    renderApp(<Orders />, { route: '/orders' })
    expect(await screen.findByText('No orders yet.')).toBeInTheDocument()
  })
})
