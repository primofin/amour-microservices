import { describe, expect, it, vi } from 'vitest'
import {
  authenticate,
  extractToken,
  fetchJson,
  loadEnv,
  authEnvSchema,
  signAccessToken,
  signToken,
  verifyToken,
  requireAdmin,
  requireSelfOrAdmin,
  productQuerySchema,
  registerSchema,
  UpstreamError,
  requireInternalKey,
} from '../src/index.js'
import type { Request, Response } from 'express'

const secret = 'x'.repeat(32)

describe('tokens', () => {
  it('round-trips an access token', () => {
    const t = signAccessToken({ userId: 'u1', isAdmin: true }, secret, 60)
    expect(verifyToken(t, 'access', secret)).toEqual({ sub: 'u1', isAdmin: true })
  })
  it('rejects a reset token used as access token and vice versa', () => {
    const reset = signToken({ sub: 'u1' }, 'reset', secret, 60)
    const access = signAccessToken({ userId: 'u1', isAdmin: false }, secret, 60)
    expect(() => verifyToken(reset, 'access', secret)).toThrow()
    expect(() => verifyToken(access, 'reset', secret)).toThrow()
  })
  it('rejects expired and wrongly signed tokens', () => {
    const expired = signAccessToken({ userId: 'u1', isAdmin: false }, secret, -10)
    expect(() => verifyToken(expired, 'access', secret)).toThrow()
    const other = signAccessToken({ userId: 'u1', isAdmin: false }, 'y'.repeat(32), 60)
    expect(() => verifyToken(other, 'access', secret)).toThrow()
  })
})

describe('extractToken / middleware', () => {
  it('reads bearer header and cookie', () => {
    expect(extractToken({ authorization: 'Bearer abc' })).toBe('abc')
    expect(extractToken({ cookie: 'a=1; access_token=tok; b=2' })).toBe('tok')
    expect(extractToken({})).toBeUndefined()
  })
  const run = (
    mw: (q: Request, s: Response, n: (e?: unknown) => void) => void,
    req: object,
  ) => {
    const next = vi.fn()
    mw(req as Request, {} as Response, next)
    return next.mock.calls[0]?.[0] as { status?: number } | undefined
  }
  it('authenticate sets req.auth or 401s', () => {
    const t = signAccessToken({ userId: 'u1', isAdmin: false }, secret, 60)
    const req = { headers: { authorization: `Bearer ${t}` } } as Request
    expect(run(authenticate(secret), req)).toBeUndefined()
    expect(req.auth).toEqual({ userId: 'u1', isAdmin: false })
    expect(run(authenticate(secret), { headers: {} })?.status).toBe(401)
  })
  it('requireAdmin / requireSelfOrAdmin return 403', () => {
    expect(run(requireAdmin, { auth: { userId: 'u', isAdmin: false } })?.status).toBe(403)
    expect(run(requireAdmin, { auth: { userId: 'u', isAdmin: true } })).toBeUndefined()
    const self = requireSelfOrAdmin('id')
    expect(
      run(self, { auth: { userId: 'u', isAdmin: false }, params: { id: 'v' } })?.status,
    ).toBe(403)
    expect(
      run(self, { auth: { userId: 'u', isAdmin: false }, params: { id: 'u' } }),
    ).toBeUndefined()
    expect(
      run(self, { auth: { userId: 'a', isAdmin: true }, params: { id: 'u' } }),
    ).toBeUndefined()
  })
})

describe('loadEnv', () => {
  it('validates and applies defaults', () => {
    expect(loadEnv(authEnvSchema, { JWT_SECRET: secret }).JWT_TTL_SECONDS).toBe(3600)
    expect(() => loadEnv(authEnvSchema, { JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/)
  })
})

describe('fetchJson', () => {
  const res = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status })
  it('retries once on 5xx then succeeds', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(res(503, {}))
      .mockResolvedValueOnce(res(200, { ok: 1 }))
    await expect(fetchJson('http://x', { fetchImpl: f })).resolves.toEqual({ ok: 1 })
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('does not retry 4xx', async () => {
    const f = vi.fn().mockResolvedValue(res(404, { m: 'no' }))
    await expect(fetchJson('http://x', { fetchImpl: f })).rejects.toBeInstanceOf(
      UpstreamError,
    )
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('gives up after one retry on network error', async () => {
    const f = vi.fn().mockRejectedValue(new Error('boom'))
    await expect(fetchJson('http://x', { fetchImpl: f })).rejects.toThrow(/boom/)
    expect(f).toHaveBeenCalledTimes(2)
  })
})

describe('schemas', () => {
  it('register strips isAdmin/isBan', () => {
    const parsed = registerSchema.parse({
      username: 'someuser',
      email: 'A@B.io',
      password: 'longenough',
      isAdmin: true,
      isBan: false,
    })
    expect(parsed).not.toHaveProperty('isAdmin')
    expect(parsed).not.toHaveProperty('isBan')
    expect(parsed.email).toBe('a@b.io')
  })
  it('product query parses ids and paging defaults', () => {
    const q = productQuerySchema.parse({ ids: 'a'.repeat(24) + ',' + 'b'.repeat(24) })
    expect(q.ids).toHaveLength(2)
    expect(q.page).toBe(1)
    expect(() => productQuerySchema.parse({ ids: 'nope' })).toThrow()
  })
})

describe('requireInternalKey', () => {
  const call = (headers: object) => {
    const next = vi.fn()
    requireInternalKey('k'.repeat(20))({ headers } as Request, {} as Response, next)
    return next.mock.calls[0]?.[0] as { status?: number } | undefined
  }
  it('accepts only the exact key', () => {
    expect(call({ 'x-internal-api-key': 'k'.repeat(20) })).toBeUndefined()
    expect(call({ 'x-internal-api-key': 'nope' })?.status).toBe(401)
    expect(call({})?.status).toBe(401)
  })
})
