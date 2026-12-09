import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { Logger } from 'pino'
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  signAccessToken,
  signToken,
  unauthorized,
  verifyToken,
} from '@amour/common'
import type { Mailer } from './mailer.js'
import type { GoogleProfile } from './google.js'
import type { UserRepository } from './repository.js'
import { toDto, type UserDto, type UserPatch, type UserRecord } from './types.js'

export interface ServiceConfig {
  jwtSecret: string
  jwtTtlSeconds: number
  resetTtlSeconds: number
  publicUrl: string
  adminEmails: string[]
  bcryptCost: number
}

export interface Session {
  user: UserDto
  token: string
}

export const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, a password reset link has been sent.'
const INVALID_CREDENTIALS = 'Invalid username/email or password'
const INVALID_RESET = 'This password reset link is invalid or has expired'

export class UserService {
  private readonly dummyHash: string

  constructor(
    private readonly repo: UserRepository,
    private readonly mailer: Mailer,
    private readonly cfg: ServiceConfig,
    private readonly logger: Logger,
  ) {
    // compared against when the user does not exist, so timing does not reveal account existence
    this.dummyHash = bcrypt.hashSync('not-a-real-password', cfg.bcryptCost)
  }

  private session(user: UserRecord): Session {
    const token = signAccessToken(
      { userId: user._id, isAdmin: user.isAdmin },
      this.cfg.jwtSecret,
      this.cfg.jwtTtlSeconds,
    )
    return { user: toDto(user), token }
  }

  /** Role flags are never read from input: new password accounts are never admins. */
  async register(input: {
    username: string
    email: string
    password: string
    firstName?: string
    lastName?: string
  }): Promise<Session> {
    if (await this.repo.findByEmail(input.email)) throw conflict('Email already exists')
    if (await this.repo.findByUsername(input.username))
      throw conflict('Username already exists')
    const user = await this.repo.create({
      username: input.username,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      password: await bcrypt.hash(input.password, this.cfg.bcryptCost),
    })
    return this.session(user)
  }

  async login(identifier: string, password: string): Promise<Session> {
    const id = identifier.trim()
    const user = id.includes('@')
      ? await this.repo.findByEmail(id.toLowerCase())
      : await this.repo.findByUsername(id)
    const ok = await bcrypt.compare(password, user?.password ?? this.dummyHash)
    if (!user || !user.password || !ok) throw unauthorized(INVALID_CREDENTIALS)
    if (user.isBan) throw forbidden('This account has been disabled')
    return this.session(user)
  }

  async me(userId: string): Promise<UserDto> {
    const user = await this.repo.findById(userId)
    if (!user || user.isBan) throw unauthorized('Account not available')
    return toDto(user)
  }

  async get(id: string): Promise<UserDto> {
    const user = await this.repo.findById(id)
    if (!user) throw notFound('User not found')
    return toDto(user)
  }

  async updateProfile(
    id: string,
    patch: { email?: string; firstName?: string; lastName?: string },
  ): Promise<UserDto> {
    if (patch.email) {
      const other = await this.repo.findByEmail(patch.email)
      if (other && other._id !== id) throw conflict('Email already exists')
    }
    const clean: UserPatch = {}
    if (patch.email !== undefined) clean.email = patch.email
    if (patch.firstName !== undefined) clean.firstName = patch.firstName
    if (patch.lastName !== undefined) clean.lastName = patch.lastName
    const user = await this.repo.update(id, clean)
    if (!user) throw notFound('User not found')
    return toDto(user)
  }

  async changePassword(
    id: string,
    oldPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.repo.findById(id)
    if (!user) throw notFound('User not found')
    if (!user.password)
      throw badRequest('This account signs in with Google and has no password')
    if (!(await bcrypt.compare(oldPassword, user.password))) {
      throw badRequest('The old password you have entered is incorrect')
    }
    await this.repo.update(id, {
      password: await bcrypt.hash(newPassword, this.cfg.bcryptCost),
    })
  }

  async remove(id: string): Promise<void> {
    if (!(await this.repo.delete(id))) throw notFound('User not found')
  }

  // The reset token is signed with a secret that includes the current password hash,
  // so it stops verifying as soon as the password changes (single use).
  private resetSecret(passwordHash: string) {
    return `${this.cfg.jwtSecret}:reset:${passwordHash}`
  }

  /** Always resolves with the same message, whether or not the email exists. */
  async forgotPassword(email: string, requestId?: string): Promise<string> {
    const user = await this.repo.findByEmail(email)
    if (user?.password) {
      const token = signToken(
        { sub: user._id },
        'reset',
        this.resetSecret(user.password),
        this.cfg.resetTtlSeconds,
      )
      const link = `${this.cfg.publicUrl}/auth/reset-password/${token}`
      try {
        await this.mailer.send(
          {
            to: user.email,
            subject: 'Reset your AMOUR password',
            html: `<p>Click the link below to reset your password. It expires in ${Math.round(this.cfg.resetTtlSeconds / 60)} minutes and works once.</p><p><a href="${link}">${link}</a></p>`,
            text: `Reset your password: ${link}`,
          },
          requestId,
        )
      } catch (err) {
        this.logger.error({ err }, 'failed to send password reset email')
      }
    }
    return FORGOT_PASSWORD_MESSAGE
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const claims = jwt.decode(token)
    const sub = typeof claims === 'object' && claims ? claims.sub : undefined
    if (typeof sub !== 'string') throw badRequest(INVALID_RESET)
    const user = await this.repo.findById(sub).catch(() => null)
    if (!user?.password) throw badRequest(INVALID_RESET)
    try {
      verifyToken(token, 'reset', this.resetSecret(user.password))
    } catch {
      throw badRequest(INVALID_RESET)
    }
    await this.repo.update(user._id, {
      password: await bcrypt.hash(newPassword, this.cfg.bcryptCost),
    })
  }

  async loginWithGoogle(profile: GoogleProfile): Promise<Session> {
    if (!profile.emailVerified)
      throw badRequest('Your Google email address is not verified')
    let user = await this.repo.findByGoogleId(profile.id)
    if (!user) {
      const byEmail = await this.repo.findByEmail(profile.email)
      if (byEmail) {
        user =
          (await this.repo.update(byEmail._id, {
            google: { id: profile.id, name: profile.name },
            avatar: byEmail.avatar ?? profile.picture,
          })) ?? byEmail
      } else {
        user = await this.repo.create({
          email: profile.email,
          firstName: profile.givenName,
          lastName: profile.familyName,
          avatar: profile.picture,
          google: { id: profile.id, name: profile.name },
          // ADMIN_EMAILS replaces the hard-coded personal addresses of the legacy app (D5)
          isAdmin: this.cfg.adminEmails.includes(profile.email),
        })
      }
    }
    if (user.isBan) throw forbidden('This account has been disabled')
    return this.session(user)
  }
}
