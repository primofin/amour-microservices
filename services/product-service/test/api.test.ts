import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  INTERNAL_KEY_HEADER,
  createLogger,
  signAccessToken,
  signToken,
} from '@amour/common'
import { createApp } from '../src/app.js'
import { ProductModel } from '../src/model.js'
import { MongoProductRepository } from '../src/mongoRepository.js'
import { WishlistModel } from '../src/wishlistModel.js'
import { MongoWishlistRepository } from '../src/wishlistMongoRepository.js'
import { ReviewModel } from '../src/reviewModel.js'
import { MongoReviewRepository } from '../src/reviewMongoRepository.js'

const secret = 's'.repeat(40)
const internalApiKey = 'k'.repeat(32)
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
  await ReviewModel.createIndexes()
  await WishlistModel.createIndexes()
  app = createApp({
    repo: new MongoProductRepository(),
    reviewRepo: new MongoReviewRepository(),
    wishlistRepo: new MongoWishlistRepository(),
    jwtSecret: secret,
    internalApiKey,
    logger: createLogger({ service: 'test', level: 'silent' }),
  })
})
afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})
beforeEach(async () => {
  await ProductModel.deleteMany({})
  await ReviewModel.deleteMany({})
  await WishlistModel.deleteMany({})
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

describe('discount, rating and sold', () => {
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${adminToken}`)

  it('stores them, defaults sold to 0, and rejects a discount that is not a discount', async () => {
    const deal = (
      await create({
        ...valid,
        price: 8,
        originalPrice: 10,
        rating: 4.5,
        sold: 7,
      }).expect(201)
    ).body
    expect(deal).toMatchObject({ price: 8, originalPrice: 10, rating: 4.5, sold: 7 })
    expect((await create().expect(201)).body.sold).toBe(0)
    await create({ ...valid, price: 10, originalPrice: 10 }).expect(400)
    await create({ ...valid, rating: 6 }).expect(400)
    await create({ ...valid, sold: -1 }).expect(400)
  })

  it('patches the discount, cross-checks against the stored price and can remove it', async () => {
    const p = (await create({ ...valid, price: 8, originalPrice: 10 }).expect(201)).body
    const url = `/api/v1/products/${p._id}`
    await auth(request(app).patch(url)).send({ price: 12 }).expect(400)
    await auth(request(app).patch(url)).send({ originalPrice: 5 }).expect(400)
    const cleared = await auth(request(app).patch(url))
      .send({ originalPrice: null })
      .expect(200)
    expect(cleared.body).not.toHaveProperty('originalPrice')
    const stored = await request(app).get(url).expect(200)
    expect(stored.body).not.toHaveProperty('originalPrice')
    expect(stored.body.price).toBe(8)
  })

  it('sorts by sold, price asc and price desc; rejects unknown sorts', async () => {
    await create({ ...valid, name: 'Low', price: 5, sold: 1 })
    await create({ ...valid, name: 'Mid', price: 20, sold: 99 })
    await create({ ...valid, name: 'High', price: 50, sold: 10 })
    const names = async (sort: string) =>
      (
        await request(app).get(`/api/v1/products?sort=${sort}`).expect(200)
      ).body.items.map((p: { name: string }) => p.name)
    expect(await names('sold')).toEqual(['Mid', 'High', 'Low'])
    expect(await names('priceAsc')).toEqual(['Low', 'Mid', 'High'])
    expect(await names('priceDesc')).toEqual(['High', 'Mid', 'Low'])
    await request(app).get('/api/v1/products?sort=random').expect(400)
  })

  it('an explicit sort beats search relevance, including newest', async () => {
    await create({ ...valid, name: 'Dress dress dress', price: 10, sold: 1 }) // strongest text match, oldest
    await new Promise((r) => setTimeout(r, 20))
    await create({
      ...valid,
      name: 'Plain thing',
      description: 'a dress',
      price: 5,
      sold: 9,
    })
    const names = async (qs: string) =>
      (
        await request(app).get(`/api/v1/products?q=dress&${qs}`).expect(200)
      ).body.items.map((p: { name: string }) => p.name)
    expect(await names('')).toEqual(['Dress dress dress', 'Plain thing']) // relevance
    expect(await names('sort=newest')).toEqual(['Plain thing', 'Dress dress dress'])
    expect(await names('sort=sold')).toEqual(['Plain thing', 'Dress dress dress'])
    expect(await names('sort=priceAsc')).toEqual(['Plain thing', 'Dress dress dress'])
  })

  it('treats legacy documents without the new fields as sold 0, no discount', async () => {
    await ProductModel.collection.insertOne({
      name: 'Legacy',
      price: 3,
      images: ['https://x/y.jpg'],
      category: 'men',
      size: 'M',
      date: new Date(),
    })
    const res = await request(app).get('/api/v1/products?q=Legacy').expect(200)
    expect(res.body.items[0]).toMatchObject({ name: 'Legacy', sold: 0 })
    expect(res.body.items[0]).not.toHaveProperty('originalPrice')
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

describe('colours, sizes and stock', () => {
  const base = Object.fromEntries(Object.entries(valid).filter(([k]) => k !== 'size'))
  const colors = [
    { name: 'Black', hex: '#111111' },
    { name: 'Sand', hex: '#d8c3a5', images: ['https://img/sand.jpg'] },
  ]
  const skus = [
    { color: 'Black', size: 'S', stock: 3 },
    { color: 'Black', size: 'M', stock: 0 },
    { color: 'Sand', size: 'S', stock: 5 },
  ]
  const patch = (id: string, body: object) =>
    request(app)
      .patch(`/api/v1/products/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(body)

  it('creates a product with colours and a stock table, and no single size', async () => {
    const res = await create({ ...base, colors, skus }).expect(201)
    expect(res.body.skus).toEqual(skus)
    expect(res.body.colors).toEqual(colors)
    expect(res.body.size).toBeUndefined()
    const got = (await request(app).get(`/api/v1/products/${res.body._id}`)).body
    expect(got.skus).toHaveLength(3)
  })

  it('still needs a size when there is no stock table', async () => {
    await create(base).expect(400)
    await create({ ...base, colors }).expect(400) // colours alone are meaningless
  })

  it.each([
    ['an unknown colour', [{ color: 'Red', size: 'S', stock: 1 }]],
    ['a missing colour', [{ size: 'S', stock: 1 }]],
    [
      'a repeated combination',
      [
        { color: 'Black', size: 'S', stock: 1 },
        { color: 'black', size: 's', stock: 2 },
        { color: 'Sand', size: 'S', stock: 1 },
      ],
    ],
    ['a colour without sizes', [{ color: 'Black', size: 'S', stock: 1 }]],
    ['negative stock', [{ color: 'Black', size: 'S', stock: -1 }, ...skus.slice(2)]],
    ['fractional stock', [{ color: 'Black', size: 'S', stock: 1.5 }, ...skus.slice(2)]],
  ])('rejects %s', async (_name, badSkus) => {
    await create({ ...base, colors, skus: badSkus }).expect(400)
  })

  it('rejects a stock table that names colours the product does not have', async () => {
    await create({ ...base, skus: [{ color: 'Black', size: 'S', stock: 1 }] }).expect(400)
  })

  it('accepts sizes without colours', async () => {
    await create({
      ...base,
      skus: [
        { size: '40', stock: 2 },
        { size: '41', stock: 0 },
      ],
    }).expect(201)
  })

  it('updates stock, and checks the merged result on patch', async () => {
    const id = (await create({ ...base, colors, skus }).expect(201)).body._id
    const newSkus = skus.map((s) => ({ ...s, stock: s.stock + 10 }))
    const ok = await patch(id, { skus: newSkus }).expect(200)
    expect(ok.body.skus.map((s: { stock: number }) => s.stock)).toEqual([13, 10, 15])
    // dropping a colour while skus still use it is inconsistent
    await patch(id, { colors: [colors[0]] }).expect(400)
    // clearing both is fine as long as a size remains
    await patch(id, { colors: [], skus: [] }).expect(400)
    const cleared = await patch(id, { colors: [], skus: [], size: 'M' }).expect(200)
    expect(cleared.body.skus).toBeUndefined()
    expect(cleared.body.size).toBe('M')
  })

  it('legacy products keep working with no colours or stock table', async () => {
    const res = await create().expect(201)
    expect(res.body.skus).toBeUndefined()
    expect(res.body.colors).toBeUndefined()
    expect(res.body.size).toBe('M')
  })

  it('only admins can change stock', async () => {
    const id = (await create({ ...base, colors, skus }).expect(201)).body._id
    await request(app)
      .patch(`/api/v1/products/${id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ skus })
      .expect(403)
  })
})

describe('internal stock endpoints (order-service)', () => {
  const colors = [{ name: 'Black', hex: '#111111' }]
  const mk = async (stockS = 3, stockM = 5) =>
    (
      await create({
        name: `Tee ${Math.random()}`,
        price: 10,
        images: ['https://img/1.jpg'],
        category: 'men',
        colors,
        skus: [
          { color: 'Black', size: 'S', stock: stockS },
          { color: 'Black', size: 'M', stock: stockM },
        ],
      }).expect(201)
    ).body._id as string
  const call = (path: string, items: object[], key: string | null = internalApiKey) => {
    const r = request(app).post(`/internal/stock/${path}`)
    return (key ? r.set(INTERNAL_KEY_HEADER, key) : r).send({ items })
  }
  const stocks = async (id: string) =>
    (
      (await request(app).get(`/api/v1/products/${id}`)).body.skus as {
        size: string
        stock: number
      }[]
    ).map((s) => s.stock)
  const line = (productId: string, size: string, quantity: number) => ({
    productId,
    color: 'Black',
    size,
    quantity,
  })

  it('needs the internal key', async () => {
    const id = await mk()
    await call('reserve', [line(id, 'S', 1)], null).expect(401)
    await call('reserve', [line(id, 'S', 1)], 'wrong-key-wrong-key-wrong-key-12').expect(
      401,
    )
    expect(await stocks(id)).toEqual([3, 5])
  })

  it('reserves stock, and refuses to go below zero', async () => {
    const id = await mk()
    await call('reserve', [line(id, 'S', 2)]).expect(204)
    expect(await stocks(id)).toEqual([1, 5])
    const res = await call('reserve', [line(id, 'S', 2)]).expect(409)
    expect(res.body.error).toMatchObject({ code: 'out_of_stock', details: { size: 'S' } })
    expect(await stocks(id)).toEqual([1, 5])
  })

  it('is all-or-nothing: a failing line gives back what was already taken', async () => {
    const a = await mk(5, 5)
    const b = await mk(1, 5)
    await call('reserve', [line(a, 'S', 2), line(a, 'M', 1), line(b, 'S', 2)]).expect(409)
    expect(await stocks(a)).toEqual([5, 5])
    expect(await stocks(b)).toEqual([1, 5])
  })

  it('counts repeated lines of one order cumulatively', async () => {
    const id = await mk(3, 5)
    await call('reserve', [line(id, 'S', 2), line(id, 'S', 2)]).expect(409)
    expect(await stocks(id)).toEqual([3, 5])
  })

  it('releases stock again', async () => {
    const id = await mk()
    await call('reserve', [line(id, 'M', 4)]).expect(204)
    await call('release', [line(id, 'M', 4)]).expect(204)
    expect(await stocks(id)).toEqual([3, 5])
  })

  it('refuses unknown colours, sizes and products', async () => {
    const id = await mk()
    await call('reserve', [
      { productId: id, color: 'Red', size: 'S', quantity: 1 },
    ]).expect(409)
    await call('reserve', [line(id, 'XXL', 1)]).expect(409)
    await call('reserve', [line('0'.repeat(24), 'S', 1)]).expect(409)
  })

  it('lines without colour/size pass for products without a stock table', async () => {
    const id = (await create().expect(201)).body._id
    await call('reserve', [{ productId: id, quantity: 2 }]).expect(204)
    // but not for a product that does track stock
    const tracked = await mk()
    await call('reserve', [{ productId: tracked, quantity: 1 }]).expect(409)
  })

  it('adds to the sold counter', async () => {
    const id = await mk()
    await call('sold', [line(id, 'S', 2)]).expect(204)
    await call('sold', [line(id, 'M', 3)]).expect(204)
    expect((await request(app).get(`/api/v1/products/${id}`)).body.sold).toBe(5)
  })

  it('validates the body', async () => {
    await call('reserve', []).expect(400)
    await call('reserve', [{ productId: 'nope', quantity: 1 }]).expect(400)
    await call('reserve', [{ productId: '0'.repeat(24), quantity: 0 }]).expect(400)
  })

  it('is not part of the public products API', async () => {
    await request(app)
      .post('/api/v1/products/internal/stock/reserve')
      .send({})
      .expect(404)
  })
})

describe('reviews', () => {
  const u2Token = signAccessToken({ userId: 'u2', isAdmin: false }, secret, 300)
  const review = { rating: 4, comment: 'Nice fabric', authorName: 'Anna' }
  const save = (id: string, token: string, body: object = review) =>
    request(app)
      .put(`/api/v1/products/${id}/reviews`)
      .set('Authorization', `Bearer ${token}`)
      .send(body)

  it('needs a login to write, and validates input', async () => {
    const { _id } = (await create().expect(201)).body
    await request(app).put(`/api/v1/products/${_id}/reviews`).send(review).expect(401)
    await save(_id, userToken, { ...review, rating: 6 }).expect(400)
    await save(_id, userToken, { ...review, rating: 3.5 }).expect(400)
    await save(_id, userToken, { ...review, comment: '  ' }).expect(400)
    await save('0'.repeat(24), userToken).expect(404)
  })

  it('keeps one review per user and updates the product rating to the average', async () => {
    const { _id } = (await create({ ...valid, rating: 2 }).expect(201)).body
    await save(_id, userToken, { ...review, rating: 5 }).expect(200)
    await save(_id, u2Token, { ...review, rating: 4, authorName: 'Bo' }).expect(200)
    // u1 changes their mind: replaces, does not add
    await save(_id, userToken, { ...review, rating: 2 }).expect(200)

    const list = (await request(app).get(`/api/v1/products/${_id}/reviews`).expect(200))
      .body
    expect(list).toMatchObject({
      total: 2,
      count: 2,
      average: 3,
      distribution: [0, 1, 0, 1, 0],
    })
    expect(list.items[0]).toMatchObject({ userId: 'u1', rating: 2 }) // newest first
    const product = (await request(app).get(`/api/v1/products/${_id}`).expect(200)).body
    expect(product.rating).toBe(3)
  })

  it('lets the author or an admin delete, nobody else', async () => {
    const { _id } = (await create().expect(201)).body
    const mine = (await save(_id, userToken).expect(200)).body._id
    const url = `/api/v1/products/${_id}/reviews/${mine}`
    await request(app).delete(url).expect(401)
    await request(app).delete(url).set('Authorization', `Bearer ${u2Token}`).expect(403)
    await request(app)
      .delete(url)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204)
    await request(app)
      .delete(url)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404)
    const list = (await request(app).get(`/api/v1/products/${_id}/reviews`)).body
    expect(list).toMatchObject({ total: 0, average: null })
  })

  it('removes the reviews with the product', async () => {
    const { _id } = (await create().expect(201)).body
    await save(_id, userToken).expect(200)
    await request(app)
      .delete(`/api/v1/products/${_id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204)
    expect(await ReviewModel.countDocuments({})).toBe(0)
  })
})

describe('wishlist', () => {
  const u2Token = signAccessToken({ userId: 'u2', isAdmin: false }, secret, 300)
  const put = (id: string, token = userToken) =>
    request(app).put(`/api/v1/wishlist/${id}`).set('Authorization', `Bearer ${token}`)
  const get = (token = userToken) =>
    request(app).get('/api/v1/wishlist').set('Authorization', `Bearer ${token}`)

  it('needs a login', async () => {
    const { _id } = (await create().expect(201)).body
    await request(app).get('/api/v1/wishlist').expect(401)
    await request(app).put(`/api/v1/wishlist/${_id}`).expect(401)
    await request(app).delete(`/api/v1/wishlist/${_id}`).expect(401)
  })

  it('saves, lists newest first, removes, and is private per user', async () => {
    const a = (await create({ ...valid, name: 'Item A' }).expect(201)).body._id
    const b = (await create({ ...valid, name: 'Item B' }).expect(201)).body._id
    await put(a).expect(204)
    await put(b).expect(204)
    await put(a).expect(204) // idempotent: no duplicate, keeps its place
    const list = (await get().expect(200)).body
    expect(list.total).toBe(2)
    expect(list.items.map((p: { name: string }) => p.name)).toEqual(['Item B', 'Item A'])

    expect((await get(u2Token).expect(200)).body).toEqual({ items: [], total: 0 })

    await request(app)
      .delete(`/api/v1/wishlist/${a}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(204)
    await request(app)
      .delete(`/api/v1/wishlist/${a}`) // removing again is fine
      .set('Authorization', `Bearer ${userToken}`)
      .expect(204)
    expect(
      (await get().expect(200)).body.items.map((p: { _id: string }) => p._id),
    ).toEqual([b])
  })

  it('rejects unknown and malformed product ids', async () => {
    await put('0'.repeat(24)).expect(404)
    await put('nope').expect(400)
  })

  it('drops a product from every wishlist when it is deleted', async () => {
    const { _id } = (await create().expect(201)).body
    await put(_id).expect(204)
    await request(app)
      .delete(`/api/v1/products/${_id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204)
    expect(await WishlistModel.countDocuments({})).toBe(0)
    expect((await get().expect(200)).body.total).toBe(0)
  })
})
