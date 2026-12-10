import { http } from './http'
import type { Order, OrderPage, Shipping } from './types'

export const ordersApi = {
  /** Creates the order and a Stripe Checkout session; the browser then goes to `checkoutUrl`. */
  checkout: (shipping: Shipping) =>
    http<{ order: Order; checkoutUrl: string }>('/orders', {
      method: 'POST',
      body: { shipping },
    }),
  list: (all = false) => http<OrderPage>(`/orders${all ? '?all=true' : ''}`),
  get: (id: string) => http<Order>(`/orders/${id}`),
  confirm: (id: string) => http<Order>(`/orders/${id}/confirm`, { method: 'POST' }),
  cancel: (id: string) => http<Order>(`/orders/${id}/cancel`, { method: 'POST' }),
}
