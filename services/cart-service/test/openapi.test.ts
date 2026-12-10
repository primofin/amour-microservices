import { describe, expect, it } from 'vitest'
import { routerOperations, specOperations } from '@amour/common/openapi'
import { cartRoutes } from '../src/routes.js'

describe('OpenAPI document matches the real routes', () => {
  it('documents exactly the endpoints this service serves under /cart', () => {
    const real = routerOperations(cartRoutes({} as never, 's'.repeat(40)), '/cart')
    expect(real.length).toBeGreaterThan(0)
    expect(specOperations(undefined, '/cart')).toEqual(real)
  })
})
