/** Identifies one cart line: a product, plus colour and size when the product has a stock table. */
export interface LineRef {
  productId: string
  color?: string
  size?: string
}

export interface CartItem extends LineRef {
  quantity: number
}

export interface SkuSummary {
  color?: string
  size: string
  stock: number
}

export interface ProductSummary {
  _id: string
  name: string
  price: number
  originalPrice?: number
  images: string[]
  category: string
  size?: string | number
  description?: string
  variants?: string[]
  colors?: { name: string; hex: string; images?: string[] }[]
  /** Stock per colour and size. Absent = no stock tracking. */
  skus?: SkuSummary[]
}

export interface PopulatedCart {
  items: {
    product: ProductSummary
    quantity: number
    color?: string
    size?: string
    /** Units available for this line's colour and size. null = not tracked. */
    stock: number | null
  }[]
  totalQuantity: number
  subtotal: number
}
