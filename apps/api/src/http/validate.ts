import { zValidator } from '@hono/zod-validator'
import { ERROR_CODES, type ErrorCode } from '@jotno/shared/errors'
import type { ValidationTargets } from 'hono'
import type { ZodType } from 'zod'
import { AppError } from './errors'

/** zod validator that maps failures to `VALIDATION_FAILED` with the first failing field. */
export function v<T extends ZodType, Target extends keyof ValidationTargets>(target: Target, schema: T) {
  return zValidator(target, schema, (result) => {
    if (!result.success) {
      const issue = result.error.issues[0]
      const field = issue?.path.map(String).join('.') || undefined
      const msg = issue?.message ?? ''
      const code: ErrorCode = (ERROR_CODES as readonly string[]).includes(msg)
        ? (msg as ErrorCode)
        : 'VALIDATION_FAILED'
      throw new AppError(400, code, msg || 'Invalid input', field ? { field } : {})
    }
  })
}
