import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ordersApi } from '../api/orders'
import type { Shipping } from '../api/types'

const ORDERS_KEY = ['orders'] as const

export const useOrders = (all = false) =>
  useQuery({ queryKey: [...ORDERS_KEY, { all }], queryFn: () => ordersApi.list(all) })

/** Places the order, then sends the browser to Stripe's hosted payment page. */
export function useCheckout() {
  return useMutation({
    mutationFn: (shipping: Shipping) => ordersApi.checkout(shipping),
    onSuccess: ({ checkoutUrl }) => window.location.assign(checkoutUrl),
  })
}

/** Back from Stripe: asks the server to verify the payment. The server empties the bag when it is paid. */
export function useConfirmOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => ordersApi.confirm(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cart'] })
      void qc.invalidateQueries({ queryKey: ORDERS_KEY })
    },
  })
}

export function useCancelOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => ordersApi.cancel(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cart'] })
      void qc.invalidateQueries({ queryKey: ORDERS_KEY })
    },
  })
}
