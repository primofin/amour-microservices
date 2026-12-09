import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createLogger, signAccessToken, signToken } from '@amour/common'
import { createApp } from '../src/app.js'
import { ProductModel } from '../src/model.js'
import { MongoProductRepository } from '../src/mongoRepository.js'

const secret = 's'.repeat(40)
const adminToken = signAccessToken({ userId: 'a1', isAdmin: true }, secret, 300)
const userToken = signAccessToken({ userId: 'u1', isAdmin: false }, secret, 300)
const resetToken = signToken({ sub: 'u1', isAdmin: true }, 'reset', secret, 300)

const valid = {
  name: 'Linen dress',
  price: 59.9,
  images: ['https://img/1.jpg'],
  category: 'Women',
  variants: ['summer'],
  size: 'M',
  description: 'Light and airy',
}

let mongod: MongoMemoryServer
let app: ReturnType<typeof createApp>

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('product_test'))
  await ProductModel.createIndexes()
  app = createApp({
    repo: new MongoProductRepository(),
    jwtSecret: secret,
    logger: createLogger({ service: 'test', level: 'silent' }),
  })
})
afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})
beforeEach(async () => {
  await ProductModel.deleteMany({})
})

const create = (body: object = valid) =>
  request(app)
    .post('/api/v1/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(body)

describe('health', () => {
  it('serves /healthz and /readyz', async () => {
    await request(app).get('/healthz').expect(200)
    await request(app).get('/readyz').expect(200)
  })
})

describe('admin-only writes', () => {
  it('rejects anonymous (401), non-admin (403) and reset tokens (401)', async () => {
    await request(app).post('/api/v1/products').send(valid).expect(401)
    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${userToken}`)
      .send(valid)
      .expect(403)
    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${resetToken}`)
      .send(valid)
      .expect(401)
    const { body } = await create().expect(201)
    await request(app)
      .patch(`/api/v1/products/${body._id}`)
      .send({ price: 1 })
      .expect(401)
    await request(app)
      .delete(`/api/v1/products/${body._id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403)
  })

  it('accepts the admin token from a cookie as well', async () => {
    await request(app)
      .post('/api/v1/products')
      .set('Cookie', `access_token=${adminToken}`)
      .send(valid)
      .expect(201)
  })

  it('validates input', async () => {
    const res = await create({ ...valid, price: -1, images: [] }).expect(400)
    expect(res.body.error.code).toBe('validation_error')
  })

  it('creates, patches (partial, price 0, images) and deletes', async () => {
    const created = (await create().expect(201)).body
    expect(created.category).toBe('women')
    expect(created).not.toHaveProperty('orderBy')
    const patched = await request(app)
      .patch(`/api/v1/products/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 0, images: ['https://img/new.jpg'] })
      .expect(200)
    expect(patched.body).toMatchObject({
      price: 0,
      images: ['https://img/new.jpg'],
      name: valid.name,
    })
    await request(app)
      .delete(`/api/v1/products/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204)
    await request(app).get(`/api/v1/products/${created._id}`).expect(404)
  })
})

describe('reads', () => {
  it('returns 404 for unknown id and 400 for malformed id', async () => {
    await request(app)
      .get(`/api/v1/products/${'0'.repeat(24)}`)
      .expect(404)
    await request(app).get('/api/v1/products/not-an-id').expect(400)
  })

  it('paginates and returns { items, total, page, limit }', async () => {
    for (let i = 0; i < 5; i++) await create({ ...valid, name: `Item ${i}` })
    const res = await request(app).get('/api/v1/products?page=2&limit=2').expect(200)
    expect(res.body).toMatchObject({ total: 5, page: 2, limit: 2 })
    expect(res.body.items).toHaveLength(2)
    await request(app).get('/api/v1/products?limit=1000').expect(400)
  })

  it('filters by category, variant and ids', async () => {
    const a = (await create({ ...valid, category: 'men', variants: ['formal'] })).body
    await create({ ...valid, category: 'kids' })
    expect((await request(app).get('/api/v1/products?category=men')).body.total).toBe(1)
    expect((await request(app).get('/api/v1/products?variant=formal')).body.total).toBe(1)
    const byIds = await request(app).get(`/api/v1/products?ids=${a._id}`)
    expect(byIds.body.items.map((p: { _id: string }) => p._id)).toEqual([a._id])
  })

  it('searches with the text index (stemmed words, not just exact names)', async () => {
    await create({ ...valid, name: 'Summer dress', description: 'Cotton' })
    await create({ ...valid, name: 'Wool coat', description: 'Warm' })
    const res = await request(app).get('/api/v1/products?q=dresses').expect(200)
    expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['Summer dress'])
  })

  it('stores a distinct creation date per product (legacy defect D9)', async () => {
    const a = (await create()).body
    await new Promise((r) => setTimeout(r, 20))
    const b = (await create()).body
    expect(new Date(b.date).getTime()).toBeGreaterThan(new Date(a.date).getTime())
  })
})
