import type { ErrorCode } from '@jotno/shared/errors'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { logger } from '../logger'

export class AppError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly code: ErrorCode,
    message?: string,
    public readonly extra: { field?: string; retryAfterSec?: number } = {},
  ) {
    super(message ?? code)
  }
}

export const notFound = (what = 'Not found') => new AppError(404, 'NOT_FOUND', what)
export const forbidden = (what = 'Forbidden') => new AppError(403, 'FORBIDDEN', what)
export const badRequest = (code: ErrorCode, message?: string, field?: string) =>
  new AppError(400, code, message, field ? { field } : {})
export const conflict = (code: ErrorCode, message?: string, field?: string) =>
  new AppError(409, code, message, field ? { field } : {})

export function errorBody(code: ErrorCode, message: string, extra: { field?: string; retryAfterSec?: number } = {}) {
  return { error: { code, message, ...extra } }
}

export function handleError(err: Error, c: Context) {
  if (err instanceof AppError) {
    if (err.extra.retryAfterSec) c.header('Retry-After', String(err.extra.retryAfterSec))
    return c.json(errorBody(err.code, err.message, err.extra), err.status)
  }
  // Hono HTTPException-like errors carry a status
  const status = (err as { status?: number }).status
  if (status === 404) return c.json(errorBody('NOT_FOUND', 'Not found'), 404)
  logger().error('unhandled error', { reqId: c.get('requestId' as never), name: err.name, msg: err.message })
  return c.json(errorBody('INTERNAL', 'Internal error'), 500)
}
