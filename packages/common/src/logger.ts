import { randomUUID } from 'node:crypto'
import { pino, type Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import type { RequestHandler } from 'express'

export const REQUEST_ID_HEADER = 'x-request-id'

export function createLogger(opts: { service: string; level?: string }): Logger {
  return pino({
    level: opts.level ?? 'info',
    base: { service: opts.service },
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
    ],
  })
}

/** Reuses an incoming x-request-id (set by Traefik or a caller) or generates one; echoes it back. */
export function requestLogging(logger: Logger): RequestHandler {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = req.headers[REQUEST_ID_HEADER]
      const id = (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID()
      res.setHeader(REQUEST_ID_HEADER, id)
      return id
    },
    autoLogging: { ignore: (req) => req.url === '/healthz' || req.url === '/readyz' },
  })
}

/** The request-scoped logger (carries the request id), or the fallback outside a request. */
export function logFor(req: unknown, fallback: Logger): Logger {
  return (req as { log?: Logger }).log ?? fallback
}
