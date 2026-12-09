import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useMe } from '../hooks/useAuth'

/** UI-only guard (the services enforce the real rules). `admin` additionally requires the admin flag. */
export default function RequireAuth({
  admin = false,
  children,
}: {
  admin?: boolean
  children: ReactNode
}) {
  const { data: user, isLoading } = useMe()
  const location = useLocation()
  if (isLoading) return <p role="status">Loading…</p>
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  if (admin && !user.isAdmin) return <Navigate to="/" replace />
  return <>{children}</>
}
