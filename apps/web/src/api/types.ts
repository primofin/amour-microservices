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
  size: string | number
  date?: string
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
}

export interface ServerCart {
  items: CartLine[]
  totalQuantity: number
  subtotal: number
}

export interface GuestItem {
  productId: string
  quantity: number
}
