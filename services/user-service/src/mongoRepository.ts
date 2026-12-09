import { conflict } from '@amour/common'
import { UserModel } from './model.js'
import type { UserRepository } from './repository.js'
import type { NewUser, UserPatch, UserRecord } from './types.js'

type Row = Omit<UserRecord, '_id' | 'date' | 'isAdmin' | 'isBan'> & {
  _id: unknown
  date?: Date
  isAdmin?: boolean
  isBan?: boolean
}

const toRecord = (r: Row): UserRecord => ({
  _id: String(r._id),
  username: r.username ?? undefined,
  firstName: r.firstName ?? undefined,
  lastName: r.lastName ?? undefined,
  email: r.email,
  password: r.password ?? undefined,
  avatar: r.avatar ?? undefined,
  google:
    r.google && (r.google.id || r.google.name)
      ? { id: r.google.id, name: r.google.name }
      : undefined,
  isAdmin: r.isAdmin === true,
  isBan: r.isBan === true,
  date: (r.date ?? new Date(0)).toISOString(),
})

const guard = async <T>(op: () => Promise<T>): Promise<T> => {
  try {
    return await op()
  } catch (e) {
    if ((e as { code?: number }).code === 11000)
      throw conflict('Email or username already in use')
    throw e
  }
}

export class MongoUserRepository implements UserRepository {
  async findById(id: string) {
    const r = await UserModel.findById(id).lean<Row>()
    return r ? toRecord(r) : null
  }
  async findByEmail(email: string) {
    const r = await UserModel.findOne({ email }).lean<Row>()
    return r ? toRecord(r) : null
  }
  async findByUsername(username: string) {
    const r = await UserModel.findOne({ username }).lean<Row>()
    return r ? toRecord(r) : null
  }
  async findByGoogleId(googleId: string) {
    const r = await UserModel.findOne({ 'google.id': googleId }).lean<Row>()
    return r ? toRecord(r) : null
  }
  async create(user: NewUser) {
    const doc = await guard(() => UserModel.create(user))
    return toRecord(doc.toObject() as Row)
  }
  async update(id: string, patch: UserPatch) {
    const r = await guard(() =>
      UserModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { returnDocument: 'after', runValidators: true },
      ).lean<Row>(),
    )
    return r ? toRecord(r) : null
  }
  async delete(id: string) {
    return (await UserModel.findByIdAndDelete(id)) !== null
  }
}
