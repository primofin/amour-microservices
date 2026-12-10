export interface CartItem {
  productId: string
  quantity: number
}

export interface ProductSummary {
  _id: string
  name: string
  price: number
  originalPrice?: number
  images: string[]
  category: string
  size: string | number
  description?: string
  variants?: string[]
}

export interface PopulatedCart {
  items: { product: ProductSummary; quantity: number }[]
  totalQuantity: number
  subtotal: number
}
