import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import type { Logger } from 'pino'

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const badRequest = (message = 'Bad request', details?: unknown) =>
  new AppError(400, 'bad_request', message, details)
export const unauthorized = (message = 'Authentication required') =>
  new AppError(401, 'unauthorized', message)
export const forbidden = (message = 'Forbidden') =>
  new AppError(403, 'forbidden', message)
export const notFound = (message = 'Not found') => new AppError(404, 'not_found', message)
export const conflict = (message = 'Conflict') => new AppError(409, 'conflict', message)

export const notFoundHandler: RequestHandler = (_req, _res, next) =>
  next(notFound('Route not found'))

/** Final error middleware. Never leaks internals; unknown errors become a generic 500. */
export const errorHandler =
  (logger: Logger): ErrorRequestHandler =>
  (err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'validation_error',
          message: 'Invalid request',
          details: err.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
      })
      return
    }
    if (err instanceof AppError) {
      res
        .status(err.status)
        .json({ error: { code: err.code, message: err.message, details: err.details } })
      return
    }
    // body-parser and friends set a numeric `status` for client errors
    const status = typeof err?.status === 'number' && err.status < 500 ? err.status : 500
    if (status === 500) {
      ;(req.log ?? logger).error({ err }, 'unhandled error')
      res
        .status(500)
        .json({ error: { code: 'internal_error', message: 'Internal server error' } })
      return
    }
    res
      .status(status)
      .json({ error: { code: 'bad_request', message: 'Invalid request' } })
  }
