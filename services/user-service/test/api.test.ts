import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createLogger, signAccessToken, signToken } from '@amour/common'
import { createApp } from '../src/app.js'
import { UserModel } from '../src/model.js'
import { MongoUserRepository } from '../src/mongoRepository.js'
import { FakeGoogle, FakeMailer, config, newUser, secret } from './helpers.js'

let mongod: MongoMemoryServer
let app: ReturnType<typeof createApp>
const mailer = new FakeMailer()
const google = new FakeGoogle()

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('user_test'))
  await UserModel.createIndexes()
  app = createApp({
    repo: new MongoUserRepository(),
    mailer,
    google,
    config,
    logger: createLogger({ service: 'test', level: 'silent' }),
  })
})
afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})
beforeEach(async () => {
  await UserModel.deleteMany({})
  mailer.sent = []
  mailer.fail = false
})

const register = async (n = 'a', extra: object = {}) => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ ...newUser(n), ...extra })
  return {
    res,
    id: res.body.user?._id as string,
    cookie: res.headers['set-cookie'] as unknown as string[],
  }
}
const asAdmin = async () => {
  const { id } = await register('admin')
  await UserModel.updateOne({ _id: id }, { isAdmin: true })
  return signAccessToken({ userId: id, isAdmin: true }, secret, 300)
}

describe('security: registration (D1, D3)', () => {
  it('ignores isAdmin and isBan from the request body', async () => {
    const { res, id } = await register('evil', { isAdmin: true, isBan: true })
    expect(res.status).toBe(201)
    expect(res.body.user.isAdmin).toBe(false)
    expect(res.body.user.isBan).toBe(false)
    const row = await UserModel.findById(id).lean()
    expect(row?.isAdmin).toBe(false)
    expect(row?.isBan).toBe(false)
  })

  it('never returns the password hash from register, login, me or get', async () => {
    const { res, id, cookie } = await register()
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'a@example.com', password: newUser().password })
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookie)
    const get = await request(app).get(`/api/v1/users/${id}`).set('Cookie', cookie)
    for (const r of [res, login, me, get]) {
      expect(JSON.stringify(r.body)).not.toMatch(/password|\$2[aby]\$/i)
    }
  })

  it('sets an httpOnly, SameSite=Lax cookie', async () => {
    const { cookie } = await register()
    expect(cookie[0]).toMatch(/access_token=/)
    expect(cookie[0]).toMatch(/HttpOnly/i)
    expect(cookie[0]).toMatch(/SameSite=Lax/i)
  })

  it('validates input with 400', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ username: 'x', email: 'bad', password: '1' })
      .expect(400)
  })
})

describe('security: authorization on /users/:id (D2)', () => {
  it('requires authentication', async () => {
    const { id } = await register()
    await request(app).get(`/api/v1/users/${id}`).expect(401)
    await request(app).patch(`/api/v1/users/${id}`).send({ firstName: 'Zed' }).expect(401)
    await request(app).delete(`/api/v1/users/${id}`).expect(401)
  })

  it("a user cannot read, change, delete or change the password of another user's account", async () => {
    const a = await register('a')
    const b = await register('b')
    await request(app).get(`/api/v1/users/${b.id}`).set('Cookie', a.cookie).expect(403)
    await request(app)
      .patch(`/api/v1/users/${b.id}`)
      .set('Cookie', a.cookie)
      .send({ firstName: 'Hax' })
      .expect(403)
    await request(app).delete(`/api/v1/users/${b.id}`).set('Cookie', a.cookie).expect(403)
    await request(app)
      .patch(`/api/v1/users/${b.id}/password`)
      .set('Cookie', a.cookie)
      .send({ oldPassword: newUser('b').password, newPassword: 'attacker password' })
      .expect(403)
    expect(await UserModel.exists({ _id: b.id })).toBeTruthy()
  })

  it('a user can read and update themself but not escalate privileges', async () => {
    const { id, cookie } = await register()
    await request(app).get(`/api/v1/users/${id}`).set('Cookie', cookie).expect(200)
    const res = await request(app)
      .patch(`/api/v1/users/${id}`)
      .set('Cookie', cookie)
      .send({ firstName: 'Renamed', isAdmin: true, password: 'sneaky password' })
      .expect(200)
    expect(res.body.user.firstName).toBe('Renamed')
    expect(res.body.user.isAdmin).toBe(false)
    const row = await UserModel.findById(id).lean()
    expect(row?.isAdmin).toBe(false)
    expect(row?.password).not.toBe('sneaky password')
  })

  it('an admin can read and delete another user; unknown id gives 404', async () => {
    const admin = await asAdmin()
    const { id } = await register('victim')
    await request(app)
      .get(`/api/v1/users/${id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200)
    await request(app)
      .delete(`/api/v1/users/${id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(204)
    await request(app)
      .get(`/api/v1/users/${id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(404)
  })

  it('rejects duplicate email on profile update with 409', async () => {
    await register('a')
    const b = await register('b')
    await request(app)
      .patch(`/api/v1/users/${b.id}`)
      .set('Cookie', b.cookie)
      .send({ email: 'a@example.com' })
      .expect(409)
  })

  it('changes the password with the old one, and rejects a wrong old one', async () => {
    const { id, cookie } = await register()
    await request(app)
      .patch(`/api/v1/users/${id}/password`)
      .set('Cookie', cookie)
      .send({ oldPassword: 'nope nope', newPassword: 'fresh password 1' })
      .expect(400)
    await request(app)
      .patch(`/api/v1/users/${id}/password`)
      .set('Cookie', cookie)
      .send({ oldPassword: newUser().password, newPassword: 'fresh password 1' })
      .expect(204)
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'a@example.com', password: 'fresh password 1' })
      .expect(200)
  })
})

describe('auth: login, me, logout', () => {
  it('gives the same 401 for unknown user and wrong password (D11)', async () => {
    await register()
    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'ghost_user', password: 'whatever' })
    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'user_a_name', password: 'whatever' })
    expect(unknown.status).toBe(401)
    expect(wrong.status).toBe(401)
    expect(unknown.body).toEqual(wrong.body)
  })

  it('blocks banned users from logging in', async () => {
    const { id } = await register()
    await UserModel.updateOne({ _id: id }, { isBan: true })
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'user_a_name', password: newUser().password })
      .expect(403)
  })

  it('/me needs a valid access token and logout clears the cookie', async () => {
    const { cookie } = await register()
    await request(app).get('/api/v1/auth/me').expect(401)
    await request(app).get('/api/v1/auth/me').set('Cookie', cookie).expect(200)
    const out = await request(app).post('/api/v1/auth/logout')
    expect(out.status).toBe(204)
    expect(String(out.headers['set-cookie'])).toMatch(/access_token=;/)
  })
})

describe('security: password reset (D4)', () => {
  it('gives the same answer for existing and unknown emails and mails only the real one', async () => {
    await register()
    const known = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@example.com' })
    const unknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'ghost@example.com' })
    expect(known.status).toBe(200)
    expect(unknown.status).toBe(200)
    expect(known.body).toEqual(unknown.body)
    expect(mailer.sent).toHaveLength(1)
    expect(mailer.sent[0]?.to).toBe('a@example.com')
  })

  it('a reset token cannot be reused', async () => {
    await register()
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@example.com' })
    const token = mailer.lastToken()
    await request(app)
      .post(`/api/v1/auth/reset-password/${token}`)
      .send({ password: 'first new password' })
      .expect(200)
    await request(app)
      .post(`/api/v1/auth/reset-password/${token}`)
      .send({ password: 'second new password' })
      .expect(400)
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'a@example.com', password: 'first new password' })
      .expect(200)
  })

  it('a login token is rejected as a reset token', async () => {
    const { id, cookie } = await register()
    const loginToken = /access_token=([^;]+)/.exec(cookie[0] ?? '')?.[1]
    await request(app)
      .post(`/api/v1/auth/reset-password/${loginToken}`)
      .send({ password: 'hijack password' })
      .expect(400)
    const forged = signAccessToken({ userId: id, isAdmin: false }, secret, 60)
    await request(app)
      .post(`/api/v1/auth/reset-password/${forged}`)
      .send({ password: 'hijack password' })
      .expect(400)
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'a@example.com', password: newUser().password })
      .expect(200)
  })

  it('a reset token is rejected as an access token', async () => {
    const { id } = await register()
    const reset = signToken({ sub: id }, 'reset', secret, 60)
    await request(app)
      .get(`/api/v1/users/${id}`)
      .set('Authorization', `Bearer ${reset}`)
      .expect(401)
  })

  it('an expired reset token is rejected', async () => {
    await register()
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@example.com' })
    const user = await UserModel.findOne({ email: 'a@example.com' }).lean()
    const expired = signToken(
      { sub: String(user?._id) },
      'reset',
      `${secret}:reset:${user?.password}`,
      -5,
    )
    await request(app)
      .post(`/api/v1/auth/reset-password/${expired}`)
      .send({ password: 'too late password' })
      .expect(400)
  })

  it('still answers 200 when the notification service fails', async () => {
    await register()
    mailer.fail = true
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@example.com' })
      .expect(200)
  })
})

describe('google sign-in (D5)', () => {
  const start = async () => {
    const res = await request(app).get('/api/v1/auth/google').expect(302)
    const state = new URL(res.headers.location as string).searchParams.get('state')!
    return { state, cookie: res.headers['set-cookie'] as unknown as string[] }
  }

  it('rejects a callback with a missing or wrong state', async () => {
    const { cookie } = await start()
    await request(app)
      .get('/api/v1/auth/google/redirect?code=abc&state=wrong')
      .set('Cookie', cookie)
      .expect(400)
    await request(app).get('/api/v1/auth/google/redirect?code=abc').expect(400)
  })

  it('creates a normal user, sets the session cookie and redirects to PUBLIC_URL', async () => {
    const { state, cookie } = await start()
    google.profile = {
      id: 'g-1',
      email: 'new@example.com',
      emailVerified: true,
      givenName: 'New',
    }
    const res = await request(app)
      .get(`/api/v1/auth/google/redirect?code=abc&state=${state}`)
      .set('Cookie', cookie)
      .expect(302)
    expect(res.headers.location).toBe(config.publicUrl)
    expect(String(res.headers['set-cookie'])).toMatch(/access_token=/)
    expect((await UserModel.findOne({ email: 'new@example.com' }).lean())?.isAdmin).toBe(
      false,
    )
  })

  it('grants admin only to an ADMIN_EMAILS address, never to the legacy hard-coded ones', async () => {
    const run = async (email: string, id: string) => {
      const { state, cookie } = await start()
      google.profile = { id, email, emailVerified: true }
      await request(app)
        .get(`/api/v1/auth/google/redirect?code=abc&state=${state}`)
        .set('Cookie', cookie)
        .expect(302)
      return (await UserModel.findOne({ email }).lean())?.isAdmin
    }
    expect(await run('boss@example.com', 'g-boss')).toBe(true)
    expect(await run('vynguyen9699@gmail.com', 'g-legacy')).toBe(false)
  })

  it('rejects an unverified Google email', async () => {
    const { state, cookie } = await start()
    google.profile = { id: 'g-x', email: 'unv@example.com', emailVerified: false }
    await request(app)
      .get(`/api/v1/auth/google/redirect?code=abc&state=${state}`)
      .set('Cookie', cookie)
      .expect(400)
    expect(await UserModel.exists({ email: 'unv@example.com' })).toBeNull()
  })
})

describe('health', () => {
  it('serves /healthz and /readyz', async () => {
    await request(app).get('/healthz').expect(200)
    await request(app).get('/readyz').expect(200)
  })
})
