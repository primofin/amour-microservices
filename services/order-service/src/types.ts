export type OrderStatus = 'pending' | 'paid' | 'cancelled'

export interface OrderLine {
  productId: string
  /** Snapshot at checkout, so the order stays readable if the product changes or is deleted. */
  name: string
  image?: string | undefined
  color?: string | undefined
  size?: string | undefined
  /** Unit price in cents at the time of the order. */
  unitCents: number
  quantity: number
}

export interface Shipping {
  fullName: string
  line1: string
  line2?: string | undefined
  city: string
  postalCode: string
  country: string
}

export interface Order {
  _id: string
  /** Human-readable reference shown to the customer, e.g. AM-7K2QX9TB. */
  number: string
  userId: string
  status: OrderStatus
  lines: OrderLine[]
  subtotalCents: number
  vatCents: number
  totalCents: number
  currency: 'eur'
  shipping: Shipping
  stripeSessionId?: string | undefined
  createdAt: string
  paidAt?: string | undefined
  cancelledAt?: string | undefined
}

export type NewOrder = Omit<Order, '_id' | 'createdAt' | 'status'>

/** What the cart-service returns (the parts the order needs). */
export interface CartView {
  items: {
    product: { _id: string; name: string; price: number; images: string[] }
    quantity: number
    color?: string
    size?: string
    stock: number | null
  }[]
}

export interface StockLine {
  productId: string
  color?: string | undefined
  size?: string | undefined
  quantity: number
}
