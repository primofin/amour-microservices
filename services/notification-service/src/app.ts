import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import {
  errorHandler,
  healthRouter,
  internalEmailSchema,
  logFor,
  notFoundHandler,
  requestLogging,
  requireInternalKey,
} from '@amour/common'
import type { EmailChannel } from './channels.js'

export interface AppDeps {
  email: EmailChannel
  internalApiKey: string
  logger: Logger
}

export function createApp({ email, internalApiKey, logger }: AppDeps) {
  const app = express()
  app.disable('x-powered-by')
  app.use(requestLogging(logger))
  app.use(helmet())
  app.use(healthRouter(() => email.isReady()))
  app.use(express.json({ limit: '200kb' }))

  // Internal only: Traefik does not route /internal/*, and the key is required regardless.
  app.post('/internal/email', requireInternalKey(internalApiKey), async (req, res) => {
    const message = internalEmailSchema.parse(req.body)
    await email.send(message)
    logFor(req, logger).info({ subject: message.subject }, 'email sent')
    res.status(202).json({ status: 'queued' })
  })

  app.use(notFoundHandler)
  app.use(errorHandler(logger))
  return app
}
