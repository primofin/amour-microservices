import { useEffect } from 'react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { cartApi } from '../api/cart'
import { productsApi } from '../api/products'
import type { CartLine, ServerCart } from '../api/types'
import { countItems } from '../lib/cartLogic'
import { useCartStore } from '../state/cartStore'
import { useMe } from './useAuth'

const CART_KEY = ['cart'] as const
const round2 = (n: number) => Math.round(n * 100) / 100

/** Cheap: used by the header on every page. Guests never hit the network. */
export function useCartCount(): number {
  const { data: user } = useMe()
  const guestCount = useCartStore((s) => countItems(s.items))
  const server = useQuery({ queryKey: CART_KEY, queryFn: cartApi.get, enabled: !!user })
  return user ? (server.data?.totalQuantity ?? 0) : guestCount
}

export interface CartView {
  lines: CartLine[]
  totalQuantity: number
  subtotal: number
  isLoading: boolean
  error: unknown
  add: (productId: string) => void
  setQuantity: (productId: string, quantity: number) => void
  remove: (productId: string) => void
}

/** One interface over both carts: the server cart for users, the local id+quantity cart (hydrated) for guests. */
export function useCartView(): CartView {
  const qc = useQueryClient()
  const { data: user, isLoading: meLoading } = useMe()
  const guest = useCartStore()
  const ids = guest.items.map((i) => i.productId)

  const server = useQuery({ queryKey: CART_KEY, queryFn: cartApi.get, enabled: !!user })
  const hydrated = useQuery({
    queryKey: ['products', 'byIds', ids.join(',')],
    queryFn: () => productsApi.list({ ids, limit: 100 }),
    enabled: !user && !meLoading && ids.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })

  // products deleted since they were added disappear from the guest cart instead of breaking it
  useEffect(() => {
    if (!hydrated.data || hydrated.isPlaceholderData) return
    const found = new Set(hydrated.data.items.map((p) => p._id))
    const gone = ids.filter((id) => !found.has(id))
    if (gone.length > 0) guest.removeMany(gone)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated.data, hydrated.isPlaceholderData])

  const onServerCart = (cart: ServerCart) => qc.setQueryData(CART_KEY, cart)
  const addMut = useMutation({
    mutationFn: (id: string) => cartApi.add(id, 1),
    onSuccess: onServerCart,
  })
  const setMut = useMutation({
    mutationFn: (v: { id: string; quantity: number }) =>
      cartApi.setQuantity(v.id, v.quantity),
    onSuccess: onServerCart,
  })
  const removeMut = useMutation({
    mutationFn: (id: string) => cartApi.remove(id),
    onSuccess: onServerCart,
  })

  if (user) {
    const cart = server.data
    return {
      lines: cart?.items ?? [],
      totalQuantity: cart?.totalQuantity ?? 0,
      subtotal: cart?.subtotal ?? 0,
      isLoading: server.isLoading,
      error: server.error ?? addMut.error ?? setMut.error ?? removeMut.error,
      add: (id) => addMut.mutate(id),
      setQuantity: (id, quantity) =>
        quantity <= 0 ? removeMut.mutate(id) : setMut.mutate({ id, quantity }),
      remove: (id) => removeMut.mutate(id),
    }
  }

  const byId = new Map((hydrated.data?.items ?? []).map((p) => [p._id, p]))
  const lines = guest.items.flatMap((i) => {
    const product = byId.get(i.productId)
    return product ? [{ product, quantity: i.quantity }] : []
  })
  return {
    lines,
    totalQuantity: countItems(guest.items),
    subtotal: round2(lines.reduce((s, l) => s + l.product.price * l.quantity, 0)),
    isLoading: meLoading || (ids.length > 0 && hydrated.isLoading),
    error: hydrated.error,
    add: (id) => guest.add(id),
    setQuantity: (id, quantity) => guest.setQuantity(id, quantity),
    remove: (id) => guest.remove(id),
  }
}
