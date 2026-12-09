import { z } from 'zod'
import { authEnvSchema, baseEnvSchema, loadEnv } from '@amour/common'

const schema = baseEnvSchema.extend(authEnvSchema.shape).extend({
  SERVICE_NAME: z.string().default('user-service'),
  MONGODB_URI: z.string().min(1),
  RESET_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  PUBLIC_URL: z.url().default('http://localhost:8080'),
  NOTIFICATION_SERVICE_URL: z.url(),
  INTERNAL_API_KEY: z.string().min(16),
  ADMIN_EMAILS: z
    .string()
    .default('')
    .transform((s) =>
      s
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    ),
  ADMIN_SEED_EMAIL: z.string().optional(),
  ADMIN_SEED_USERNAME: z.string().optional(),
  ADMIN_SEED_PASSWORD: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => (v ? v === 'true' : undefined)),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(10),
})

export const loadConfig = () => loadEnv(schema)
export type Config = ReturnType<typeof loadConfig>
