import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createLogger, signAccessToken, signToken } from '@amour/common'
import { createApp } from '../src/app.js'
import { CartModel, ensureIndexes } from '../src/model.js'
import { MongoCartRepository } from '../src/mongoRepository.js'
import { FakeProducts, id, product } from './helpers.js'

const secret = 'c'.repeat(40)
const tokenFor = (userId: string) =>
  `Bearer ${signAccessToken({ userId, isAdmin: false }, secret, 300)}`
const u1 = tokenFor('user-1')
const u2 = tokenFor('user-2')

let mongod: MongoMemoryServer
let app: ReturnType<typeof createApp>
const products = new FakeProducts([product(1, 10), product(2, 5)])

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('cart_test'))
  await ensureIndexes(90)
  app = createApp({
    repo: new MongoCartRepository(),
    products,
    jwtSecret: secret,
    logger: createLogger({ service: 'test', level: 'silent' }),
  })
})
afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})
beforeEach(async () => {
  await CartModel.deleteMany({})
  products.down = false
})

describe('auth: the user comes from the JWT only', () => {
  it('requires a valid access token on every route', async () => {
    await request(app).get('/api/v1/cart').expect(401)
    await request(app)
      .post('/api/v1/cart/items')
      .send({ productId: id(1) })
      .expect(401)
    await request(app).post('/api/v1/cart/merge').send({ items: [] }).expect(401)
    await request(app).delete('/api/v1/cart').expect(401)
    const reset = signToken({ sub: 'user-1' }, 'reset', secret, 60)
    await request(app)
      .get('/api/v1/cart')
      .set('Authorization', `Bearer ${reset}`)
      .expect(401)
  })

  it('isolates carts between users and ignores any userId smuggled in the body or query', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1), quantity: 2, userId: 'user-2' })
      .expect(201)
    expect(
      (await request(app).get('/api/v1/cart').set('Authorization', u2)).body.items,
    ).toEqual([])
    expect(
      (await request(app).get('/api/v1/cart?userId=user-1').set('Authorization', u2)).body
        .items,
    ).toEqual([])
    expect(
      (await request(app).get('/api/v1/cart').set('Authorization', u1)).body
        .totalQuantity,
    ).toBe(2)
  })
})

describe('cart operations', () => {
  it('adds, increments, sets, removes and clears', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1) })
      .expect(201)
    const inc = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1), quantity: 2 })
    expect(inc.body).toMatchObject({ totalQuantity: 3, subtotal: 30 })
    const set = await request(app)
      .patch(`/api/v1/cart/items/${id(1)}`)
      .set('Authorization', u1)
      .send({ quantity: 1 })
      .expect(200)
    expect(set.body.totalQuantity).toBe(1)
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(2) })
    const rm = await request(app)
      .delete(`/api/v1/cart/items/${id(1)}`)
      .set('Authorization', u1)
      .expect(200)
    expect(rm.body.items.map((l: { product: { _id: string } }) => l.product._id)).toEqual(
      [id(2)],
    )
    const zero = await request(app)
      .patch(`/api/v1/cart/items/${id(2)}`)
      .set('Authorization', u1)
      .send({ quantity: 0 })
    expect(zero.body.items).toEqual([])
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1) })
    await request(app).delete('/api/v1/cart').set('Authorization', u1).expect(204)
    expect(
      (await request(app).get('/api/v1/cart').set('Authorization', u1)).body.items,
    ).toEqual([])
  })

  it('validates ids and quantities and 404s unknown products', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: 'nope' })
      .expect(400)
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1), quantity: 0 })
      .expect(400)
    await request(app)
      .patch(`/api/v1/cart/items/${id(1)}`)
      .set('Authorization', u1)
      .send({ quantity: 100 })
      .expect(400)
    await request(app)
      .patch(`/api/v1/cart/items/${id(1)}`)
      .set('Authorization', u1)
      .send({ quantity: -1 })
      .expect(400)
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(99) })
      .expect(404)
  })

  it('merges a guest cart into the server cart, drops unknown products, and is persisted', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1), quantity: 2 })
    const merged = await request(app)
      .post('/api/v1/cart/merge')
      .set('Authorization', u1)
      .send({
        items: [
          { productId: id(1), quantity: 1 },
          { productId: id(2), quantity: 3 },
          { productId: id(99), quantity: 1 },
        ],
      })
      .expect(200)
    expect(merged.body.totalQuantity).toBe(6)
    const stored = await CartModel.findOne({ userId: 'user-1' }).lean()
    expect(stored?.items.map((i) => [i.productId, i.quantity])).toEqual([
      [id(1), 3],
      [id(2), 3],
    ])
  })

  it('returns 502 when product-service is down', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', u1)
      .send({ productId: id(1) })
    products.down = true
    await request(app).get('/api/v1/cart').set('Authorization', u1).expect(502)
  })

  it('creates a TTL index on updatedAt', async () => {
    const idx = await CartModel.collection.indexes()
    expect(idx.find((i) => i.name === 'cart_ttl')?.expireAfterSeconds).toBe(90 * 86400)
  })
})
