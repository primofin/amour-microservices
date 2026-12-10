import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { OrderModel } from '../src/model.js'
import { MongoOrderRepository } from '../src/mongoRepository.js'
import type { NewOrder } from '../src/types.js'
import { shipping } from './helpers.js'

let mongod: MongoMemoryServer
const repo = new MongoOrderRepository()

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('order_test'))
  await OrderModel.createIndexes()
})
afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})
beforeEach(async () => {
  await OrderModel.deleteMany({})
})

let n = 0
const newOrder = (userId = 'u1'): NewOrder => ({
  number: `AM-TEST${String(++n).padStart(4, '0')}`,
  userId,
  lines: [
    {
      productId: 'p1',
      name: 'Tee',
      color: 'Black',
      size: 'M',
      unitCents: 1000,
      quantity: 2,
    },
  ],
  subtotalCents: 2000,
  vatCents: 20,
  totalCents: 2020,
  currency: 'eur',
  shipping: { ...shipping, line2: 'Flat 2' },
})

describe('MongoOrderRepository', () => {
  it('stores and reads back an order, including the variant of each line', async () => {
    const created = await repo.create(newOrder())
    expect(created).toMatchObject({ status: 'pending', totalCents: 2020 })
    const found = await repo.findById(created._id)
    expect(found?.lines[0]).toMatchObject({ color: 'Black', size: 'M', unitCents: 1000 })
    expect(found?.shipping.line2).toBe('Flat 2')
    expect(new Date(found!.createdAt).getTime()).toBeGreaterThan(0)
  })

  it('transition is compare-and-set: only one of two racing callers wins', async () => {
    const { _id } = await repo.create(newOrder())
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        repo.transition(_id, 'pending', {
          status: 'paid',
          paidAt: new Date().toISOString(),
        }),
      ),
    )
    expect(results.filter(Boolean)).toHaveLength(1)
    expect((await repo.findById(_id))?.status).toBe('paid')
    // and a paid order cannot be moved from pending again
    expect(await repo.transition(_id, 'pending', { status: 'cancelled' })).toBeNull()
  })

  it('keeps the order number unique', async () => {
    const a = newOrder()
    await repo.create(a)
    await expect(repo.create({ ...newOrder(), number: a.number })).rejects.toThrow()
  })

  it('lists newest first, per user or for everyone, with paging', async () => {
    for (let i = 0; i < 3; i++) await repo.create(newOrder('u1'))
    await repo.create(newOrder('u2'))
    const mine = await repo.list({ userId: 'u1', page: 1, limit: 2 })
    expect(mine.total).toBe(3)
    expect(mine.items).toHaveLength(2)
    expect((await repo.list({ page: 1, limit: 10 })).total).toBe(4)
  })

  it('finds old pending orders only', async () => {
    const old = await repo.create(newOrder())
    const paid = await repo.create(newOrder())
    await repo.create(newOrder()) // recent
    await repo.transition(paid._id, 'pending', { status: 'paid' })
    const past = new Date(Date.now() - 3_600_000)
    // createdAt is immutable in Mongoose, so backdate through the raw collection
    await OrderModel.collection.updateMany(
      { _id: { $in: [old._id, paid._id].map((i) => new mongoose.Types.ObjectId(i)) } },
      { $set: { createdAt: past } },
    )
    const stale = await repo.findStalePending(new Date(Date.now() - 1_800_000), 10)
    expect(stale.map((o) => o._id)).toEqual([old._id])
  })

  it('stores the Stripe session id', async () => {
    const { _id } = await repo.create(newOrder())
    expect((await repo.setSession(_id, 'cs_test_9'))?.stripeSessionId).toBe('cs_test_9')
  })
})
