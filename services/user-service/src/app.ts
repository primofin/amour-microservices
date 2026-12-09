import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import {
  errorHandler,
  healthRouter,
  notFoundHandler,
  requestLogging,
} from '@amour/common'
import type { GoogleClient } from './google.js'
import type { Mailer } from './mailer.js'
import type { UserRepository } from './repository.js'
import { userRoutes } from './routes.js'
import { UserService, type ServiceConfig } from './service.js'

export interface AppDeps {
  repo: UserRepository
  mailer: Mailer
  config: ServiceConfig & { secureCookies: boolean }
  logger: Logger
  google?: GoogleClient
  isReady?: () => Promise<boolean> | boolean
}

export function createApp({
  repo,
  mailer,
  config,
  logger,
  google,
  isReady = () => true,
}: AppDeps) {
  const service = new UserService(repo, mailer, config, logger)
  const { auth, users } = userRoutes({
    service,
    jwtSecret: config.jwtSecret,
    jwtTtlSeconds: config.jwtTtlSeconds,
    publicUrl: config.publicUrl,
    secureCookies: config.secureCookies,
    google,
    logger,
  })

  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', true)
  app.use(requestLogging(logger))
  app.use(helmet())
  app.use(healthRouter(isReady))
  app.use(express.json({ limit: '50kb' }))
  app.use('/api/v1/auth', auth)
  app.use('/api/v1/users', users)
  app.use(notFoundHandler)
  app.use(errorHandler(logger))
  return app
}
