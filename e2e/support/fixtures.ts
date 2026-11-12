import { type APIRequestContext, test as base, expect, type Page } from '@playwright/test'
import { expectAxeClean, expectNoHorizontalScroll, expectNoMissingTranslations, expectTapTargets } from './checks'

export type VisitOptions = { axe?: boolean; waitFor?: string }

type Fixtures = {
  /** Navigate and run the global page checks (06 §6.1). */
  visit: (path: string, opts?: VisitOptions) => Promise<void>
  /** Run the global checks on the current page (after in-page navigation). */
  checkPage: (opts?: VisitOptions) => Promise<void>
  testApi: TestApi
  consoleErrors: string[]
}

export class TestApi {
  constructor(private readonly request: APIRequestContext) {}
  private async post<T>(path: string, data: unknown = {}): Promise<T> {
    const r = await this.request.post(`/api/__test/${path}`, { data })
    if (!r.ok()) throw new Error(`test api ${path} failed: ${r.status()} ${await r.text()}`)
    return (await r.json()) as T
  }
  reset() {
    return this.post<{ now: string }>('reset')
  }
  seed<T = Record<string, unknown>>(scenario: string) {
    return this.post<T>('seed', { scenario })
  }
  setClock(iso: string) {
    return this.post<{ now: string }>('clock', { set: iso })
  }
  advanceClock(ms: number) {
    return this.post<{ now: string }>('clock', { advanceMs: ms })
  }
  runJobs() {
    return this.post<{ done: number; failed: number }>('run-jobs')
  }
  async notifications(userId: string) {
    const r = await this.request.get(`/api/__test/notifications?userId=${userId}`)
    return (await r.json()) as { notifications: { payload: Record<string, unknown> }[] }
  }
  async smsMode(mode: 'off' | 'sink') {
    await this.post('sms-mode', { mode })
  }
  /** The six-digit code in the last SMS "sent" to this E.164 number (sink mode). */
  async smsCode(to: string) {
    const r = await this.request.get(`/api/__test/sms?to=${encodeURIComponent(to)}`)
    const { messages } = (await r.json()) as { messages: { text: string }[] }
    return /\d{6}/.exec(messages.at(-1)?.text ?? '')?.[0] ?? ''
  }
  async emails(to: string) {
    const r = await this.request.get(`/api/__test/emails?to=${encodeURIComponent(to)}`)
    return (await r.json()) as { emails: { subject: string; text: string }[] }
  }
}

const IGNORED_CONSOLE = [
  /Download the React DevTools/,
  /Failed to load resource: the server responded with a status of 4\d\d/,
]

export const test = base.extend<Fixtures>({
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error' && !IGNORED_CONSOLE.some((re) => re.test(m.text()))) errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    await use(errors)
    expect(errors, 'console errors / unhandled rejections').toEqual([])
  },
  checkPage: async ({ page, consoleErrors }, use, testInfo) => {
    void consoleErrors
    await use(async (opts = {}) => {
      if (opts.waitFor) await page.locator(opts.waitFor).first().waitFor()
      await expectNoHorizontalScroll(page)
      await expectNoMissingTranslations(page)
      if (opts.axe !== false) await expectAxeClean(page)
      if (testInfo.tags.includes('@layout') || testInfo.title.includes('@layout')) await expectTapTargets(page)
    })
  },
  visit: async ({ page, checkPage }, use) => {
    await use(async (path, opts = {}) => {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await checkPage(opts)
    })
  },
  testApi: async ({ request }, use) => {
    await use(new TestApi(request))
  },
})

export { expect }

export async function setLocale(page: Page, baseURL: string, locale: 'bn' | 'en'): Promise<void> {
  await page.context().addCookies([{ name: 'jt_lang', value: locale, url: baseURL }])
}
