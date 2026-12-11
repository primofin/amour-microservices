export interface User {
  _id: string
  username?: string
  firstName?: string
  lastName?: string
  email: string
  avatar?: string
  google?: { name?: string }
  isAdmin: boolean
  isBan: boolean
  date: string
}

export interface Product {
  _id: string
  name: string
  price: number
  /** Price before discount (only when discounted). */
  originalPrice?: number
  /** Average rating 0-5. */
  rating?: number
  sold?: number
  images: string[]
  description?: string
  category: string
  variants?: string[]
  /** Single size for products without a stock table. */
  size?: string | number
  colors?: Color[]
  /** Stock per colour and size. Absent = no stock tracking. */
  skus?: Sku[]
  date?: string
}

export interface Color {
  name: string
  hex: string
  images?: string[]
}

export interface Sku {
  color?: string
  size: string
  stock: number
}

/** Identifies one cart line: a product, plus colour and size when it has a stock table. */
export interface LineRef {
  productId: string
  color?: string
  size?: string
}

export type ProductInput = Omit<Product, '_id' | 'date'>
/** `originalPrice: null` removes the discount. */
export type ProductPatch = Partial<Omit<ProductInput, 'originalPrice'>> & {
  originalPrice?: number | null
}
export type ProductSort = 'newest' | 'sold' | 'priceAsc' | 'priceDesc'

export interface ProductPage {
  items: Product[]
  total: number
  page: number
  limit: number
}

export interface CartLine {
  product: Product
  quantity: number
  color?: string
  size?: string
  /** Units available for this colour and size; null/absent when not tracked. */
  stock?: number | null
}

export interface ServerCart {
  items: CartLine[]
  totalQuantity: number
  subtotal: number
}

export interface GuestItem extends LineRef {
  quantity: number
}

export type OrderStatus = 'pending' | 'paid' | 'cancelled'

export interface OrderLine {
  productId: string
  name: string
  image?: string
  color?: string
  size?: string
  /** Euro cents at the time of the order. */
  unitCents: number
  quantity: number
}

export interface Shipping {
  fullName: string
  line1: string
  line2?: string
  city: string
  postalCode: string
  country: string
}

export interface Order {
  _id: string
  number: string
  userId: string
  status: OrderStatus
  lines: OrderLine[]
  subtotalCents: number
  vatCents: number
  totalCents: number
  currency: 'eur'
  shipping: Shipping
  createdAt: string
  paidAt?: string
  cancelledAt?: string
}

export interface OrderPage {
  items: Order[]
  total: number
  page: number
  limit: number
}

export interface Review {
  _id: string
  productId: string
  userId: string
  authorName: string
  rating: number
  comment: string
  date: string
}

export interface ReviewInput {
  rating: number
  comment: string
  authorName: string
}

export interface ReviewPage {
  items: Review[]
  total: number
  page: number
  limit: number
  count: number
  average: number | null
  /** Reviews per star, index 0 = 1 star. */
  distribution: number[]
}
