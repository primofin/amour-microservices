import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import {
  errorHandler,
  healthRouter,
  notFoundHandler,
  requestLogging,
} from '@amour/common'
import type { ProductClient } from './productClient.js'
import type { CartRepository } from './repository.js'
import { cartRoutes } from './routes.js'
import { CartService } from './service.js'

export interface AppDeps {
  repo: CartRepository
  products: ProductClient
  jwtSecret: string
  logger: Logger
  isReady?: () => Promise<boolean> | boolean
}

export function createApp({
  repo,
  products,
  jwtSecret,
  logger,
  isReady = () => true,
}: AppDeps) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', true)
  app.use(requestLogging(logger))
  app.use(helmet())
  app.use(healthRouter(isReady))
  app.use(express.json({ limit: '50kb' }))
  app.use('/api/v1/cart', cartRoutes(new CartService(repo, products), jwtSecret))
  app.use(notFoundHandler)
  app.use(errorHandler(logger))
  return app
}
