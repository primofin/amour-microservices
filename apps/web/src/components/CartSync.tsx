import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useMe } from '../hooks/useAuth'
import { mergeGuestCart } from '../lib/mergeGuestCart'
import { useCartStore } from '../state/cartStore'

/**
 * Whenever a user is signed in (password login, registration, Google redirect, or an existing session)
 * and a local guest cart exists, merge it into the server cart and clear the local copy.
 */
export default function CartSync() {
  const qc = useQueryClient()
  const { data: user } = useMe()
  const hasGuestItems = useCartStore((s) => s.items.length > 0)
  const running = useRef(false)

  useEffect(() => {
    if (!user || !hasGuestItems || running.current) return
    running.current = true
    mergeGuestCart(qc)
      .catch(() => {
        /* keep the local cart; it is retried on the next page load */
      })
      .finally(() => {
        running.current = false
      })
  }, [user, hasGuestItems, qc])

  return null
}
