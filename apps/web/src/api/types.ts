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
