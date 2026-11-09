import { maskPhone } from '@jotno/shared/phone'

type Level = 'debug' | 'info' | 'warn' | 'error'
const ORDER: Record<Level | 'silent', number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 }

const DROP_KEYS = new Set([
  'password',
  'currentpassword',
  'newpassword',
  'password_hash',
  'passwordhash',
  'token',
  'sessiontoken',
  'authorization',
  'cookie',
  'content',
  'prompt',
  'answer',
  'text',
  'body',
  'summary',
  'summary_md',
  'extraction',
  'p256dh',
  'auth',
  'secret',
])
const PHONE_KEYS = new Set(['phone', 'senderphone', 'sender_phone', 'to'])
const EMAIL_KEYS = new Set(['email'])

/** Recursively redact sensitive fields. Phones keep their last 3 digits only. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[depth]'
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1))
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const key = k.toLowerCase()
      if (DROP_KEYS.has(key)) out[k] = '[redacted]'
      else if (PHONE_KEYS.has(key) && typeof v === 'string') out[k] = maskPhone(v)
      else if (EMAIL_KEYS.has(key) && typeof v === 'string') out[k] = v.replace(/^[^@]*/, '***')
      else out[k] = redact(v, depth + 1)
    }
    return out
  }
  if (typeof value === 'string') return redactString(value)
  return value
}

/** Mask BD phone numbers and bearer-like tokens inside free strings. */
export function redactString(s: string): string {
  return s.replace(/(\+?880|0)1[3-9]\d{8}/g, (m) => maskPhone(m)).replace(/[A-Za-z0-9_-]{32,}/g, '[token]')
}

export type Logger = {
  [K in Level]: (msg: string, fields?: Record<string, unknown>) => void
}

export function createLogger(
  level: Level | 'silent',
  sink: (line: string) => void = (l) => process.stdout.write(`${l}\n`),
): Logger {
  const make =
    (lvl: Level) =>
    (msg: string, fields: Record<string, unknown> = {}) => {
      if (ORDER[lvl] < ORDER[level]) return
      sink(
        JSON.stringify({
          t: new Date().toISOString(),
          level: lvl,
          msg: redactString(msg),
          ...(redact(fields) as object),
        }),
      )
    }
  return { debug: make('debug'), info: make('info'), warn: make('warn'), error: make('error') }
}

let root: Logger | null = null
export function logger(): Logger {
  if (!root) root = createLogger((process.env.LOG_LEVEL as Level | 'silent' | undefined) ?? 'info')
  return root
}
