import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { DEFAULT_LOCALE, type Locale, readLocaleCookie } from './runtime'

/** Locale from the `jt_lang` cookie (server: request header; client: document.cookie); Bangla without one. */
export const getInitialLocale = createIsomorphicFn()
  .server((): Locale => readLocaleCookie(getRequestHeader('cookie')) ?? DEFAULT_LOCALE)
  .client((): Locale => readLocaleCookie(document.cookie) ?? DEFAULT_LOCALE)
