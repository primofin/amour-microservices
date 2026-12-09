import mongoose from 'mongoose'
import { z } from 'zod'
import { authEnvSchema, baseEnvSchema, createLogger, loadEnv } from '@amour/common'
import { createApp } from './app.js'
import { ensureIndexes } from './model.js'
import { MongoCartRepository } from './mongoRepository.js'
import { HttpProductClient } from './productClient.js'

const env = loadEnv(
  baseEnvSchema.extend(authEnvSchema.shape).extend({
    SERVICE_NAME: z.string().default('cart-service'),
    MONGODB_URI: z.string().min(1),
    PRODUCT_SERVICE_URL: z.url(),
    CART_TTL_DAYS: z.coerce.number().int().positive().default(90),
  }),
)
const logger = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL })

await mongoose.connect(env.MONGODB_URI)
await ensureIndexes(env.CART_TTL_DAYS)

const server = createApp({
  repo: new MongoCartRepository(),
  products: new HttpProductClient(env.PRODUCT_SERVICE_URL),
  jwtSecret: env.JWT_SECRET,
  logger,
  isReady: () => mongoose.connection.readyState === 1,
}).listen(env.PORT, () => logger.info({ port: env.PORT }, 'listening'))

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
