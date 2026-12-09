import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../api/auth'
import { isStatus } from '../api/http'
import type { User } from '../api/types'

export const ME_KEY = ['me'] as const

/** The signed-in user, or null for a guest. A 401 is a normal answer here, not an error. */
export function useMe() {
  return useQuery<User | null>({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return (await authApi.me()).user
      } catch (e) {
        if (isStatus(e, 401)) return null
        throw e
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { identifier: string; password: string }) =>
      authApi.login(v.identifier, v.password),
    onSuccess: ({ user }) => qc.setQueryData(ME_KEY, user),
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: ({ user }) => qc.setQueryData(ME_KEY, user),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      qc.setQueryData(ME_KEY, null)
      qc.removeQueries({ queryKey: ['cart'] })
    },
  })
}
