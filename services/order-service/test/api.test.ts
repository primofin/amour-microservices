import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { signAccessToken } from '@amour/common'
import { createApp } from '../src/app.js'
import { InMemoryOrderRepository } from '../src/repository.js'
import {
  FakeCarts,
  FakePayments,
  FakeStock,
  cartLine,
  id,
  logger,
  shipping,
} from './helpers.js'

const secret = 'o'.repeat(40)
const bearer = (userId: string, isAdmin = false) =>
  `Bearer ${signAccessToken({ userId, isAdmin }, secret, 300)}`
const alice = bearer('alice')
const bob = bearer('bob')
const admin = bearer('root', true)

let carts: FakeCarts
let stock: FakeStock
let payments: FakePayments
let app: ReturnType<typeof createApp>

beforeEach(() => {
  carts = new FakeCarts()
  stock = new FakeStock()
  payments = new FakePayments()
  carts.carts.set('alice', {
    items: [cartLine(1, 10, 2, { color: 'Black', size: 'M', stock: 9 })],
  })
  app = createApp({
    repo: new InMemoryOrderRepository(),
    carts,
    stock,
    payments,
    jwtSecret: secret,
    vatRate: 0.01,
    publicUrl: 'https://shop.test',
    logger,
  })
})

const place = (auth = alice, body: object = { shipping }) =>
  request(app).post('/api/v1/orders').set('Authorization', auth).send(body)

describe('orders API', () => {
  it('requires a signed-in user for every route', async () => {
    await request(app).post('/api/v1/orders').send({ shipping }).expect(401)
    await request(app).get('/api/v1/orders').expect(401)
    await request(app)
      .get(`/api/v1/orders/${id(1)}`)
      .expect(401)
    await request(app)
      .post(`/api/v1/orders/${id(1)}/confirm`)
      .expect(401)
    await request(app)
      .post(`/api/v1/orders/${id(1)}/cancel`)
      .expect(401)
  })

  it('checkout answers 201 with the order and the Stripe URL', async () => {
    const res = await place().expect(201)
    expect(res.body.checkoutUrl).toMatch(/^https:\/\/checkout\.test\//)
    expect(res.body.order).toMatchObject({
      status: 'pending',
      totalCents: 2020,
      subtotalCents: 2000,
      vatCents: 20,
    })
    // the session id is internal and never leaves the service
    expect(res.body.order).not.toHaveProperty('stripeSessionId')
  })

  it('does not trust prices, quantities or the user from the request body', async () => {
    const res = await place(alice, {
      shipping,
      userId: 'bob',
      lines: [{ productId: id(5), unitCents: 1, quantity: 1 }],
      totalCents: 1,
    }).expect(201)
    expect(res.body.order.userId).toBe('alice')
    expect(res.body.order.totalCents).toBe(2020)
  })

  it.each([
    ['no shipping', {}],
    ['a short name', { shipping: { ...shipping, fullName: 'A' } }],
    ['a missing city', { shipping: { ...shipping, city: undefined } }],
    ['a 3-letter country', { shipping: { ...shipping, country: 'FIN' } }],
  ])('rejects %s with 400', async (_n, body) => {
    await place(alice, body).expect(400)
    expect(stock.reserved).toEqual([])
  })

  it('normalises the country code to upper case', async () => {
    const res = await place(alice, { shipping: { ...shipping, country: 'fi' } }).expect(
      201,
    )
    expect(res.body.order.shipping.country).toBe('FI')
  })

  it('answers 503 payments_not_configured without a Stripe key', async () => {
    payments.enabled = false
    const res = await place().expect(503)
    expect(res.body.error.code).toBe('payments_not_configured')
  })

  it('answers 409 out_of_stock', async () => {
    stock.set({ productId: id(1), color: 'Black', size: 'M', quantity: 0 }, 1)
    const res = await place().expect(409)
    expect(res.body.error.code).toBe('out_of_stock')
  })

  it('walks the whole flow: pay, confirm, list and read', async () => {
    const { order } = (await place().expect(201)).body
    payments.sessions.set('cs_test_1', 'paid')
    const confirmed = await request(app)
      .post(`/api/v1/orders/${order._id}/confirm`)
      .set('Authorization', alice)
      .expect(200)
    expect(confirmed.body.status).toBe('paid')
    const list = await request(app)
      .get('/api/v1/orders')
      .set('Authorization', alice)
      .expect(200)
    expect(list.body).toMatchObject({ total: 1, page: 1, limit: 20 })
    expect(list.body.items[0].number).toBe(order.number)
    await request(app)
      .get(`/api/v1/orders/${order._id}`)
      .set('Authorization', alice)
      .expect(200)
  })

  it('cancel gives the stock back', async () => {
    const { order } = (await place().expect(201)).body
    const res = await request(app)
      .post(`/api/v1/orders/${order._id}/cancel`)
      .set('Authorization', alice)
      .expect(200)
    expect(res.body.status).toBe('cancelled')
    expect(stock.released).toHaveLength(1)
  })

  it('other users get 404, admins can read, and ?all=true is admin only', async () => {
    const { order } = (await place().expect(201)).body
    await request(app)
      .get(`/api/v1/orders/${order._id}`)
      .set('Authorization', bob)
      .expect(404)
    await request(app)
      .get(`/api/v1/orders/${order._id}`)
      .set('Authorization', admin)
      .expect(200)
    await request(app)
      .get('/api/v1/orders?all=true')
      .set('Authorization', bob)
      .expect(403)
    const all = await request(app)
      .get('/api/v1/orders?all=true')
      .set('Authorization', admin)
      .expect(200)
    expect(all.body.total).toBe(1)
    expect(
      (await request(app).get('/api/v1/orders').set('Authorization', bob)).body.total,
    ).toBe(0)
  })

  it('rejects malformed ids and query parameters with 400', async () => {
    await request(app).get('/api/v1/orders/nope').set('Authorization', alice).expect(400)
    await request(app)
      .get('/api/v1/orders?limit=0')
      .set('Authorization', alice)
      .expect(400)
  })
})
