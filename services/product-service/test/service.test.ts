import { beforeEach, describe, expect, it } from 'vitest'
import { InMemoryProductRepository } from '../src/memoryRepository.js'
import { ProductService } from '../src/service.js'
import type { ProductInput } from '../src/types.js'

const base: ProductInput = {
  name: 'Linen dress',
  price: 10,
  images: ['https://x/y.jpg'],
  category: 'women',
  size: 'M',
}

describe('ProductService (in-memory repository)', () => {
  let service: ProductService
  beforeEach(() => {
    service = new ProductService(new InMemoryProductRepository())
  })

  it('creates, gets and lists with paging metadata', async () => {
    for (let i = 0; i < 5; i++) await service.create({ ...base, name: `P${i}` })
    const page = await service.list({ page: 2, limit: 2 })
    expect(page).toMatchObject({ total: 5, page: 2, limit: 2 })
    expect(page.items).toHaveLength(2)
  })

  it('filters by category, variant, ids and free text', async () => {
    const a = await service.create({ ...base, variants: ['summer'] })
    await service.create({ ...base, name: 'Wool coat', category: 'men' })
    expect((await service.list({ category: 'men', page: 1, limit: 10 })).total).toBe(1)
    expect((await service.list({ variant: 'summer', page: 1, limit: 10 })).total).toBe(1)
    expect((await service.list({ ids: [a._id], page: 1, limit: 10 })).items[0]?._id).toBe(
      a._id,
    )
    expect((await service.list({ q: 'DRESS', page: 1, limit: 10 })).total).toBe(1)
  })

  it('throws 404 for a missing product on get/update/remove (legacy defect D7)', async () => {
    await expect(service.get('0'.repeat(24))).rejects.toMatchObject({ status: 404 })
    await expect(service.update('0'.repeat(24), { price: 1 })).rejects.toMatchObject({
      status: 404,
    })
    await expect(service.remove('0'.repeat(24))).rejects.toMatchObject({ status: 404 })
  })

  it('updates partially, including falsy values (legacy defect D21)', async () => {
    const p = await service.create(base)
    const updated = await service.update(p._id, {
      price: 0,
      images: ['https://new/img.png'],
    })
    expect(updated.price).toBe(0)
    expect(updated.images).toEqual(['https://new/img.png'])
    expect(updated.name).toBe(base.name)
  })

  it('defaults sold to 0 and keeps discount, rating and sold on create', async () => {
    const plain = await service.create(base)
    expect(plain.sold).toBe(0)
    const deal = await service.create({
      ...base,
      price: 8,
      originalPrice: 10,
      rating: 4.5,
      sold: 12,
    })
    expect(deal).toMatchObject({ originalPrice: 10, rating: 4.5, sold: 12 })
  })

  it('sorts by sold and by price', async () => {
    await service.create({ ...base, name: 'A', price: 30, sold: 5 })
    await service.create({ ...base, name: 'B', price: 10, sold: 50 })
    await service.create({ ...base, name: 'C', price: 20, sold: 20 })
    const names = async (sort: 'sold' | 'priceAsc' | 'priceDesc') =>
      (await service.list({ sort, page: 1, limit: 10 })).items.map((p) => p.name)
    expect(await names('sold')).toEqual(['B', 'C', 'A'])
    expect(await names('priceAsc')).toEqual(['B', 'C', 'A'])
    expect(await names('priceDesc')).toEqual(['A', 'C', 'B'])
  })

  it('keeps a discount a discount when only one side of the price changes', async () => {
    const p = await service.create({ ...base, price: 8, originalPrice: 10 })
    await expect(service.update(p._id, { price: 12 })).rejects.toMatchObject({
      status: 400,
    })
    await expect(service.update(p._id, { originalPrice: 7 })).rejects.toMatchObject({
      status: 400,
    })
    expect((await service.update(p._id, { price: 9 })).price).toBe(9)
  })

  it('removes the discount with originalPrice: null', async () => {
    const p = await service.create({ ...base, price: 8, originalPrice: 10 })
    const updated = await service.update(p._id, { originalPrice: null })
    expect(updated.originalPrice).toBeUndefined()
    expect(updated.price).toBe(8)
  })
})
