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

/** One line of an internal stock request. */
export interface StockLine {
  productId: string
  color?: string | undefined
  size?: string | undefined
  quantity: number
}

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
  /** Single size for products without a stock table. */
  size?: string | number
  colors?: Color[]
  /** Stock per colour and size. Absent = no stock tracking. */
  skus?: Sku[]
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

export interface Review {
  _id: string
  productId: string
  userId: string
  authorName: string
  /** Whole stars, 1-5. */
  rating: number
  comment: string
  date: string
}

export interface ReviewInput {
  rating: number
  comment: string
  authorName: string
}

export interface ReviewStats {
  count: number
  /** null when there are no reviews. */
  average: number | null
  /** Reviews per star: index 0 = 1 star ... index 4 = 5 stars. */
  distribution: number[]
}

export interface ReviewPage extends ReviewStats {
  items: Review[]
  total: number
  page: number
  limit: number
}
