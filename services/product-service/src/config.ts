import { z } from 'zod'
import { authEnvSchema, baseEnvSchema, loadEnv } from '@amour/common'

const schema = baseEnvSchema.extend(authEnvSchema.shape).extend({
  SERVICE_NAME: z.string().default('product-service'),
  MONGODB_URI: z.string().min(1),
  /** Shared with order-service for /internal/stock/*. */
  INTERNAL_API_KEY: z.string().min(16),
})

export const loadConfig = () => loadEnv(schema)
export type Config = ReturnType<typeof loadConfig>
