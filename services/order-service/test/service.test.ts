import { beforeEach, describe, expect, it } from 'vitest'
import { InMemoryOrderRepository } from '../src/repository.js'
import { OrderService, orderNumber } from '../src/service.js'
import {
  FakeCarts,
  FakePayments,
  FakeStock,
  cartLine,
  id,
  logger,
  shipping,
} from './helpers.js'

const alice = { userId: 'alice', isAdmin: false }
const bob = { userId: 'bob', isAdmin: false }
const admin = { userId: 'root', isAdmin: true }

describe('OrderService', () => {
  let repo: InMemoryOrderRepository
  let carts: FakeCarts
  let stock: FakeStock
  let payments: FakePayments
  let service: OrderService
  beforeEach(() => {
    repo = new InMemoryOrderRepository()
    carts = new FakeCarts()
    stock = new FakeStock()
    payments = new FakePayments()
    service = new OrderService(repo, carts, stock, payments, logger, {
      vatRate: 0.01,
      publicUrl: 'https://shop.test/',
    })
    // alice has 3 x 19.99 (size M, 5 left) and 1 x 5.00 (no stock table)
    carts.carts.set('alice', {
      items: [
        cartLine(1, 19.99, 3, { color: 'Black', size: 'M', stock: 5 }),
        cartLine(2, 5, 1, { stock: null }),
      ],
    })
    stock.set({ productId: id(1), color: 'Black', size: 'M', quantity: 0 }, 5)
  })

  const checkout = (user = alice) => service.checkout(user, shipping)
  const paid = (order: { stripeSessionId?: string | undefined }) =>
    payments.sessions.set(order.stripeSessionId!, 'paid')
  const available = () => stock.available.get(`${id(1)}|Black|M`)

  describe('checkout', () => {
    it('creates a pending order with prices in cents from the bag, VAT included in the total', async () => {
      const { order, checkoutUrl } = await checkout()
      expect(order).toMatchObject({
        status: 'pending',
        userId: 'alice',
        currency: 'eur',
        subtotalCents: 6497, // 3 * 1999 + 500
        vatCents: 65, // 1% rounded
        totalCents: 6562,
        shipping,
      })
      expect(order.lines).toEqual([
        {
          productId: id(1),
          name: 'Product 1',
          image: 'https://img.test/1.jpg',
          color: 'Black',
          size: 'M',
          unitCents: 1999,
          quantity: 3,
        },
        {
          productId: id(2),
          name: 'Product 2',
          image: 'https://img.test/2.jpg',
          color: undefined,
          size: undefined,
          unitCents: 500,
          quantity: 1,
        },
      ])
      expect(order.number).toMatch(/^AM-[A-Z2-9]{8}$/)
      expect(order.stripeSessionId).toBe('cs_test_1')
      expect(checkoutUrl).toBe('https://checkout.test/cs_test_1')
    })

    it('takes the stock and sends Stripe back to the shop (success and cancel pages)', async () => {
      const { order } = await checkout()
      expect(available()).toBe(2)
      expect(stock.reserved[0]).toEqual([
        { productId: id(1), color: 'Black', size: 'M', quantity: 3 },
        { productId: id(2), color: undefined, size: undefined, quantity: 1 },
      ])
      expect(payments.urls[0]).toEqual({
        success: `https://shop.test/checkout/success?order=${order._id}`,
        cancel: `https://shop.test/checkout/cancel?order=${order._id}`,
      })
    })

    it('does not empty the bag until the payment is confirmed', async () => {
      await checkout()
      expect(carts.cleared).toEqual([])
    })

    it('answers 503 before touching any stock when payments are not configured', async () => {
      payments.enabled = false
      await expect(checkout()).rejects.toMatchObject({
        status: 503,
        code: 'payments_not_configured',
      })
      expect(stock.reserved).toEqual([])
      expect(repo.orders.size).toBe(0)
    })

    it('refuses an empty bag', async () => {
      await expect(checkout(bob)).rejects.toMatchObject({ status: 400 })
    })

    it('refuses a line above the stock shown in the bag, before reserving anything', async () => {
      carts.carts.set('bob', {
        items: [cartLine(1, 10, 6, { color: 'Black', size: 'M', stock: 5 })],
      })
      await expect(checkout(bob)).rejects.toMatchObject({
        status: 409,
        code: 'out_of_stock',
      })
      expect(stock.reserved).toEqual([])
    })

    it('answers 409 and creates no order when the last unit went to someone else meanwhile', async () => {
      stock.set({ productId: id(1), color: 'Black', size: 'M', quantity: 0 }, 1) // bag says 5, reality is 1
      await expect(checkout()).rejects.toMatchObject({
        status: 409,
        code: 'out_of_stock',
      })
      expect(repo.orders.size).toBe(0)
      expect(available()).toBe(1)
    })

    it('cancels the order and gives the stock back when Stripe cannot start the payment', async () => {
      payments.failCreate = true
      await expect(checkout()).rejects.toMatchObject({
        status: 502,
        code: 'payment_error',
      })
      const [order] = [...repo.orders.values()]
      expect(order?.status).toBe('cancelled')
      expect(available()).toBe(5)
    })

    it('answers 502 when the cart service is down', async () => {
      carts.down = true
      await expect(checkout()).rejects.toMatchObject({ status: 502 })
    })
  })

  describe('confirm (the shopper is back from Stripe)', () => {
    it('marks a paid session as paid, counts the units as sold and empties the bag', async () => {
      const { order } = await checkout()
      paid(order)
      const done = await service.confirm(alice, order._id)
      expect(done.status).toBe('paid')
      expect(done.paidAt).toBeDefined()
      expect(stock.soldCalls).toHaveLength(1)
      expect(carts.cleared).toEqual(['alice'])
      expect(available()).toBe(2) // stays taken: it was sold
    })

    it('is idempotent, also when two requests arrive at once', async () => {
      const { order } = await checkout()
      paid(order)
      await Promise.all([
        service.confirm(alice, order._id),
        service.confirm(alice, order._id),
      ])
      await service.confirm(alice, order._id)
      expect(stock.soldCalls).toHaveLength(1)
      expect(carts.cleared).toHaveLength(1)
    })

    it('leaves an unpaid order pending, with its stock still reserved', async () => {
      const { order } = await checkout()
      const same = await service.confirm(alice, order._id)
      expect(same.status).toBe('pending')
      expect(available()).toBe(2)
    })

    it('cancels an order whose session expired and releases the stock', async () => {
      const { order } = await checkout()
      payments.sessions.set(order.stripeSessionId!, 'expired')
      expect((await service.confirm(alice, order._id)).status).toBe('cancelled')
      expect(available()).toBe(5)
    })

    it('still marks the order paid when counting sold units fails (the money is taken)', async () => {
      const { order } = await checkout()
      paid(order)
      stock.failSold = true
      expect((await service.confirm(alice, order._id)).status).toBe('paid')
    })

    it('answers 502 when Stripe cannot be reached, leaving the order pending', async () => {
      const { order } = await checkout()
      payments.failRetrieve = true
      await expect(service.confirm(alice, order._id)).rejects.toMatchObject({
        status: 502,
      })
      expect((await service.get(alice, order._id)).status).toBe('pending')
    })
  })

  describe('cancel (the shopper left the payment page)', () => {
    it('cancels a pending order, releases the stock once and closes the Stripe session', async () => {
      const { order } = await checkout()
      expect((await service.cancel(alice, order._id)).status).toBe('cancelled')
      expect(available()).toBe(5)
      expect(payments.expired).toEqual([order.stripeSessionId])
      await service.cancel(alice, order._id) // again: nothing more is released
      expect(available()).toBe(5)
      expect(stock.released).toHaveLength(1)
    })

    it('keeps the bag so the shopper can try again', async () => {
      const { order } = await checkout()
      await service.cancel(alice, order._id)
      expect(carts.carts.get('alice')?.items).toHaveLength(2)
    })

    it('cannot cancel a paid order', async () => {
      const { order } = await checkout()
      paid(order)
      await service.confirm(alice, order._id)
      await expect(service.cancel(alice, order._id)).rejects.toMatchObject({
        status: 409,
      })
    })

    it('does not cancel an order that was actually paid in another tab: Stripe decides', async () => {
      const { order } = await checkout()
      paid(order)
      expect((await service.cancel(alice, order._id)).status).toBe('paid')
      expect(stock.released).toEqual([])
    })
  })

  describe('who can see what', () => {
    it("hides other people's orders behind a 404, but admins can read them", async () => {
      const { order } = await checkout()
      await expect(service.get(bob, order._id)).rejects.toMatchObject({ status: 404 })
      await expect(service.confirm(bob, order._id)).rejects.toMatchObject({ status: 404 })
      await expect(service.cancel(bob, order._id)).rejects.toMatchObject({ status: 404 })
      expect((await service.get(admin, order._id))._id).toBe(order._id)
    })

    it("lists only your own orders; only admins may list everyone's", async () => {
      await checkout()
      carts.carts.set('bob', { items: [cartLine(2, 5, 1, { stock: null })] })
      await checkout(bob)
      const mine = await service.list(alice, { page: 1, limit: 20 })
      expect(mine.items.map((o) => o.userId)).toEqual(['alice'])
      await expect(
        service.list(alice, { all: true, page: 1, limit: 20 }),
      ).rejects.toMatchObject({ status: 403 })
      expect((await service.list(admin, { all: true, page: 1, limit: 20 })).total).toBe(2)
    })

    it('an unknown order is a 404', async () => {
      await expect(service.get(alice, id(99))).rejects.toMatchObject({ status: 404 })
    })
  })

  describe('abandoned checkouts', () => {
    const age = (orderId: string, minutes: number) => {
      repo.orders.get(orderId)!.createdAt = new Date(
        Date.now() - minutes * 60_000,
      ).toISOString()
    }

    it('frees the stock of an old unpaid order the next time orders are listed', async () => {
      const { order } = await checkout()
      age(order._id, 60)
      await service.list(alice, { page: 1, limit: 20 })
      expect(repo.orders.get(order._id)?.status).toBe('cancelled')
      expect(available()).toBe(5)
    })

    it('settles an old order that was paid but never confirmed as paid, not cancelled', async () => {
      const { order } = await checkout()
      paid(order)
      age(order._id, 60)
      await service.list(alice, { page: 1, limit: 20 })
      expect(repo.orders.get(order._id)?.status).toBe('paid')
      expect(stock.soldCalls).toHaveLength(1)
    })

    it('leaves a recent pending order alone', async () => {
      const { order } = await checkout()
      age(order._id, 5)
      await service.list(alice, { page: 1, limit: 20 })
      expect(repo.orders.get(order._id)?.status).toBe('pending')
    })

    it("a new checkout first frees the shopper's own old reservation", async () => {
      const { order } = await checkout()
      age(order._id, 60)
      await checkout() // would fail on stock (3 + 3 > 5) if the old reservation were still held
      expect(repo.orders.get(order._id)?.status).toBe('cancelled')
    })
  })
})

describe('orderNumber', () => {
  it('is AM- plus 8 unambiguous characters and does not repeat', () => {
    const numbers = new Set(Array.from({ length: 500 }, orderNumber))
    expect(numbers.size).toBe(500)
    for (const n of numbers)
      expect(n).toMatch(/^AM-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/)
  })
})
