import { flatten, formatMessage, type Values } from './format-message'

export type Locale = 'bn' | 'en'
export const LOCALES: Locale[] = ['bn', 'en']
export const DEFAULT_LOCALE: Locale = 'bn'
export const LOCALE_COOKIE = 'jt_lang'

const loaders: Record<Locale, () => Promise<{ default: Record<string, unknown> }>> = {
  bn: () => import('./bn.json'),
  en: () => import('./en.json'),
}

const catalogs: Partial<Record<Locale, Record<string, string>>> = {}

/** Strict mode renders ⟦key⟧ for any key missing in the active catalog (dev & test builds). */
const STRICT = import.meta.env.DEV || import.meta.env.VITE_I18N_STRICT === '1' || import.meta.env.MODE === 'test'

export function isLocale(v: unknown): v is Locale {
  return v === 'bn' || v === 'en'
}

export async function loadCatalog(locale: Locale): Promise<void> {
  if (catalogs[locale]) return
  const mod = await loaders[locale]()
  catalogs[locale] = flatten(mod.default)
  // No English fallback download: both catalogs carry the same keys (checked by catalogs.test.ts),
  // so a Bangla page never needs the English one.
}

export function hasCatalog(locale: Locale): boolean {
  return Boolean(catalogs[locale])
}

/** Test helper: install a catalog synchronously. */
export function setCatalog(locale: Locale, messages: Record<string, unknown>): void {
  catalogs[locale] = flatten(messages)
}

export function translate(locale: Locale, key: string, values?: Values): string {
  const msg = catalogs[locale]?.[key] ?? (STRICT ? undefined : catalogs.en?.[key])
  if (msg === undefined) return `⟦${key}⟧`
  return formatMessage(msg, values, locale)
}

export function readLocaleCookie(cookieHeader: string | null | undefined): Locale | null {
  const m = /(?:^|;\s*)jt_lang=(bn|en)/.exec(cookieHeader ?? '')
  return m ? (m[1] as Locale) : null
}

export function writeLocaleCookie(locale: Locale): void {
  // biome-ignore lint/suspicious/noDocumentCookie: tiny preference cookie read by SSR
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`
}
