import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { productsApi, type ProductQuery } from '../api/products'
import type { ProductInput, ProductPatch, ReviewInput } from '../api/types'

export const useProducts = (query: ProductQuery) =>
  useQuery({
    queryKey: ['products', 'list', query],
    queryFn: ({ signal }) => productsApi.list(query, signal),
    placeholderData: keepPreviousData,
  })

export const useProduct = (id: string | undefined) =>
  useQuery({
    queryKey: ['products', 'detail', id],
    queryFn: () => productsApi.get(id!),
    enabled: !!id,
    retry: false,
  })

export function useCreateProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ProductInput) => productsApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  })
}

export function useUpdateProduct(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: ProductPatch) => productsApi.update(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  })
}

export function useDeleteProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => productsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['cart'] }) // server prunes the deleted product from carts
    },
  })
}

export const useReviews = (productId: string, page: number) =>
  useQuery({
    queryKey: ['products', 'reviews', productId, page],
    queryFn: () => productsApi.reviews(productId, page),
    placeholderData: keepPreviousData,
  })

// a review changes the product's average rating too, so refresh every product query
export function useSaveReview(productId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ReviewInput) => productsApi.saveReview(productId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  })
}

export function useDeleteReview(productId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (reviewId: string) => productsApi.deleteReview(productId, reviewId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  })
}
