import { useEffect } from 'react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { cartApi } from '../api/cart'
import { productsApi } from '../api/products'
import type { CartLine, LineRef, ServerCart } from '../api/types'
import { countItems } from '../lib/cartLogic'
import { hasStockTable, skuFor } from '../lib/variants'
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
  add: (line: LineRef) => void
  setQuantity: (line: LineRef, quantity: number) => void
  remove: (line: LineRef) => void
}

/** One interface over both carts: the server cart for users, the local id+quantity cart (hydrated) for guests. */
export function useCartView(): CartView {
  const qc = useQueryClient()
  const { data: user, isLoading: meLoading } = useMe()
  const guest = useCartStore()
  const ids = [...new Set(guest.items.map((i) => i.productId))]

  const server = useQuery({ queryKey: CART_KEY, queryFn: cartApi.get, enabled: !!user })
  const hydrated = useQuery({
    queryKey: ['products', 'byIds', ids.join(',')],
    queryFn: () => productsApi.list({ ids, limit: 100 }),
    enabled: !user && !meLoading && ids.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })

  // Products deleted since they were added, and colours/sizes that no longer exist, disappear from the
  // guest cart instead of breaking it.
  useEffect(() => {
    if (!hydrated.data || hydrated.isPlaceholderData) return
    const found = new Map(hydrated.data.items.map((p) => [p._id, p]))
    const gone = ids.filter((id) => !found.has(id))
    if (gone.length > 0) guest.removeMany(gone)
    for (const item of guest.items) {
      const product = found.get(item.productId)
      if (!product) continue
      const valid = hasStockTable(product)
        ? skuFor(product, item.color, item.size) !== undefined
        : item.color === undefined && item.size === undefined
      if (!valid) guest.remove(item)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated.data, hydrated.isPlaceholderData])

  const onServerCart = (cart: ServerCart) => qc.setQueryData(CART_KEY, cart)
  const addMut = useMutation({
    mutationFn: (line: LineRef) => cartApi.add(line, 1),
    onSuccess: onServerCart,
  })
  const setMut = useMutation({
    mutationFn: (v: { line: LineRef; quantity: number }) =>
      cartApi.setQuantity(v.line, v.quantity),
    onSuccess: onServerCart,
  })
  const removeMut = useMutation({
    mutationFn: (line: LineRef) => cartApi.remove(line),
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
      add: (line) => addMut.mutate(line),
      setQuantity: (line, quantity) =>
        quantity <= 0 ? removeMut.mutate(line) : setMut.mutate({ line, quantity }),
      remove: (line) => removeMut.mutate(line),
    }
  }

  const byId = new Map((hydrated.data?.items ?? []).map((p) => [p._id, p]))
  const lines = guest.items.flatMap((i): CartLine[] => {
    const product = byId.get(i.productId)
    if (!product) return []
    const sku = skuFor(product, i.color, i.size)
    return [
      {
        product,
        quantity: i.quantity,
        ...(i.color !== undefined && { color: i.color }),
        ...(i.size !== undefined && { size: i.size }),
        stock: sku ? sku.stock : null,
      },
    ]
  })
  return {
    lines,
    totalQuantity: countItems(guest.items),
    subtotal: round2(lines.reduce((s, l) => s + l.product.price * l.quantity, 0)),
    isLoading: meLoading || (ids.length > 0 && hydrated.isLoading),
    error: hydrated.error,
    add: (line) => guest.add(line),
    setQuantity: (line, quantity) => guest.setQuantity(line, quantity),
    remove: (line) => guest.remove(line),
  }
}
