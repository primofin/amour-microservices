import { beforeEach, describe, expect, it } from 'vitest'
import { createLogger, signAccessToken } from '@amour/common'
import { InMemoryUserRepository } from '../src/memoryRepository.js'
import { FORGOT_PASSWORD_MESSAGE, UserService } from '../src/service.js'
import { FakeMailer, config, newUser, secret } from './helpers.js'

describe('UserService (in-memory repository)', () => {
  let repo: InMemoryUserRepository
  let mailer: FakeMailer
  let service: UserService

  beforeEach(() => {
    repo = new InMemoryUserRepository()
    mailer = new FakeMailer()
    service = new UserService(
      repo,
      mailer,
      config,
      createLogger({ service: 't', level: 'silent' }),
    )
  })

  it('registers a non-admin, hashes the password and never exposes it', async () => {
    const { user } = await service.register(newUser())
    expect(user).not.toHaveProperty('password')
    expect(user.isAdmin).toBe(false)
    expect((await repo.findById(user._id))?.password).toMatch(/^\$2[aby]\$/)
  })

  it('rejects duplicate email and username', async () => {
    await service.register(newUser())
    await expect(
      service.register({ ...newUser(), username: 'another_name' }),
    ).rejects.toMatchObject({ status: 409 })
    await expect(
      service.register({ ...newUser(), email: 'other@example.com' }),
    ).rejects.toMatchObject({ status: 409 })
  })

  it('logs in by username or email with the same generic failure for every bad case', async () => {
    await service.register(newUser())
    expect(
      (await service.login('user_a_name', 'correct horse battery')).token,
    ).toBeTruthy()
    expect(
      (await service.login('A@Example.com', 'correct horse battery')).token,
    ).toBeTruthy()
    const unknown = await service.login('nobody_here', 'x').catch((e) => e)
    const wrong = await service.login('user_a_name', 'wrong').catch((e) => e)
    expect(unknown.status).toBe(401)
    expect(wrong.status).toBe(401)
    expect(unknown.message).toBe(wrong.message)
  })

  it('forgot-password answers identically for known and unknown emails; mails only the known one', async () => {
    await service.register(newUser())
    expect(await service.forgotPassword('a@example.com')).toBe(FORGOT_PASSWORD_MESSAGE)
    expect(await service.forgotPassword('ghost@example.com')).toBe(
      FORGOT_PASSWORD_MESSAGE,
    )
    expect(mailer.sent).toHaveLength(1)
  })

  it('forgot-password still answers normally when the mail service is down', async () => {
    await service.register(newUser())
    mailer.fail = true
    expect(await service.forgotPassword('a@example.com')).toBe(FORGOT_PASSWORD_MESSAGE)
  })

  it('a reset token works once, then is dead (D4)', async () => {
    await service.register(newUser())
    await service.forgotPassword('a@example.com')
    const token = mailer.lastToken()
    await service.resetPassword(token, 'brand new password')
    await expect(service.resetPassword(token, 'another password!')).rejects.toMatchObject(
      { status: 400 },
    )
    await expect(
      service.login('user_a_name', 'correct horse battery'),
    ).rejects.toMatchObject({ status: 401 })
    expect((await service.login('user_a_name', 'brand new password')).token).toBeTruthy()
  })

  it('a login token cannot be used as a reset token (D4)', async () => {
    const { user } = await service.register(newUser())
    const loginToken = signAccessToken({ userId: user._id, isAdmin: false }, secret, 60)
    await expect(
      service.resetPassword(loginToken, 'hijacked password'),
    ).rejects.toMatchObject({ status: 400 })
    expect(
      (await service.login('user_a_name', 'correct horse battery')).token,
    ).toBeTruthy()
  })

  it('garbage reset tokens are rejected', async () => {
    await expect(
      service.resetPassword('not.a.jwt', 'whatever long'),
    ).rejects.toMatchObject({ status: 400 })
  })

  it('changes password only with the right old password', async () => {
    const { user } = await service.register(newUser())
    await expect(
      service.changePassword(user._id, 'wrong', 'new password 1'),
    ).rejects.toMatchObject({ status: 400 })
    await service.changePassword(user._id, 'correct horse battery', 'new password 1')
    expect((await service.login('user_a_name', 'new password 1')).token).toBeTruthy()
  })

  it('google: unverified email rejected; admin only via ADMIN_EMAILS; existing account is linked (D5, D17)', async () => {
    const base = { id: 'g1', emailVerified: true, name: 'N' }
    await expect(
      service.loginWithGoogle({ ...base, email: 'x@example.com', emailVerified: false }),
    ).rejects.toMatchObject({
      status: 400,
    })
    expect(
      (await service.loginWithGoogle({ ...base, email: 'plain@example.com' })).user
        .isAdmin,
    ).toBe(false)
    expect(
      (await service.loginWithGoogle({ ...base, id: 'g2', email: 'boss@example.com' }))
        .user.isAdmin,
    ).toBe(true)
    // hard-coded legacy address gets nothing special
    expect(
      (
        await service.loginWithGoogle({
          ...base,
          id: 'g3',
          email: 'vynguyen9699@gmail.com',
        })
      ).user.isAdmin,
    ).toBe(false)
    const local = await service.register(newUser('linked'))
    const viaGoogle = await service.loginWithGoogle({
      ...base,
      id: 'g4',
      email: 'linked@example.com',
    })
    expect(viaGoogle.user._id).toBe(local.user._id)
  })

  it('google-only accounts have no password to change or reset', async () => {
    const { user } = await service.loginWithGoogle({
      id: 'g9',
      email: 'goog@example.com',
      emailVerified: true,
    })
    await expect(
      service.changePassword(user._id, 'a', 'b long password'),
    ).rejects.toMatchObject({ status: 400 })
    await service.forgotPassword('goog@example.com')
    expect(mailer.sent).toHaveLength(0)
  })
})
