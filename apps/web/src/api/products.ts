import { http } from './http'
import type {
  Product,
  ProductInput,
  ProductPage,
  ProductPatch,
  ProductSort,
  ReviewInput,
  ReviewPage,
} from './types'

export interface ProductQuery {
  category?: string
  q?: string
  variant?: string
  ids?: string[]
  sort?: ProductSort
  page?: number
  limit?: number
}

export const productsApi = {
  list: (query: ProductQuery = {}, signal?: AbortSignal) => {
    const p = new URLSearchParams()
    if (query.category) p.set('category', query.category)
    if (query.q) p.set('q', query.q)
    if (query.variant) p.set('variant', query.variant)
    if (query.ids?.length) p.set('ids', query.ids.join(','))
    if (query.sort) p.set('sort', query.sort)
    if (query.page) p.set('page', String(query.page))
    if (query.limit) p.set('limit', String(query.limit))
    const qs = p.toString()
    return http<ProductPage>(`/products${qs ? `?${qs}` : ''}`, { signal })
  },
  get: (id: string) => http<Product>(`/products/${id}`),
  create: (input: ProductInput) =>
    http<Product>('/products', { method: 'POST', body: input }),
  update: (id: string, patch: ProductPatch) =>
    http<Product>(`/products/${id}`, { method: 'PATCH', body: patch }),
  remove: (id: string) => http<void>(`/products/${id}`, { method: 'DELETE' }),
  reviews: (id: string, page = 1, limit = 5) =>
    http<ReviewPage>(`/products/${id}/reviews?page=${page}&limit=${limit}`),
  saveReview: (id: string, input: ReviewInput) =>
    http<unknown>(`/products/${id}/reviews`, { method: 'PUT', body: input }),
  deleteReview: (id: string, reviewId: string) =>
    http<void>(`/products/${id}/reviews/${reviewId}`, { method: 'DELETE' }),
}
