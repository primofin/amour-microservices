export interface Product {
  _id: string
  name: string
  price: number
  originalPrice?: number
  rating?: number
  sold: number
  images: string[]
  description?: string
  category: string
  variants?: string[]
  size: string | number
  date: string
}

export type ProductInput = Omit<Product, '_id' | 'date' | 'sold'> & { sold?: number }
/** `originalPrice: null` removes the discount. */
export type ProductPatch = Partial<Omit<ProductInput, 'originalPrice'>> & {
  originalPrice?: number | null
}
export type ProductSort = 'newest' | 'sold' | 'priceAsc' | 'priceDesc'

export interface ProductFilter {
  category?: string
  q?: string
  variant?: string
  ids?: string[]
  sort?: ProductSort
  page: number
  limit: number
}

export interface ProductPage {
  items: Product[]
  total: number
  page: number
  limit: number
}
