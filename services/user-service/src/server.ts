import mongoose from 'mongoose'
import { createLogger } from '@amour/common'
import { createApp } from './app.js'
import { loadConfig } from './config.js'
import { HttpGoogleClient } from './google.js'
import { HttpMailer } from './mailer.js'
import { UserModel } from './model.js'
import { MongoUserRepository } from './mongoRepository.js'

const env = loadConfig()
const logger = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL })

await mongoose.connect(env.MONGODB_URI)
await UserModel.createIndexes()

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? new HttpGoogleClient(
        env.GOOGLE_CLIENT_ID,
        env.GOOGLE_CLIENT_SECRET,
        `${env.PUBLIC_URL}/api/v1/auth/google/redirect`,
      )
    : undefined

const app = createApp({
  repo: new MongoUserRepository(),
  mailer: new HttpMailer(env.NOTIFICATION_SERVICE_URL, env.INTERNAL_API_KEY),
  google,
  logger,
  config: {
    jwtSecret: env.JWT_SECRET,
    jwtTtlSeconds: env.JWT_TTL_SECONDS,
    resetTtlSeconds: env.RESET_TOKEN_TTL_SECONDS,
    publicUrl: env.PUBLIC_URL,
    adminEmails: env.ADMIN_EMAILS,
    bcryptCost: env.BCRYPT_COST,
    secureCookies: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
  },
  isReady: () => mongoose.connection.readyState === 1,
})

const server = app.listen(env.PORT, () =>
  logger.info({ port: env.PORT, google: !!google }, 'listening'),
)
const shutdown = (signal: string) => {
  logger.info({ signal }, 'shutting down')
  server.close(async () => {
    await mongoose.disconnect()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
