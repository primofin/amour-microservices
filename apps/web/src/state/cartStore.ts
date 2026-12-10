import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GuestItem, LineRef } from '../api/types'
import { addItem, removeItem, setQuantity } from '../lib/cartLogic'

export const CART_STORAGE_KEY = 'amour-cart'
const LEGACY_KEY = 'itemsInCartLocal'

/** The old app stored whole Product objects under `itemsInCartLocal`; keep only ids and quantities. */
export function migrateLegacyCart(storage: Storage = localStorage): void {
  try {
    if (storage.getItem(CART_STORAGE_KEY)) return
    const raw = storage.getItem(LEGACY_KEY)
    if (!raw) return
    const old = JSON.parse(raw) as { product?: { _id?: unknown }; quantity?: unknown }[]
    const items: GuestItem[] = old.flatMap((i) =>
      typeof i?.product?._id === 'string' &&
      Number.isInteger(i.quantity) &&
      (i.quantity as number) > 0
        ? [{ productId: i.product._id, quantity: Math.min(i.quantity as number, 99) }]
        : [],
    )
    storage.setItem(CART_STORAGE_KEY, JSON.stringify({ state: { items }, version: 0 }))
    storage.removeItem(LEGACY_KEY)
  } catch {
    /* corrupt legacy data: ignore */
  }
}

interface CartState {
  /** Guest cart: ids, colour/size and quantities only. Prices and details are fetched when displayed. */
  items: GuestItem[]
  add: (line: string | LineRef, quantity?: number) => void
  setQuantity: (line: string | LineRef, quantity: number) => void
  remove: (line: string | LineRef) => void
  removeMany: (productIds: string[]) => void
  clear: () => void
}

migrateLegacyCart()

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (line, quantity = 1) =>
        set((s) => ({ items: addItem(s.items, line, quantity) })),
      setQuantity: (line, quantity) =>
        set((s) => ({ items: setQuantity(s.items, line, quantity) })),
      remove: (line) => set((s) => ({ items: removeItem(s.items, line) })),
      removeMany: (ids) =>
        set((s) => ({ items: s.items.filter((i) => !ids.includes(i.productId)) })),
      clear: () => set({ items: [] }),
    }),
    { name: CART_STORAGE_KEY, partialize: (s) => ({ items: s.items }) },
  ),
)
