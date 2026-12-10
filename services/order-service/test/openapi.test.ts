import { describe, expect, it } from 'vitest'
import { routerOperations, specOperations } from '@amour/common/openapi'
import { orderRoutes } from '../src/routes.js'

describe('OpenAPI document matches the real routes', () => {
  it('documents exactly the endpoints this service serves under /orders', () => {
    const real = routerOperations(orderRoutes({} as never, 's'.repeat(40)), '/orders')
    expect(real.length).toBeGreaterThan(0)
    expect(specOperations(undefined, '/orders')).toEqual(real)
  })
})
