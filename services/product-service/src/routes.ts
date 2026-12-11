import { Router } from 'express'
import { z } from 'zod'
import {
  authenticate,
  objectId,
  productInputSchema,
  productPatchSchema,
  productQuerySchema,
  requireAdmin,
  requireInternalKey,
  reviewInputSchema,
  reviewQuerySchema,
  stockRequestSchema,
} from '@amour/common'
import type { ProductService } from './service.js'
import type { ReviewService } from './reviewService.js'
import type { ProductInput, ProductPatch } from './types.js'

const idParams = z.object({ id: objectId })

const reviewParams = z.object({ id: objectId, reviewId: objectId })

export function productRoutes(
  service: ProductService,
  jwtSecret: string,
  reviews: ReviewService,
): Router {
  const router = Router()
  const admin = [authenticate(jwtSecret), requireAdmin]

  router.get('/', async (req, res) => {
    res.json(await service.list(productQuerySchema.parse(req.query)))
  })

  router.get('/:id', async (req, res) => {
    const { id } = idParams.parse(req.params)
    res.json(await service.get(id))
  })

  router.post('/', ...admin, async (req, res) => {
    const input = productInputSchema.parse(req.body) as ProductInput
    res.status(201).json(await service.create(input))
  })

  router.patch('/:id', ...admin, async (req, res) => {
    const { id } = idParams.parse(req.params)
    const patch = productPatchSchema.parse(req.body) as ProductPatch
    res.json(await service.update(id, patch))
  })

  router.delete('/:id', ...admin, async (req, res) => {
    const { id } = idParams.parse(req.params)
    await service.remove(id)
    res.status(204).end()
  })

  router.get('/:id/reviews', async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { page, limit } = reviewQuerySchema.parse(req.query)
    res.json(await reviews.list(id, page, limit))
  })

  // the author always comes from the JWT, never from the body
  router.put('/:id/reviews', authenticate(jwtSecret), async (req, res) => {
    const { id } = idParams.parse(req.params)
    const input = reviewInputSchema.parse(req.body)
    res.json(await reviews.save(id, req.auth!.userId, input))
  })

  router.delete('/:id/reviews/:reviewId', authenticate(jwtSecret), async (req, res) => {
    const { id, reviewId } = reviewParams.parse(req.params)
    await reviews.remove(id, reviewId, req.auth!)
    res.status(204).end()
  })

  return router
}

/** Service-to-service only: the gateway does not route /internal/*, and the shared key is required anyway. */
export function internalStockRoutes(
  service: ProductService,
  internalApiKey: string,
): Router {
  const router = Router()
  router.use(requireInternalKey(internalApiKey))
  router.post('/reserve', async (req, res) => {
    await service.reserveStock(stockRequestSchema.parse(req.body).items)
    res.status(204).end()
  })
  router.post('/release', async (req, res) => {
    await service.releaseStock(stockRequestSchema.parse(req.body).items)
    res.status(204).end()
  })
  router.post('/sold', async (req, res) => {
    await service.markSold(stockRequestSchema.parse(req.body).items)
    res.status(204).end()
  })
  return router
}
