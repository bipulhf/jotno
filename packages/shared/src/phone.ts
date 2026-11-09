import { toBanglaDigits, toLatinDigits } from './digits'

/** Valid Bangladeshi mobile operator prefixes (01X). */
export const BD_OPERATOR_PREFIXES = ['013', '014', '015', '016', '017', '018', '019'] as const

export type PhoneParseResult =
  | { ok: true; e164: string; local: string }
  | { ok: false; reason: 'empty' | 'invalid' | 'operator' }

/**
 * Parse a Bangladeshi mobile number written as 01XXXXXXXXX, +8801XXXXXXXXX or 8801XXXXXXXXX,
 * with spaces/dashes/brackets, in Latin or Bangla digits.
 */
export function parseBdPhone(raw: string): PhoneParseResult {
  const cleaned = toLatinDigits(raw ?? '').replace(/[\s\-().]/g, '')
  if (cleaned === '') return { ok: false, reason: 'empty' }
  let digits = cleaned
  if (digits.startsWith('+')) digits = digits.slice(1)
  if (!/^\d+$/.test(digits)) return { ok: false, reason: 'invalid' }
  if (digits.startsWith('00880')) digits = digits.slice(4)
  else if (digits.startsWith('880')) digits = digits.slice(3)
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`
  if (digits.length !== 11 || !digits.startsWith('01')) return { ok: false, reason: 'invalid' }
  const prefix = digits.slice(0, 3)
  if (!(BD_OPERATOR_PREFIXES as readonly string[]).includes(prefix)) return { ok: false, reason: 'operator' }
  return { ok: true, e164: `+88${digits}`, local: digits }
}

export function isValidBdPhone(raw: string): boolean {
  return parseBdPhone(raw).ok
}

/** E.164 (+8801XXXXXXXXX) → local 01XXXXXXXXX */
export function e164ToLocal(e164: string): string {
  const r = parseBdPhone(e164)
  return r.ok ? r.local : e164
}

/** Display as 01XXX-XXXXXX (Bangla digits in Bangla UI). */
export function formatBdPhone(phone: string, locale: 'bn' | 'en' = 'en'): string {
  const r = parseBdPhone(phone)
  const local = r.ok ? r.local : toLatinDigits(phone)
  const out = local.length === 11 ? `${local.slice(0, 5)}-${local.slice(5)}` : local
  return locale === 'bn' ? toBanglaDigits(out) : out
}

/** Mask a phone for logs: keep only the last 3 digits. */
export function maskPhone(phone: string): string {
  const d = toLatinDigits(phone).replace(/\D/g, '')
  return d.length <= 3 ? '***' : `***${d.slice(-3)}`
}
