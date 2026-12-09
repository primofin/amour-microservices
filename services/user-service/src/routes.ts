import { randomBytes, timingSafeEqual } from 'node:crypto'
import { Router, type Response } from 'express'
import { z } from 'zod'
import {
  ACCESS_COOKIE,
  authenticate,
  changePasswordSchema,
  forbidden,
  forgotPasswordSchema,
  loginSchema,
  objectId,
  registerSchema,
  requireSelfOrAdmin,
  resetPasswordSchema,
  updateProfileSchema,
  AppError,
  logFor,
  REQUEST_ID_HEADER,
} from '@amour/common'
import type { GoogleClient } from './google.js'
import type { Logger } from 'pino'
import type { Session, UserService } from './service.js'

export interface RouteDeps {
  service: UserService
  jwtSecret: string
  jwtTtlSeconds: number
  publicUrl: string
  secureCookies: boolean
  google?: GoogleClient
  logger: Logger
}

const idParams = z.object({ id: objectId })
const STATE_COOKIE = 'oauth_state'
const GOOGLE_PATH = '/api/v1/auth/google'

export function userRoutes(deps: RouteDeps): { auth: Router; users: Router } {
  const { service, jwtSecret, jwtTtlSeconds, secureCookies, google, publicUrl, logger } =
    deps
  const auth = Router()
  const users = Router()
  const requireAuth = authenticate(jwtSecret)

  const cookieBase = { httpOnly: true, sameSite: 'lax', secure: secureCookies } as const
  const setSession = (res: Response, session: Session) =>
    res.cookie(ACCESS_COOKIE, session.token, {
      ...cookieBase,
      path: '/',
      maxAge: jwtTtlSeconds * 1000,
    })
  const clearSession = (res: Response) =>
    res.clearCookie(ACCESS_COOKIE, { ...cookieBase, path: '/' })
  const reqId = (req: { headers: Record<string, unknown> }) => {
    const v = req.headers[REQUEST_ID_HEADER]
    return typeof v === 'string' ? v : undefined
  }

  // --- /auth ---
  auth.post('/register', async (req, res) => {
    // zod strips unknown keys, so isAdmin / isBan in the body are ignored
    const session = await service.register(registerSchema.parse(req.body))
    setSession(res, session)
    res.status(201).json({ user: session.user })
  })

  auth.post('/login', async (req, res) => {
    const { identifier, password } = loginSchema.parse(req.body)
    const session = await service.login(identifier, password)
    setSession(res, session)
    res.json({ user: session.user })
  })

  auth.post('/logout', (_req, res) => {
    clearSession(res)
    res.status(204).end()
  })

  auth.get('/me', requireAuth, async (req, res) => {
    try {
      res.json({ user: await service.me(req.auth!.userId) })
    } catch (e) {
      clearSession(res)
      throw e
    }
  })

  auth.post('/forgot-password', async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body)
    res.json({ message: await service.forgotPassword(email, reqId(req)) })
  })

  auth.post('/reset-password/:token', async (req, res) => {
    const { password } = resetPasswordSchema.parse(req.body)
    await service.resetPassword(String(req.params.token), password)
    res.json({ message: 'Your password has been updated' })
  })

  auth.get('/google', (_req, res) => {
    if (!google)
      throw new AppError(501, 'not_configured', 'Google sign-in is not configured')
    const state = randomBytes(16).toString('hex')
    res.cookie(STATE_COOKIE, state, {
      ...cookieBase,
      path: GOOGLE_PATH,
      maxAge: 10 * 60 * 1000,
    })
    res.redirect(google.authUrl(state))
  })

  auth.get('/google/redirect', async (req, res) => {
    if (!google)
      throw new AppError(501, 'not_configured', 'Google sign-in is not configured')
    const cookies = req.headers.cookie ?? ''
    const expected = /(?:^|;\s*)oauth_state=([^;]+)/.exec(cookies)?.[1] ?? ''
    const got = typeof req.query.state === 'string' ? req.query.state : ''
    const a = Buffer.from(expected)
    const b = Buffer.from(got)
    res.clearCookie(STATE_COOKIE, { ...cookieBase, path: GOOGLE_PATH })
    if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new AppError(400, 'bad_state', 'Invalid OAuth state')
    }
    const code = typeof req.query.code === 'string' ? req.query.code : undefined
    if (!code) throw new AppError(400, 'bad_request', 'Missing authorization code')
    try {
      const session = await service.loginWithGoogle(await google.fetchProfile(code))
      setSession(res, session)
      res.redirect(publicUrl)
    } catch (e) {
      if (e instanceof AppError) throw e
      logFor(req, logger).error({ err: e }, 'google sign-in failed')
      throw new AppError(502, 'upstream_error', 'Google sign-in failed')
    }
  })

  // --- /users ---
  users.use(requireAuth)

  users.get('/:id', requireSelfOrAdmin(), async (req, res) => {
    res.json({ user: await service.get(idParams.parse(req.params).id) })
  })

  users.patch('/:id', requireSelfOrAdmin(), async (req, res) => {
    const { id } = idParams.parse(req.params)
    // roles, password and google fields are not part of this schema
    res.json({
      user: await service.updateProfile(id, updateProfileSchema.parse(req.body)),
    })
  })

  users.delete('/:id', requireSelfOrAdmin(), async (req, res) => {
    const { id } = idParams.parse(req.params)
    await service.remove(id)
    if (id === req.auth!.userId) clearSession(res)
    res.status(204).end()
  })

  // The old password is required, so only the account owner may do this (admins cannot).
  users.patch('/:id/password', async (req, res) => {
    const { id } = idParams.parse(req.params)
    if (id !== req.auth!.userId) throw forbidden()
    const { oldPassword, newPassword } = changePasswordSchema.parse(req.body)
    await service.changePassword(id, oldPassword, newPassword)
    res.status(204).end()
  })

  return { auth, users }
}
