import type { BrowserContext, Page } from '@playwright/test'

export const SEED_PASSWORD = 'test-pass-1234'
export const PHONES = {
  bipul: '01711000001',
  nusrat: '01711000002',
  abbu: '01711000003',
  sumi: '01911000001',
  karim: '01811000001',
  admin: '01999000000',
} as const

/** Log in through the API (fast); cookies land in the page's browser context. */
export async function loginViaApi(page: Page | BrowserContext, phone: string, password = SEED_PASSWORD): Promise<void> {
  const req = 'request' in page ? page.request : page.request
  const base = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
  const r = await req.post(`${base}/api/v1/auth/login`, {
    data: { phone, password },
    headers: { 'x-jotno': '1', origin: base },
  })
  if (!r.ok()) throw new Error(`login ${phone} failed: ${r.status()} ${await r.text()}`)
}

export async function setLang(ctx: BrowserContext, locale: 'bn' | 'en'): Promise<void> {
  const base = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
  await ctx.addCookies([{ name: 'jt_lang', value: locale, url: base }])
}
