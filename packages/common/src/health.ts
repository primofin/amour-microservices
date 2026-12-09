import { Router } from 'express'

/** /healthz = process is up; /readyz = dependencies (e.g. Mongo) are reachable. */
export function healthRouter(isReady: () => Promise<boolean> | boolean): Router {
  const router = Router()
  router.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' })
  })
  router.get('/readyz', async (_req, res) => {
    try {
      if (await isReady()) {
        res.json({ status: 'ready' })
        return
      }
    } catch {
      /* fall through */
    }
    res.status(503).json({ status: 'not_ready' })
  })
  return router
}
