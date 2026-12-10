import { Router, type Response } from 'express'
import { z } from 'zod'
import {
  REQUEST_ID_HEADER,
  addCartItemSchema,
  authenticate,
  cartLineQuerySchema,
  mergeCartSchema,
  objectId,
  setCartItemSchema,
} from '@amour/common'
import type { CartService } from './service.js'

const itemParams = z.object({ productId: objectId })
const rid = (res: Response) => {
  const v = res.getHeader(REQUEST_ID_HEADER)
  return typeof v === 'string' ? v : undefined
}

/** The user id always comes from the verified JWT, never from the URL or body. */
export function cartRoutes(service: CartService, jwtSecret: string): Router {
  const router = Router()
  router.use(authenticate(jwtSecret))

  router.get('/', async (req, res) => {
    res.json(await service.get(req.auth!.userId, rid(res)))
  })

  router.post('/items', async (req, res) => {
    const { productId, quantity, color, size } = addCartItemSchema.parse(req.body)
    res.status(201).json(
      await service.addItem(req.auth!.userId, productId, quantity, rid(res), {
        color,
        size,
      }),
    )
  })

  router.patch('/items/:productId', async (req, res) => {
    const { productId } = itemParams.parse(req.params)
    const { quantity } = setCartItemSchema.parse(req.body)
    const variant = cartLineQuerySchema.parse(req.query)
    res.json(
      await service.setItem(req.auth!.userId, productId, quantity, rid(res), variant),
    )
  })

  router.delete('/items/:productId', async (req, res) => {
    const { productId } = itemParams.parse(req.params)
    const variant = cartLineQuerySchema.parse(req.query)
    res.json(await service.removeItem(req.auth!.userId, productId, rid(res), variant))
  })

  router.post('/merge', async (req, res) => {
    const { items } = mergeCartSchema.parse(req.body)
    res.json(await service.merge(req.auth!.userId, items, rid(res)))
  })

  router.delete('/', async (req, res) => {
    await service.clear(req.auth!.userId)
    res.status(204).end()
  })

  return router
}
