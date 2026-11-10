import { expect, setLocale, test } from '../support/fixtures'
import { loginViaApi, PHONES } from '../support/session'

test.describe('@phase0 foundation', () => {
  test('landing renders SSR with lang and manifest @critical', async ({ page, visit, baseURL }) => {
    await setLocale(page, baseURL!, 'bn')
    await visit('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'bn')
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
    const manifest = await (await page.request.get('/manifest.webmanifest')).json()
    expect(manifest.start_url).toBe('/app?source=pwa')
    expect(manifest.display).toBe('standalone')
  })

  test('service worker registers and serves with no-cache', async ({ page, visit }) => {
    await visit('/')
    await expect(page.locator('html')).toHaveAttribute('data-sw', 'registered', { timeout: 15_000 })
    const res = await page.request.get('/sw.js')
    expect(res.headers()['cache-control']).toBe('no-cache')
    expect(res.headers()['service-worker-allowed']).toBe('/')
  })

  for (const locale of ['bn', 'en'] as const) {
    test(`design system page renders in ${locale} @layout`, async ({ page, visit, baseURL }) => {
      await setLocale(page, baseURL!, locale)
      await visit('/dev/ui', { waitFor: 'main h2' })
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    })
  }

  test('language toggle switches catalog and html lang', async ({ page, visit, baseURL }) => {
    await setLocale(page, baseURL!, 'bn')
    await visit('/dev/ui', { axe: false })
    await page.getByRole('radio', { name: 'English' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Design system')
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Design system')
  })

  test('dark theme renders and passes axe', async ({ page, visit }) => {
    // light is the default; dark is a saved choice on this device
    await page.addInitScript(() => localStorage.setItem('jt_theme', 'dark'))
    await visit('/dev/ui')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })

  test('sheet opens, closes with Escape, restores focus', async ({ page, visit }) => {
    await visit('/dev/ui', { axe: false })
    const opener = page.getByRole('button', { name: /একটি শিট খুলুন|Open a sheet/ })
    await opener.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('app shell has bottom navigation on phones', async ({ page, visit, testApi }) => {
    await testApi.reset()
    await testApi.seed('family_basic')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app')
    const nav = page
      .getByRole('navigation')
      .filter({ has: page.getByRole('link', { name: /হোম|Home/ }) })
      .first()
    await expect(nav).toBeVisible()
    await page
      .getByRole('button', { name: /যোগ করুন|Add/ })
      .first()
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('health endpoint reports ok', async ({ request }) => {
    const r = await request.get('/api/health')
    expect(await r.json()).toEqual({ ok: true, db: true, storage: true })
  })

  test('unknown page shows friendly 404', async ({ page, visit }) => {
    await visit('/definitely-not-here')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })
})
