import { describe, expect, it } from 'vitest'
import { routerOperations, specOperations } from '@amour/common/openapi'
import { productRoutes, wishlistRoutes } from '../src/routes.js'

describe('OpenAPI document matches the real routes', () => {
  it('documents exactly the endpoints this service serves under /products', () => {
    const real = routerOperations(
      productRoutes({} as never, 's'.repeat(40), {} as never),
      '/products',
    )
    expect(real.length).toBeGreaterThan(0)
    expect(specOperations(undefined, '/products')).toEqual(real)
  })

  it('documents exactly the endpoints this service serves under /wishlist', () => {
    const real = routerOperations(
      wishlistRoutes({} as never, 's'.repeat(40)),
      '/wishlist',
    )
    expect(real.length).toBeGreaterThan(0)
    expect(specOperations(undefined, '/wishlist')).toEqual(real)
  })
})
