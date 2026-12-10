import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import {
  errorHandler,
  healthRouter,
  notFoundHandler,
  requestLogging,
} from '@amour/common'
import { internalStockRoutes, productRoutes } from './routes.js'
import { ProductService } from './service.js'
import type { ProductRepository } from './repository.js'

export interface AppDeps {
  repo: ProductRepository
  jwtSecret: string
  /** Enables /internal/stock/* (used by order-service). */
  internalApiKey?: string | undefined
  logger: Logger
  isReady?: () => Promise<boolean> | boolean
}

export function createApp({
  repo,
  jwtSecret,
  internalApiKey,
  logger,
  isReady = () => true,
}: AppDeps) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', true)
  app.use(requestLogging(logger))
  app.use(helmet())
  app.use(healthRouter(isReady))
  app.use(express.json({ limit: '100kb' }))
  const service = new ProductService(repo)
  app.use('/api/v1/products', productRoutes(service, jwtSecret))
  if (internalApiKey)
    app.use('/internal/stock', internalStockRoutes(service, internalApiKey))
  app.use(notFoundHandler)
  app.use(errorHandler(logger))
  return app
}
