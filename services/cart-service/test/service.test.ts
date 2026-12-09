import { beforeEach, describe, expect, it } from 'vitest'
import { InMemoryCartRepository } from '../src/repository.js'
import { CartService } from '../src/service.js'
import { FakeProducts, id, product } from './helpers.js'

describe('CartService', () => {
  let repo: InMemoryCartRepository
  let products: FakeProducts
  let service: CartService
  beforeEach(() => {
    repo = new InMemoryCartRepository()
    products = new FakeProducts([product(1, 10), product(2, 2.5), product(3, 0.1)])
    service = new CartService(repo, products)
  })

  it('populates items and computes totals from product-service prices', async () => {
    await service.addItem('u1', id(1), 2)
    const cart = await service.addItem('u1', id(2), 4)
    expect(cart.totalQuantity).toBe(6)
    expect(cart.subtotal).toBe(30)
    expect(cart.items[0]?.product.name).toBe('Product 1')
  })

  it('rounds the subtotal to cents', async () => {
    const cart = await service.addItem('u1', id(3), 3)
    expect(cart.subtotal).toBe(0.3)
  })

  it('rejects adding an unknown product with 404', async () => {
    await expect(service.addItem('u1', id(99), 1)).rejects.toMatchObject({ status: 404 })
  })

  it('setItem upserts and 0 removes', async () => {
    await service.setItem('u1', id(1), 5)
    expect((await service.get('u1')).items[0]?.quantity).toBe(5)
    expect((await service.setItem('u1', id(1), 0)).items).toEqual([])
  })

  it('prunes lines whose product was deleted instead of crashing (D18)', async () => {
    await service.addItem('u1', id(1), 1)
    await service.addItem('u1', id(2), 1)
    products.catalog.delete(id(1))
    const cart = await service.get('u1')
    expect(cart.items.map((l) => l.product._id)).toEqual([id(2)])
    expect(await repo.get('u1')).toEqual([{ productId: id(2), quantity: 1 }])
  })

  it('merge: sums with the server cart and ignores unknown products', async () => {
    await service.addItem('u1', id(1), 2)
    const cart = await service.merge('u1', [
      { productId: id(1), quantity: 3 },
      { productId: id(2), quantity: 1 },
      { productId: id(99), quantity: 7 },
    ])
    expect(cart.items.map((l) => [l.product._id, l.quantity])).toEqual([
      [id(1), 5],
      [id(2), 1],
    ])
  })

  it('merging into an empty cart equals the guest cart', async () => {
    const cart = await service.merge('u1', [{ productId: id(2), quantity: 2 }])
    expect(cart.totalQuantity).toBe(2)
  })

  it('keeps carts isolated per user', async () => {
    await service.addItem('u1', id(1), 1)
    expect((await service.get('u2')).items).toEqual([])
  })

  it('clear empties the cart', async () => {
    await service.addItem('u1', id(1), 1)
    await service.clear('u1')
    expect((await service.get('u1')).items).toEqual([])
  })

  it('maps a product-service outage to 502', async () => {
    await service.addItem('u1', id(1), 1)
    products.down = true
    await expect(service.get('u1')).rejects.toMatchObject({ status: 502 })
    await expect(service.addItem('u1', id(2), 1)).rejects.toMatchObject({ status: 502 })
  })

  it('skips the upstream call for an empty cart', async () => {
    await service.get('u1')
    expect(products.calls.flat()).toEqual([])
  })
})
