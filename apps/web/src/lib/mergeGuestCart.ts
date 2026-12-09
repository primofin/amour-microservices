import type { QueryClient } from '@tanstack/react-query'
import { cartApi } from '../api/cart'
import { useCartStore } from '../state/cartStore'

/**
 * Sends the guest cart to the server (POST /cart/merge), puts the result in the query cache and clears
 * the local copy. If the request fails the local cart is kept so nothing is lost.
 */
export async function mergeGuestCart(qc: QueryClient): Promise<boolean> {
  const { items, clear } = useCartStore.getState()
  if (items.length === 0) return false
  const cart = await cartApi.merge(items)
  qc.setQueryData(['cart'], cart)
  clear()
  return true
}
