import { Router, type Response } from 'express'
import { z } from 'zod'
import {
  REQUEST_ID_HEADER,
  authenticate,
  checkoutSchema,
  objectId,
  orderQuerySchema,
} from '@amour/common'
import type { OrderService } from './service.js'
import type { Order } from './types.js'

/** The Stripe session id is internal and never sent to the browser. */
const pub = ({ stripeSessionId: _s, ...order }: Order) => order

const idParams = z.object({ id: objectId })
const rid = (res: Response) => {
  const v = res.getHeader(REQUEST_ID_HEADER)
  return typeof v === 'string' ? v : undefined
}

/** The user always comes from the verified JWT. Other people's orders look like missing orders (404). */
export function orderRoutes(service: OrderService, jwtSecret: string): Router {
  const router = Router()
  router.use(authenticate(jwtSecret))

  router.post('/', async (req, res) => {
    const { shipping } = checkoutSchema.parse(req.body)
    const { order, checkoutUrl } = await service.checkout(req.auth!, shipping, rid(res))
    res.status(201).json({ order: pub(order), checkoutUrl })
  })

  router.get('/', async (req, res) => {
    const page = await service.list(req.auth!, orderQuerySchema.parse(req.query))
    res.json({ ...page, items: page.items.map(pub) })
  })

  router.get('/:id', async (req, res) => {
    const { id } = idParams.parse(req.params)
    res.json(pub(await service.get(req.auth!, id)))
  })

  router.post('/:id/confirm', async (req, res) => {
    const { id } = idParams.parse(req.params)
    res.json(pub(await service.confirm(req.auth!, id, rid(res))))
  })

  router.post('/:id/cancel', async (req, res) => {
    const { id } = idParams.parse(req.params)
    res.json(pub(await service.cancel(req.auth!, id, rid(res))))
  })

  return router
}
