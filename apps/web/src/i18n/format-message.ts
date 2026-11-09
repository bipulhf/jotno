/**
 * Minimal ICU MessageFormat subset: `{name}`, `{n, number}`, `{n, plural, =0 {..} one {..} other {..}}` with `#`,
 * and `{x, select, a {..} other {..}}`. Numbers are localized (Bangla digits in bn).
 */
import { formatNumber } from '@jotno/shared/format'

export type Values = Record<string, string | number | null | undefined>
type Locale = 'bn' | 'en'

const pluralRules: Record<Locale, Intl.PluralRules> = {
  bn: new Intl.PluralRules('bn'),
  en: new Intl.PluralRules('en'),
}

/** Find the index of the `}` matching the `{` at `start`. */
function matchBrace(s: string, start: number): number {
  let depth = 0
  for (let i = start; i < s.length; i++) {
    if (s[i] === '{') depth++
    else if (s[i] === '}') {
      depth--
      if (depth === 0) return i
    }
  }
  throw new Error(`Unbalanced braces in message: ${s}`)
}

function parseOptions(body: string): Map<string, string> {
  const opts = new Map<string, string>()
  let i = 0
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i] ?? '')) i++
    const keyStart = i
    while (i < body.length && body[i] !== '{' && !/\s/.test(body[i] ?? '')) i++
    const key = body.slice(keyStart, i)
    while (i < body.length && /\s/.test(body[i] ?? '')) i++
    if (body[i] !== '{') break
    const end = matchBrace(body, i)
    opts.set(key, body.slice(i + 1, end))
    i = end + 1
  }
  return opts
}

function fmtValue(v: string | number | null | undefined, locale: Locale): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return formatNumber(v, locale)
  return v
}

export function formatMessage(message: string, values: Values = {}, locale: Locale = 'en', hash?: number): string {
  let out = ''
  let i = 0
  while (i < message.length) {
    const ch = message[i]
    if (ch === '#' && hash !== undefined) {
      out += formatNumber(hash, locale)
      i++
      continue
    }
    if (ch !== '{') {
      out += ch
      i++
      continue
    }
    const end = matchBrace(message, i)
    const inner = message.slice(i + 1, end)
    const firstComma = inner.indexOf(',')
    if (firstComma === -1) {
      out += fmtValue(values[inner.trim()], locale)
    } else {
      const name = inner.slice(0, firstComma).trim()
      const rest = inner.slice(firstComma + 1)
      const secondComma = rest.indexOf(',')
      const type = (secondComma === -1 ? rest : rest.slice(0, secondComma)).trim()
      const body = secondComma === -1 ? '' : rest.slice(secondComma + 1)
      const raw = values[name]
      if (type === 'number') out += fmtValue(typeof raw === 'number' ? raw : Number(raw ?? 0), locale)
      else if (type === 'plural') {
        const n = typeof raw === 'number' ? raw : Number(raw ?? 0)
        const opts = parseOptions(body)
        const exact = opts.get(`=${n}`)
        const chosen = exact ?? opts.get(pluralRules[locale].select(n)) ?? opts.get('other') ?? ''
        out += formatMessage(chosen, values, locale, n)
      } else if (type === 'select') {
        const opts = parseOptions(body)
        const chosen = opts.get(String(raw)) ?? opts.get('other') ?? ''
        out += formatMessage(chosen, values, locale, hash)
      } else {
        out += fmtValue(raw, locale)
      }
    }
    i = end + 1
  }
  return out
}

/** Flatten `{a: {b: 'x'}}` → `{'a.b': 'x'}`. */
export function flatten(
  obj: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {},
): Record<string, string> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') out[key] = v
    else if (v && typeof v === 'object') flatten(v as Record<string, unknown>, key, out)
  }
  return out
}
