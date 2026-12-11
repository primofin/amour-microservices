import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { wishlistApi } from '../api/wishlist'
import { useMe } from './useAuth'

/** The signed-in user's saved products. Guests have no wishlist, so nothing is fetched for them. */
export function useWishlist() {
  const { data: user } = useMe()
  const query = useQuery({
    // keyed by user: signing out and in as someone else never shows the previous list
    queryKey: ['wishlist', user?._id],
    queryFn: wishlistApi.list,
    enabled: !!user,
  })
  const ids = useMemo(
    () => new Set(user ? (query.data?.items ?? []).map((p) => p._id) : []),
    [user, query.data],
  )
  return { ...query, data: user ? query.data : undefined, ids }
}

export function useToggleWishlist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ productId, saved }: { productId: string; saved: boolean }) =>
      saved ? wishlistApi.remove(productId) : wishlistApi.add(productId),
    onSettled: () => qc.invalidateQueries({ queryKey: ['wishlist'] }),
  })
}
