/** Error codes shared by API and web. The web maps each code to a translated message. */
export const ERROR_CODES = [
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'CSRF_FAILED',
  'RATE_LIMITED',
  'LOCKED_OUT',
  'PASSWORD_CHANGE_REQUIRED',
  'INVALID_CREDENTIALS',
  'PHONE_TAKEN',
  'PHONE_INVALID',
  'PASSWORD_TOO_WEAK',
  'PASSWORD_SAME_AS_PHONE',
  'WRONG_PASSWORD',
  'TOKEN_INVALID',
  'TOKEN_EXPIRED',
  'CODE_INVALID',
  'CODE_EXPIRED',
  'FAMILY_DISABLED',
  'MEMBER_LIMIT',
  'STORAGE_LIMIT',
  'DOCUMENT_LIMIT',
  'AI_UPLOAD_LIMIT',
  'AI_QUESTION_LIMIT',
  'ALREADY_IN_FAMILY',
  'OWNER_CANNOT_LEAVE',
  'FILE_TOO_LARGE',
  'FILE_TYPE',
  'TOO_MANY_PAGES',
  'TRXID_INVALID',
  'TRXID_DUPLICATE',
  'AI_NOT_CONFIGURED',
  'ANSWER_IN_PROGRESS',
  'INTERNAL',
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export type ApiErrorBody = { error: { code: ErrorCode; message: string; field?: string; retryAfterSec?: number } }

export function isApiErrorBody(v: unknown): v is ApiErrorBody {
  return (
    typeof v === 'object' &&
    v !== null &&
    'error' in v &&
    typeof (v as { error: unknown }).error === 'object' &&
    (v as { error: { code?: unknown } }).error !== null &&
    typeof (v as { error: { code?: unknown } }).error.code === 'string'
  )
}
