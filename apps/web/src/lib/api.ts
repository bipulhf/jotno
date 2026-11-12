import { type ErrorCode, isApiErrorBody } from '@jotno/shared/errors'
import { trackApi } from './analytics'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode | 'NETWORK',
    message: string,
    public readonly field?: string,
    public readonly retryAfterSec?: number,
  ) {
    super(message)
  }
}

type Opts = { signal?: AbortSignal; headers?: Record<string, string> }

async function request<T>(method: string, path: string, body?: unknown, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json', ...opts.headers }
  if (method !== 'GET') headers['x-jotno'] = '1'
  let payload: BodyInit | undefined
  if (body instanceof Blob || body instanceof ArrayBuffer || body instanceof Uint8Array) {
    payload = body as BodyInit
  } else if (body !== undefined) {
    headers['content-type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let res: Response
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      headers,
      body: payload ?? null,
      credentials: 'same-origin',
      signal: opts.signal ?? null,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'NETWORK', 'Network error')
  }
  const text = await res.text()
  const data: unknown = text ? JSON.parse(text) : null
  if (!res.ok) {
    if (isApiErrorBody(data)) {
      const { code, message, field, retryAfterSec } = data.error
      const err = new ApiError(res.status, code, message, field, retryAfterSec)
      onApiError?.(err)
      throw err
    }
    throw new ApiError(res.status, 'INTERNAL', `HTTP ${res.status}`)
  }
  // 202 = a step was accepted but the action is not done yet (e.g. sign-up waiting for the SMS code)
  if (res.status !== 202) trackApi(method, path)
  return data as T
}

/** Global hook (set by the app shell) for 401 / forced password change redirects. */
let onApiError: ((e: ApiError) => void) | null = null
export function setApiErrorHandler(fn: ((e: ApiError) => void) | null): void {
  onApiError = fn
}

export const api = {
  get: <T>(path: string, opts?: Opts) => request<T>('GET', path, undefined, opts),
  post: <T>(path: string, body?: unknown, opts?: Opts) => request<T>('POST', path, body ?? {}, opts),
  patch: <T>(path: string, body?: unknown, opts?: Opts) => request<T>('PATCH', path, body ?? {}, opts),
  put: <T>(path: string, body?: unknown, opts?: Opts) => request<T>('PUT', path, body, opts),
  delete: <T>(path: string, opts?: Opts) => request<T>('DELETE', path, undefined, opts),
}

/** Translate an error into user copy. */
export function errorMessage(e: unknown, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (e instanceof ApiError) {
    if (e.code === 'LOCKED_OUT')
      return t('errors.LOCKED_OUT', { minutes: Math.max(1, Math.ceil((e.retryAfterSec ?? 900) / 60)) })
    return t(`errors.${e.code}`)
  }
  return t('errors.INTERNAL')
}
