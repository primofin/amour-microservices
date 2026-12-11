import mongoose from 'mongoose'
import { createLogger } from '@amour/common'
import { createApp } from './app.js'
import { loadConfig } from './config.js'
import { ProductModel } from './model.js'
import { MongoProductRepository } from './mongoRepository.js'
import { WishlistModel } from './wishlistModel.js'
import { MongoWishlistRepository } from './wishlistMongoRepository.js'
import { ReviewModel } from './reviewModel.js'
import { MongoReviewRepository } from './reviewMongoRepository.js'

const config = loadConfig()
const logger = createLogger({ service: config.SERVICE_NAME, level: config.LOG_LEVEL })

await mongoose.connect(config.MONGODB_URI)
await ProductModel.createIndexes()
await ReviewModel.createIndexes()
await WishlistModel.createIndexes()

const app = createApp({
  repo: new MongoProductRepository(),
  reviewRepo: new MongoReviewRepository(),
  wishlistRepo: new MongoWishlistRepository(),
  jwtSecret: config.JWT_SECRET,
  internalApiKey: config.INTERNAL_API_KEY,
  logger,
  isReady: () => mongoose.connection.readyState === 1,
})

const server = app.listen(config.PORT, () =>
  logger.info({ port: config.PORT }, 'listening'),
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
