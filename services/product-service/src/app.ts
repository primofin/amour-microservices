import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import {
  errorHandler,
  healthRouter,
  notFoundHandler,
  requestLogging,
} from '@amour/common'
import { internalStockRoutes, productRoutes, wishlistRoutes } from './routes.js'
import { ProductService } from './service.js'
import { ReviewService } from './reviewService.js'
import { InMemoryReviewRepository } from './reviewMemoryRepository.js'
import type { ProductRepository } from './repository.js'
import type { ReviewRepository } from './reviewRepository.js'
import { WishlistService } from './wishlistService.js'
import { InMemoryWishlistRepository } from './wishlistMemoryRepository.js'
import type { WishlistRepository } from './wishlistRepository.js'

export interface AppDeps {
  repo: ProductRepository
  reviewRepo?: ReviewRepository | undefined
  wishlistRepo?: WishlistRepository | undefined
  jwtSecret: string
  /** Enables /internal/stock/* (used by order-service). */
  internalApiKey?: string | undefined
  logger: Logger
  isReady?: () => Promise<boolean> | boolean
}

export function createApp({
  repo,
  reviewRepo = new InMemoryReviewRepository(),
  wishlistRepo = new InMemoryWishlistRepository(),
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
  const service = new ProductService(repo, reviewRepo, wishlistRepo)
  const reviews = new ReviewService(reviewRepo, repo)
  app.use('/api/v1/products', productRoutes(service, jwtSecret, reviews))
  app.use(
    '/api/v1/wishlist',
    wishlistRoutes(new WishlistService(wishlistRepo, repo), jwtSecret),
  )
  if (internalApiKey)
    app.use('/internal/stock', internalStockRoutes(service, internalApiKey))
  app.use(notFoundHandler)
  app.use(errorHandler(logger))
  return app
}
