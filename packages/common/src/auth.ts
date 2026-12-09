import { createHash, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import type { RequestHandler } from 'express'
import { forbidden, unauthorized } from './errors.js'

export type TokenPurpose = 'access' | 'reset'

export interface AuthUser {
  userId: string
  isAdmin: boolean
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthUser
  }
}

export const ACCESS_COOKIE = 'access_token'

/** Signs a token with a purpose claim so tokens of one kind can never be used as another. */
export function signToken(
  claims: { sub: string; isAdmin?: boolean },
  purpose: TokenPurpose,
  secret: string,
  expiresInSeconds: number,
): string {
  return jwt.sign(
    { sub: claims.sub, isAdmin: claims.isAdmin ?? false, purpose },
    secret,
    {
      expiresIn: expiresInSeconds,
      algorithm: 'HS256',
    },
  )
}

export function signAccessToken(
  user: AuthUser,
  secret: string,
  ttlSeconds: number,
): string {
  return signToken(
    { sub: user.userId, isAdmin: user.isAdmin },
    'access',
    secret,
    ttlSeconds,
  )
}

/** Verifies signature, expiry and purpose. Throws if any check fails. */
export function verifyToken(
  token: string,
  purpose: TokenPurpose,
  secret: string,
): { sub: string; isAdmin: boolean } {
  const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
  if (
    typeof payload === 'string' ||
    payload.purpose !== purpose ||
    typeof payload.sub !== 'string'
  ) {
    throw new Error('wrong token purpose')
  }
  return { sub: payload.sub, isAdmin: payload.isAdmin === true }
}

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx > -1 && part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim())
    }
  }
  return undefined
}

export function extractToken(headers: {
  authorization?: string
  cookie?: string
}): string | undefined {
  const auth = headers.authorization
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim() || undefined
  return readCookie(headers.cookie, ACCESS_COOKIE)
}

/** Every service verifies the JWT itself with the shared secret. */
export function authenticate(secret: string): RequestHandler {
  return (req, _res, next) => {
    const token = extractToken(req.headers)
    if (!token) return next(unauthorized())
    try {
      const { sub, isAdmin } = verifyToken(token, 'access', secret)
      req.auth = { userId: sub, isAdmin }
      next()
    } catch {
      next(unauthorized('Invalid or expired token'))
    }
  }
}

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(unauthorized())
  if (!req.auth.isAdmin) return next(forbidden('Admin access required'))
  next()
}

/** Allows the user named by req.params[param] or any admin. */
export const requireSelfOrAdmin =
  (param = 'id'): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth) return next(unauthorized())
    if (req.auth.isAdmin || req.auth.userId === req.params[param]) return next()
    next(forbidden())
  }

export const INTERNAL_KEY_HEADER = 'x-internal-api-key'

/** Guards service-to-service endpoints with a shared key (constant-time comparison). */
export function requireInternalKey(expected: string): RequestHandler {
  const want = createHash('sha256').update(expected).digest()
  return (req, _res, next) => {
    const got = req.headers[INTERNAL_KEY_HEADER]
    const value = Array.isArray(got) ? got[0] : got
    const have = createHash('sha256')
      .update(value ?? '')
      .digest()
    if (!value || !timingSafeEqual(want, have))
      return next(unauthorized('Invalid internal API key'))
    next()
  }
}
