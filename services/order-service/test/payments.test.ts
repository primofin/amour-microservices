import { describe, expect, it } from 'vitest'
import { SESSION_MINUTES, sessionParams } from '../src/payments.js'
import type { Order } from '../src/types.js'
import { shipping } from './helpers.js'

const order: Order = {
  _id: 'a'.repeat(24),
  number: 'AM-ABCD2345',
  userId: 'u1',
  status: 'pending',
  lines: [
    {
      productId: '1',
      name: 'Denim jacket',
      image: 'https://img.test/1.jpg',
      color: 'Blue',
      size: 'M',
      unitCents: 8900,
      quantity: 2,
    },
    {
      productId: '2',
      name: 'Scarf',
      image: 'http://insecure.test/2.jpg',
      unitCents: 1999,
      quantity: 1,
    },
  ],
  subtotalCents: 19799,
  vatCents: 198,
  totalCents: 19997,
  currency: 'eur',
  shipping,
  createdAt: '2026-01-01T00:00:00.000Z',
}
const urls = { success: 'https://shop.test/ok', cancel: 'https://shop.test/no' }

describe('Stripe Checkout session parameters', () => {
  const params = sessionParams(order, urls, 1_000_000)
  const items = params.line_items!

  it('charges exactly the order total: line items plus a VAT line add up to totalCents', () => {
    const sum = items.reduce((n, i) => n + i.price_data!.unit_amount! * i.quantity!, 0)
    expect(sum).toBe(order.totalCents)
    expect(items.at(-1)?.price_data?.product_data?.name).toBe('VAT')
  })

  it('sends integer amounts in euro cents with the colour and size as the description', () => {
    expect(items[0]).toMatchObject({
      quantity: 2,
      price_data: {
        currency: 'eur',
        unit_amount: 8900,
        product_data: {
          name: 'Denim jacket',
          description: 'Blue · M',
          images: ['https://img.test/1.jpg'],
        },
      },
    })
  })

  it('only passes https image URLs, and no empty description', () => {
    expect(items[1]?.price_data?.product_data).toEqual({ name: 'Scarf' })
  })

  it('has no VAT line when there is no VAT', () => {
    const p = sessionParams({ ...order, vatCents: 0, totalCents: 19799 }, urls)
    expect(p.line_items).toHaveLength(2)
  })

  it('links the session to the order and sets the return URLs and expiry', () => {
    expect(params).toMatchObject({
      mode: 'payment',
      client_reference_id: order._id,
      metadata: { orderId: order._id, number: order.number },
      success_url: urls.success,
      cancel_url: urls.cancel,
      expires_at: 1_000_000 + SESSION_MINUTES * 60,
    })
  })
})
