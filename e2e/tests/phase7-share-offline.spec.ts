import type { Browser, Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { chooseFiles, openAddSheet } from '../support/records'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = {
  familyId: string
  members: Record<'bipul' | 'nusrat' | 'abbu' | 'ammu' | 'ayaan', { memberId: string; userId: string | null }>
  records: Record<string, string>
}
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const H = { 'x-jotno': '1', origin: BASE }

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_with_records')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

/** A stranger's phone: a fresh context with no cookies. */
async function anonPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ locale: 'bn-BD', timezoneId: 'Asia/Dhaka' })
  return ctx.newPage()
}

/** Wait until the service worker controls the page and has cached the app shell. */
async function swReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await page.waitForLoadState('networkidle')
}

/** The PIN pad, ready for digits (nothing typed yet). */
const pad = (page: Page) => page.getByRole('status', { name: 'কোনো সংখ্যা দেওয়া হয়নি' })

const pngSize = (b: Buffer) => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20) })

test.describe('@phase7 sharing & emergency', () => {
  test('E2E-701 share with a doctor: records + summary + 24 h → public page → expires after 25 h @critical', async ({
    page,
    visit,
    testApi,
    browser,
  }) => {
    await visit(`/app/family/${fam.members.abbu.memberId}`)
    await page.getByRole('link', { name: 'ডাক্তারকে দেখান' }).click()
    await expect(page.getByRole('heading', { name: 'কোন রেকর্ডগুলো দেখাবেন?' })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /প্রেসক্রিপশন · Prof\. Dr\. Farhana Ahmed/ })).toBeChecked()
    await page.getByRole('button', { name: /পরের ধাপ/ }).click()
    await expect(page.getByRole('checkbox', { name: /ডাক্তারের জন্য এক পাতার সারাংশ/ })).toBeChecked()
    await expect(page.getByRole('button', { name: '২৪ ঘণ্টা' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'লিংক তৈরি করুন' }).click()
    await expect(page.getByRole('heading', { name: 'লিংক তৈরি হয়েছে' })).toBeVisible()
    await expect(page.getByTestId('qr')).toBeVisible()
    const url = await page.getByLabel('লিংক', { exact: true }).inputValue()
    expect(url).toMatch(/\/s\/[A-Za-z0-9_-]{22}$/)
    await testApi.runJobs()

    const doc = await anonPage(browser)
    const path = new URL(url).pathname
    const res = await doc.goto(path)
    expect(res?.headers()['x-robots-tag']).toBe('noindex, nofollow')
    await expect(doc.getByRole('heading', { name: 'Abbu-এর স্বাস্থ্য রেকর্ড' })).toBeVisible()
    await expect(doc.getByRole('heading', { name: 'Current medicines' })).toBeVisible()
    await expect(doc.getByText('Osartil · 1+0+0 · continue')).toBeVisible()
    const img = doc.getByRole('img', { name: /প্রেসক্রিপশন, পাতা ১/ })
    await img.scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(100)

    await testApi.advanceClock(25 * 3_600_000)
    await doc.reload()
    await expect(doc.getByRole('heading', { name: 'এই লিংকের মেয়াদ শেষ' })).toBeVisible()
    await expect(doc.getByText('Osartil')).toHaveCount(0)
    await doc.context().close()
  })

  test('E2E-702 revoking a share shows the expired page at once', async ({ page, visit, browser }) => {
    await page.goto('/app')
    const r = await page.request.post('/api/v1/shares', {
      headers: H,
      data: {
        memberId: fam.members.abbu.memberId,
        recordIds: [fam.records.abbuRx],
        includeSummary: false,
        expiresIn: '7d',
      },
    })
    const { url } = (await r.json()) as { url: string }
    const doc = await anonPage(browser)
    await doc.goto(new URL(url).pathname)
    await expect(doc.getByRole('heading', { name: 'Abbu-এর স্বাস্থ্য রেকর্ড' })).toBeVisible()

    await visit(`/app/family/${fam.members.abbu.memberId}/shares`)
    await expect(page.getByText('চালু', { exact: true })).toBeVisible()
    await expect(page.getByText('১ বার খোলা হয়েছে', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'লিংক বন্ধ করুন' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'লিংক বন্ধ করুন' }).click()
    await expect(page.getByText('লিংক বন্ধ করা হয়েছে')).toBeVisible()
    await expect(page.getByText('বন্ধ করা', { exact: true })).toBeVisible()
    await doc.reload()
    await expect(doc.getByRole('heading', { name: 'এই লিংকের মেয়াদ শেষ' })).toBeVisible()
    await doc.context().close()
  })

  test('E2E-703 emergency QR: turn on → public card shows contacts and allergies; rotate → old link is gone @critical', async ({
    page,
    visit,
    checkPage,
    browser,
    browserName,
  }) => {
    await page.goto('/app')
    // let the service worker finish registering before navigating away (WebKit reports the aborted fetch)
    await page.locator('html[data-sw]').waitFor({ state: 'attached' })
    await page.request.patch(`/api/v1/members/${fam.members.abbu.memberId}/emergency`, {
      headers: H,
      data: { contacts: [{ name: 'Bipul', relation: 'ছেলে', phone: '01711000001' }], note: 'পেসমেকার আছে' },
    })
    await page.request.patch(`/api/v1/members/${fam.members.abbu.memberId}`, {
      headers: H,
      data: { allergies: [{ name: 'Penicillin', severity: 'severe', reaction: 'Rash' }] },
    })
    await visit(`/app/family/${fam.members.abbu.memberId}`)
    await page.getByRole('link', { name: 'জরুরি QR দেখান' }).click()
    await page.getByRole('button', { name: 'জরুরি QR চালু করুন' }).click()
    await expect(page.getByText('জরুরি QR চালু হয়েছে')).toBeVisible()
    const qr = page.getByTestId('qr')
    await expect(qr).toBeVisible()
    await checkPage()
    const url = (await qr.getAttribute('data-value')) as string
    expect(url).toMatch(/\/e\/[A-Za-z0-9_-]{22}$/)

    const stranger = await anonPage(browser)
    await stranger.goto(new URL(url).pathname)
    await expect(stranger.getByRole('heading', { name: 'Abbu' })).toBeVisible()
    await expect(stranger.getByRole('link', { name: /Bipul · ছেলে/ })).toHaveAttribute('href', 'tel:01711000001')
    await expect(stranger.getByText('Penicillin')).toBeVisible()
    await expect(stranger.getByText('পেসমেকার আছে')).toBeVisible()
    await expect(stranger.getByText('Osartil · 1+0+0')).toBeVisible()
    if (browserName === 'chromium') {
      // prints on one A4 page (07 phase 7)
      const pdf = (await stranger.pdf({ format: 'A4', printBackground: true })).toString('latin1')
      expect(pdf.match(/\/Type\s*\/Page[^s]/g)?.length).toBe(1)
    }

    await page.getByRole('button', { name: 'নতুন QR তৈরি করুন' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'নতুন QR তৈরি করুন' }).click()
    await expect(page.getByText('নতুন QR তৈরি হয়েছে')).toBeVisible()
    await expect(qr).not.toHaveAttribute('data-value', url)
    await stranger.reload()
    await expect(stranger.getByRole('heading', { name: /এই কার্ড আর খোলা নেই/ })).toBeVisible()
    await expect(stranger.getByText('Penicillin')).toHaveCount(0)
    await stranger.context().close()
  })

  test('E2E-704 download wallpaper and wallet card at their real sizes', async ({ page }) => {
    await page.goto('/app')
    await page.request.put(`/api/v1/members/${fam.members.abbu.memberId}/emergency/public`, {
      headers: H,
      data: { enabled: true },
    })
    await page.goto(`/app/family/${fam.members.abbu.memberId}/emergency/qr`)
    for (const [name, size] of [
      ['ওয়ালপেপার ডাউনলোড করুন', { w: 1080, h: 2340 }],
      ['ওয়ালেট কার্ড ডাউনলোড করুন', { w: 1011, h: 638 }],
    ] as const) {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()])
      expect(dl.suggestedFilename()).toMatch(/^jotno-emergency-abbu-.*\.png$/)
      const path = await dl.path()
      const { readFile } = await import('node:fs/promises')
      expect(pngSize(await readFile(path))).toEqual(size)
    }
  })
})

test.describe('@phase7 offline & app lock', () => {
  test('E2E-705 offline: visited records and the emergency card open; an unvisited record says so @critical', async ({
    page,
    context,
  }) => {
    await page.goto('/app')
    await swReady(page)
    const visited = [fam.records.abbuRx, fam.records.bipulLab, fam.records.nusratRx] as string[]
    for (const id of visited) {
      await page.goto(`/app/records/${id}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
    }
    await page.goto(`/app/family/${fam.members.abbu.memberId}/emergency`)
    await expect(page.getByRole('heading', { name: 'Abbu' })).toBeVisible()
    await page.waitForLoadState('networkidle')

    await context.setOffline(true)
    await page.reload()
    await expect(page.getByText('আপনি অফলাইনে আছেন। সেভ করা তথ্য দেখানো হচ্ছে')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Abbu' })).toBeVisible()
    await expect(page.getByText('জরুরি তথ্য', { exact: true })).toBeVisible()
    await page.goto(`/app/records/${fam.records.abbuRx}`)
    await expect(page.getByText(/Prof\. Dr\. Farhana Ahmed/).first()).toBeVisible()
    await expect(page.getByText('Osartil').first()).toBeVisible()
    await page.goto(`/app/records/${fam.records.bipulLab}`)
    await expect(page.getByText(/Popular Diagnostic Centre/).first()).toBeVisible()
    await page.goto(`/app/records/${fam.records.nusratRx}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.goto(`/app/records/${fam.records.abbuLipid}`)
    await expect(page.getByText('এটা এই ফোনে সেভ করা নেই, তাই ইন্টারনেট ছাড়া দেখা যাচ্ছে না।')).toBeVisible()
    await context.setOffline(false)
  })

  test('E2E-706 offline outbox: a pharmacy entry and a scan wait for internet, then sync', async ({
    page,
    context,
    testApi,
  }) => {
    await page.goto('/app')
    await swReady(page)
    await context.setOffline(true)
    await page.goto(`/app/add/pharmacy?member=${fam.members.bipul.memberId}`)
    await page
      .getByLabel(/ওষুধের নাম/)
      .first()
      .fill('Napa Extra')
    await page.getByRole('button', { name: /সেভ করুন/ }).click()
    await expect(page.getByText('ফোনে রাখা হলো। ইন্টারনেট পেলেই পাঠানো হবে')).toBeVisible()
    await expect(page).toHaveURL(/\/app$/)
    await openAddSheet(page)
    await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, ['photo-1.jpg'])
    await expect(page.getByTestId('outbox-pill')).toHaveText('ইন্টারনেটের অপেক্ষায় (২)')
    // survives a reload while still offline
    await page.reload()
    await expect(page.getByTestId('outbox-pill')).toHaveText('ইন্টারনেটের অপেক্ষায় (২)')

    await context.setOffline(false)
    await expect(page.getByTestId('outbox-pill')).toHaveCount(0, { timeout: 20_000 })
    await expect
      .poll(async () => {
        const r = await page.request.get(`/api/v1/records?member=${fam.members.bipul.memberId}&types=pharmacy_entry`)
        const body = (await r.json()) as { items: { title: string }[] }
        return body.items.length
      })
      .toBe(2)
    await testApi.runJobs()
    await expect
      .poll(async () => {
        const r = await page.request.get('/api/v1/review/inbox')
        return ((await r.json()) as { items: unknown[] }).items.length
      })
      .toBeGreaterThan(0)
  })

  test('E2E-707 app lock: set PIN → backgrounded → lock screen with nothing underneath → 5 wrong PINs sign out @critical', async ({
    page,
  }) => {
    await page.goto('/app/settings?section=privacy')
    await page.getByRole('button', { name: /অ্যাপ লক/ }).click()
    await page.getByRole('button', { name: 'অ্যাপ লক চালু করুন' }).click()
    await expect(page.getByRole('heading', { name: '৪ সংখ্যার PIN বেছে নিন' })).toBeVisible()
    await page.keyboard.type('2580')
    await expect(page.getByRole('heading', { name: 'PIN আবার দিন' })).toBeVisible()
    await page.keyboard.type('2580')
    await expect(page.getByText('অ্যাপ লক চালু হয়েছে')).toBeVisible()
    await page.getByRole('button', { name: 'সাথে সাথে' }).click()
    await expect(page.getByRole('button', { name: 'সাথে সাথে' })).toHaveAttribute('aria-pressed', 'true')

    // opening the app again (a cold start) asks for the PIN first
    await page.goto('/app/records')
    await expect(page.getByTestId('lock-screen')).toBeVisible()
    await expect(pad(page)).toBeVisible()
    await page.keyboard.type('2580')
    await expect(page.getByText(/Prof\. Dr\. Farhana Ahmed/).first()).toBeVisible()
    const flip = (state: 'hidden' | 'visible') =>
      page.evaluate((s) => {
        Object.defineProperty(document, 'visibilityState', { value: s, configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
      }, state)
    await flip('hidden')
    await flip('visible')
    await expect(page.getByTestId('lock-screen')).toBeVisible()
    await expect(page.getByText(/Farhana Ahmed/)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'আবার স্বাগতম, Bipul' })).toBeVisible()

    // reloading doesn't get past it
    await page.reload()
    await expect(page.getByTestId('lock-screen')).toBeVisible()
    await expect(page.getByText(/Farhana Ahmed/)).toHaveCount(0)

    await expect(pad(page)).toBeVisible()
    for (let i = 1; i <= 4; i++) {
      await page.keyboard.type('1111')
      await expect(page.getByText(`ভুল PIN, আর ${['৪', '৩', '২', '১'][i - 1]} বার চেষ্টা করতে পারবেন`)).toBeVisible()
    }
    await page.keyboard.type('1111')
    await page.waitForURL(/\/login/)
    await page.waitForLoadState('networkidle')
    const me = await page.request.get('/api/v1/me')
    expect(me.status()).toBe(401)
    // opening the app again sends them to log in (the app redirects; don't race it with goto)
    await page.evaluate(() => {
      setTimeout(() => window.location.assign('/app'), 0)
    })
    await expect(page).toHaveURL(/\/login/)
  })

  test('E2E-708 a waiting service worker shows the update toast', async ({ page }) => {
    await page.goto('/app')
    await swReady(page)
    // a new worker script for the same scope installs next to the active one and waits
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js?build=next', { scope: '/' })
    })
    await expect(page.getByText('অ্যাপের নতুন সংস্করণ এসেছে')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'রিফ্রেশ করুন' })).toBeVisible()
  })

  test('share, emergency and lock screens fit small phones @layout', async ({ visit }) => {
    await visit(`/app/share?member=${fam.members.abbu.memberId}`)
    await visit(`/app/family/${fam.members.abbu.memberId}/emergency`)
    await visit(`/app/family/${fam.members.abbu.memberId}/shares`)
    await visit('/app/settings/lock')
  })
})
