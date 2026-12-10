import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import {
  errorHandler,
  healthRouter,
  notFoundHandler,
  requestLogging,
} from '@amour/common'
import type { CartClient, StockClient } from './clients.js'
import type { PaymentProvider } from './payments.js'
import type { OrderRepository } from './repository.js'
import { orderRoutes } from './routes.js'
import { OrderService, type OrderServiceOptions } from './service.js'

export interface AppDeps extends OrderServiceOptions {
  repo: OrderRepository
  carts: CartClient
  stock: StockClient
  payments: PaymentProvider
  jwtSecret: string
  logger: Logger
  isReady?: () => Promise<boolean> | boolean
}

export function createApp({
  repo,
  carts,
  stock,
  payments,
  jwtSecret,
  logger,
  vatRate,
  publicUrl,
  isReady = () => true,
}: AppDeps) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', true)
  app.use(requestLogging(logger))
  app.use(helmet())
  app.use(healthRouter(isReady))
  app.use(express.json({ limit: '20kb' }))
  const service = new OrderService(repo, carts, stock, payments, logger, {
    vatRate,
    publicUrl,
  })
  app.use('/api/v1/orders', orderRoutes(service, jwtSecret))
  app.use(notFoundHandler)
  app.use(errorHandler(logger))
  return app
}
