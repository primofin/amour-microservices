import { randomBytes } from 'node:crypto'
import { conflict } from '@amour/common'
import type { UserRepository } from './repository.js'
import type { NewUser, UserPatch, UserRecord } from './types.js'

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, UserRecord>()

  private clash(candidate: Partial<UserRecord>, exceptId?: string): boolean {
    return [...this.users.values()].some(
      (u) =>
        u._id !== exceptId &&
        ((candidate.email && u.email === candidate.email) ||
          (candidate.username && u.username === candidate.username) ||
          (candidate.google?.id && u.google?.id === candidate.google.id)),
    )
  }
  private find(pred: (u: UserRecord) => boolean) {
    return [...this.users.values()].find(pred) ?? null
  }

  async findById(id: string) {
    return this.users.get(id) ?? null
  }
  async findByEmail(email: string) {
    return this.find((u) => u.email === email)
  }
  async findByUsername(username: string) {
    return this.find((u) => u.username === username)
  }
  async findByGoogleId(googleId: string) {
    return this.find((u) => u.google?.id === googleId)
  }
  async create(user: NewUser) {
    if (this.clash(user)) throw conflict('Email or username already in use')
    const record: UserRecord = {
      ...user,
      _id: randomBytes(12).toString('hex'),
      isAdmin: user.isAdmin ?? false,
      isBan: false,
      date: new Date().toISOString(),
    }
    this.users.set(record._id, record)
    return record
  }
  async update(id: string, patch: UserPatch) {
    const current = this.users.get(id)
    if (!current) return null
    if (this.clash(patch, id)) throw conflict('Email or username already in use')
    const next = { ...current, ...patch }
    this.users.set(id, next)
    return next
  }
  async delete(id: string) {
    return this.users.delete(id)
  }
}
