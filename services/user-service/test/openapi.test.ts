import { describe, expect, it } from 'vitest'
import { createLogger } from '@amour/common'
import { routerOperations, specOperations } from '@amour/common/openapi'
import { userRoutes } from '../src/routes.js'

describe('OpenAPI document matches the real routes', () => {
  const { auth, users } = userRoutes({
    service: {} as never,
    jwtSecret: 's'.repeat(40),
    jwtTtlSeconds: 60,
    publicUrl: 'http://localhost',
    secureCookies: false,
    logger: createLogger({ service: 'test', level: 'silent' }),
    // google enabled so its routes are registered the same way as in production
    google: {} as never,
  })

  it('documents exactly the endpoints this service serves under /auth', () => {
    const real = routerOperations(auth, '/auth')
    expect(real.length).toBeGreaterThan(0)
    expect(specOperations(undefined, '/auth')).toEqual(real)
  })

  it('documents exactly the endpoints this service serves under /users', () => {
    const real = routerOperations(users, '/users')
    expect(real.length).toBeGreaterThan(0)
    expect(specOperations(undefined, '/users')).toEqual(real)
  })
})
