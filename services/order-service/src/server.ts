import mongoose from 'mongoose'
import { z } from 'zod'
import { authEnvSchema, baseEnvSchema, createLogger, loadEnv } from '@amour/common'
import { createApp } from './app.js'
import { HttpCartClient, HttpStockClient } from './clients.js'
import { OrderModel } from './model.js'
import { MongoOrderRepository } from './mongoRepository.js'
import { DisabledPaymentProvider, StripePaymentProvider } from './payments.js'

const env = loadEnv(
  baseEnvSchema.extend(authEnvSchema.shape).extend({
    SERVICE_NAME: z.string().default('order-service'),
    MONGODB_URI: z.string().min(1),
    CART_SERVICE_URL: z.url(),
    PRODUCT_SERVICE_URL: z.url(),
    INTERNAL_API_KEY: z.string().min(16),
    PUBLIC_URL: z.url().default('http://localhost:8080'),
    /** VAT added to the product prices. Keep in sync with the web app's VITE_VAT_RATE. */
    VAT_RATE: z.coerce.number().min(0).max(1).default(0.01),
    /** Stripe secret key (sk_test_… for a demo). Empty = checkout answers 503 "not configured". */
    STRIPE_SECRET_KEY: z.string().optional(),
  }),
)
const logger = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL })

await mongoose.connect(env.MONGODB_URI)
await OrderModel.createIndexes()

const payments = env.STRIPE_SECRET_KEY
  ? new StripePaymentProvider(env.STRIPE_SECRET_KEY)
  : new DisabledPaymentProvider()
if (!payments.enabled) logger.warn('STRIPE_SECRET_KEY is not set: checkout is disabled')

const server = createApp({
  repo: new MongoOrderRepository(),
  carts: new HttpCartClient(env.CART_SERVICE_URL, env.JWT_SECRET),
  stock: new HttpStockClient(env.PRODUCT_SERVICE_URL, env.INTERNAL_API_KEY),
  payments,
  jwtSecret: env.JWT_SECRET,
  vatRate: env.VAT_RATE,
  publicUrl: env.PUBLIC_URL,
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
