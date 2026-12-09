export interface UserRecord {
  _id: string
  username?: string
  firstName?: string
  lastName?: string
  email: string
  /** bcrypt hash. Absent for Google-only accounts. Never leaves the service. */
  password?: string
  avatar?: string
  google?: { id?: string; name?: string }
  isAdmin: boolean
  isBan: boolean
  date: string
}

export type NewUser = Omit<UserRecord, '_id' | 'date' | 'isAdmin' | 'isBan'> & {
  isAdmin?: boolean
}

export type UserPatch = Partial<
  Pick<
    UserRecord,
    'firstName' | 'lastName' | 'email' | 'password' | 'avatar' | 'google' | 'isAdmin'
  >
>

/** The only shape ever returned over HTTP. */
export interface UserDto {
  _id: string
  username?: string
  firstName?: string
  lastName?: string
  email: string
  avatar?: string
  google?: { name?: string }
  isAdmin: boolean
  isBan: boolean
  date: string
}

export const toDto = (u: UserRecord): UserDto => ({
  _id: u._id,
  username: u.username,
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  avatar: u.avatar,
  google: u.google?.name ? { name: u.google.name } : undefined,
  isAdmin: u.isAdmin,
  isBan: u.isBan,
  date: u.date,
})
