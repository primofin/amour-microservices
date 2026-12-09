export interface Product {
  _id: string
  name: string
  price: number
  images: string[]
  description?: string
  category: string
  variants?: string[]
  size: string | number
  date: string
}

export type ProductInput = Omit<Product, '_id' | 'date'>

export interface ProductFilter {
  category?: string
  q?: string
  variant?: string
  ids?: string[]
  page: number
  limit: number
}

export interface ProductPage {
  items: Product[]
  total: number
  page: number
  limit: number
}
