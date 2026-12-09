import { http } from './http'
import type { User } from './types'

export const authApi = {
  me: () => http<{ user: User }>('/auth/me'),
  login: (identifier: string, password: string) =>
    http<{ user: User }>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    }),
  register: (input: {
    username: string
    email: string
    password: string
    firstName?: string
    lastName?: string
  }) => http<{ user: User }>('/auth/register', { method: 'POST', body: input }),
  logout: () => http<void>('/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    http<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),
  resetPassword: (token: string, password: string) =>
    http<{ message: string }>(`/auth/reset-password/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: { password },
    }),
}

export const usersApi = {
  update: (
    id: string,
    patch: { email?: string; firstName?: string; lastName?: string },
  ) => http<{ user: User }>(`/users/${id}`, { method: 'PATCH', body: patch }),
  changePassword: (id: string, oldPassword: string, newPassword: string) =>
    http<void>(`/users/${id}/password`, {
      method: 'PATCH',
      body: { oldPassword, newPassword },
    }),
}
