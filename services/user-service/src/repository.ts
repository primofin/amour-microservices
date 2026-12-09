import type { NewUser, UserPatch, UserRecord } from './types.js'

/** create/update throw a 409 AppError on a unique-field clash (email, username, google id). */
export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>
  findByEmail(email: string): Promise<UserRecord | null>
  findByUsername(username: string): Promise<UserRecord | null>
  findByGoogleId(googleId: string): Promise<UserRecord | null>
  create(user: NewUser): Promise<UserRecord>
  update(id: string, patch: UserPatch): Promise<UserRecord | null>
  delete(id: string): Promise<boolean>
}
