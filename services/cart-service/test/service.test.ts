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

describe('CartService with colours, sizes and stock', () => {
  const shirt = {
    ...product(7, 20),
    size: undefined,
    colors: [
      { name: 'Black', hex: '#111111' },
      { name: 'Sand', hex: '#d8c3a5' },
    ],
    skus: [
      { color: 'Black', size: 'S', stock: 3 },
      { color: 'Black', size: 'M', stock: 0 },
      { color: 'Sand', size: 'S', stock: 5 },
    ],
  }
  const shoes = { ...product(8, 80), size: undefined, skus: [{ size: '41', stock: 2 }] }
  let repo: InMemoryCartRepository
  let products: FakeProducts
  let service: CartService
  beforeEach(() => {
    repo = new InMemoryCartRepository()
    products = new FakeProducts([shirt, shoes, product(1)])
    service = new CartService(repo, products)
  })
  const add = (q: number, color?: string, size?: string, pid = id(7)) =>
    service.addItem('u1', pid, q, undefined, { color, size })

  it('adds a variant line and reports its stock', async () => {
    const cart = await add(2, 'Black', 'S')
    expect(cart.items).toEqual([
      expect.objectContaining({ color: 'Black', size: 'S', quantity: 2, stock: 3 }),
    ])
  })

  it('stores the canonical spelling and merges case-insensitive requests into one line', async () => {
    await add(1, 'black', 's')
    const cart = await add(1, 'BLACK', 'S')
    expect(cart.items).toHaveLength(1)
    expect(cart.items[0]).toMatchObject({ color: 'Black', size: 'S', quantity: 2 })
  })

  it('needs a colour and a size when the product has them', async () => {
    await expect(add(1)).rejects.toMatchObject({ status: 400 })
    await expect(add(1, 'Black')).rejects.toMatchObject({ status: 400 })
    await expect(add(1, undefined, 'S')).rejects.toMatchObject({ status: 400 })
    await expect(add(1, 'Red', 'S')).rejects.toMatchObject({ status: 400 })
    await expect(add(1, 'Sand', 'M')).rejects.toMatchObject({ status: 400 }) // no such combination
  })

  it('sizes-only products need just a size', async () => {
    await expect(add(1, undefined, undefined, id(8))).rejects.toMatchObject({
      status: 400,
    })
    expect((await add(1, undefined, '41', id(8))).items[0]).toMatchObject({
      size: '41',
      stock: 2,
    })
    await expect(add(1, 'Black', '41', id(8))).rejects.toMatchObject({ status: 400 })
  })

  it('products without options reject colour and size', async () => {
    await expect(add(1, 'Black', 'S', id(1))).rejects.toMatchObject({ status: 400 })
    expect((await add(1, undefined, undefined, id(1))).items[0]?.stock).toBeNull()
  })

  it('refuses to go past the stock with 409 and the available count', async () => {
    await add(2, 'Black', 'S')
    await expect(add(2, 'Black', 'S')).rejects.toMatchObject({
      status: 409,
      code: 'out_of_stock',
      details: { available: 3 },
    })
    expect((await service.get('u1')).items[0]?.quantity).toBe(2) // unchanged
    await expect(add(1, 'Black', 'M')).rejects.toMatchObject({
      status: 409,
      message: 'Out of stock',
    })
    await expect(
      service.setItem('u1', id(7), 4, undefined, { color: 'Black', size: 'S' }),
    ).rejects.toMatchObject({ status: 409 })
    const ok = await service.setItem('u1', id(7), 3, undefined, {
      color: 'Black',
      size: 'S',
    })
    expect(ok.items[0]?.quantity).toBe(3)
  })

  it('removes exactly the requested variant', async () => {
    await add(1, 'Black', 'S')
    await add(1, 'Sand', 'S')
    const cart = await service.removeItem('u1', id(7), undefined, {
      color: 'black',
      size: 's',
    })
    expect(cart.items.map((l) => l.color)).toEqual(['Sand'])
  })

  it('prunes a line when its colour/size was removed from the product', async () => {
    await add(1, 'Sand', 'S')
    products.catalog.set(id(7), {
      ...shirt,
      skus: shirt.skus.filter((s) => s.color !== 'Sand'),
      colors: [shirt.colors[0]!],
    })
    expect((await service.get('u1')).items).toEqual([])
    expect(await repo.get('u1')).toEqual([])
  })

  it('keeps an over-stock line (stock dropped after adding) and shows the new stock', async () => {
    await add(3, 'Black', 'S')
    products.catalog.set(id(7), {
      ...shirt,
      skus: shirt.skus.map((s) =>
        s.size === 'S' && s.color === 'Black' ? { ...s, stock: 1 } : s,
      ),
    })
    const line = (await service.get('u1')).items[0]
    expect(line).toMatchObject({ quantity: 3, stock: 1 })
  })

  it('merge caps at stock, and skips invalid variants instead of failing', async () => {
    await add(2, 'Black', 'S')
    const cart = await service.merge('u1', [
      { productId: id(7), color: 'Black', size: 'S', quantity: 5 }, // 2 + 5 > 3
      { productId: id(7), color: 'Sand', size: 'S', quantity: 9 }, // cap 5
      { productId: id(7), color: 'Black', size: 'M', quantity: 1 }, // out of stock: nothing added
      { productId: id(7), color: 'Red', size: 'S', quantity: 1 }, // unknown
      { productId: id(7), quantity: 1 }, // no variant given
    ])
    expect(cart.items.map((l) => [l.color, l.size, l.quantity])).toEqual([
      ['Black', 'S', 3],
      ['Sand', 'S', 5],
    ])
  })
})
