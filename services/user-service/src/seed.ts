import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { loadConfig } from './config.js'
import { UserModel } from './model.js'

/** Admins come from the environment only: ADMIN_EMAILS get promoted, ADMIN_SEED_* creates one. */
const env = loadConfig()
await mongoose.connect(env.MONGODB_URI)
await UserModel.createIndexes()

if (env.ADMIN_EMAILS.length > 0) {
  const res = await UserModel.updateMany(
    { email: { $in: env.ADMIN_EMAILS } },
    { $set: { isAdmin: true } },
  )
  console.log(`promoted ${res.modifiedCount} existing user(s) from ADMIN_EMAILS`) // eslint-disable-line no-console
}

const {
  ADMIN_SEED_EMAIL: email,
  ADMIN_SEED_USERNAME: username,
  ADMIN_SEED_PASSWORD: password,
} = env
if (email && username && password) {
  const exists = await UserModel.exists({
    $or: [{ email: email.toLowerCase() }, { username }],
  })
  if (exists) {
    await UserModel.updateOne({ email: email.toLowerCase() }, { $set: { isAdmin: true } })
    console.log(`admin ${email} already exists`) // eslint-disable-line no-console
  } else {
    await UserModel.create({
      email,
      username,
      password: await bcrypt.hash(password, env.BCRYPT_COST),
      isAdmin: true,
    })
    console.log(`created admin ${email}`) // eslint-disable-line no-console
  }
}
await mongoose.disconnect()
