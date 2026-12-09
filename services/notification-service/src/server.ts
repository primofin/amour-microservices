import { z } from 'zod'
import { baseEnvSchema, createLogger, loadEnv } from '@amour/common'
import { createApp } from './app.js'
import { SmtpEmailChannel } from './channels.js'

const env = loadEnv(
  baseEnvSchema.extend({
    SERVICE_NAME: z.string().default('notification-service'),
    INTERNAL_API_KEY: z.string().min(16),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().default(587),
    SMTP_SECURE: z.stringbool().default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().min(3),
  }),
)
const logger = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL })

const email = new SmtpEmailChannel({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  user: env.SMTP_USER || undefined,
  pass: env.SMTP_PASS || undefined,
  from: env.MAIL_FROM,
})

const server = createApp({ email, internalApiKey: env.INTERNAL_API_KEY, logger }).listen(
  env.PORT,
  () => logger.info({ port: env.PORT }, 'listening'),
)
const shutdown = () => server.close(() => process.exit(0))
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
