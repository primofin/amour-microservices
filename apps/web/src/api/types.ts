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
  images: string[]
  description?: string
  category: string
  variants?: string[]
  size: string | number
  date?: string
}

export type ProductInput = Omit<Product, '_id' | 'date'>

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
