import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

const variants = [
  { width: 360, locale: 'bn', theme: 'light' },
  { width: 1024, locale: 'en', theme: 'light' },
  { width: 1366, locale: 'bn', theme: 'light' },
  { width: 1366, locale: 'en', theme: 'dark' },
] as const

for (const variant of variants) {
  const desktop = variant.width >= 1024
  const name = `${variant.width}px ${variant.locale} ${variant.theme}`

  test.describe(`@phase15 desktop design ${name}`, () => {
    test.beforeEach(async ({ testApi, context, page }) => {
      await testApi.reset()
      await testApi.seed('family_with_records')
      await testApi.seed('platform_admin')
      await page.setViewportSize({ width: variant.width, height: 900 })
      await page.emulateMedia({ colorScheme: variant.theme })
      await setLang(context, variant.locale)
    })

    test('Home and Records keep filters and actions accessible across breakpoints @desktop @layout', async ({
      page,
      visit,
      checkPage,
    }) => {
      await loginViaApi(page, PHONES.bipul)
      const base = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
      await page.request.patch('/api/v1/me', {
        headers: { 'x-jotno': '1', origin: base },
        data: { locale: variant.locale, theme: variant.theme },
      })
      await visit('/app')
      await expect(page.locator('.desktop-app-nav')).toBeVisible({ visible: desktop })
      // laptops: no app bar on Home; the greeting is the page heading
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      if (desktop) {
        const nav = page.locator('.desktop-app-nav')
        await nav.getByRole('link', { name: variant.locale === 'en' ? 'Records' : 'রেকর্ড', exact: true }).click()
      } else {
        await page.goto('/app/records')
      }
      await page.waitForLoadState('networkidle')
      if (desktop) await expect(page.locator('.desktop-nav-link[aria-current="page"]')).toHaveCount(1)
      await expect(page.getByRole('complementary')).toHaveCount(desktop ? 1 : 0)
      if (desktop) {
        const people = page
          .getByRole('radiogroup')
          .filter({ has: page.getByRole('radio', { name: 'Abbu', exact: true }) })
        await people.getByRole('radio', { name: 'Abbu', exact: true }).click()
        await expect(page).toHaveURL(/member=/)
        await expect(people.getByRole('radio', { name: 'Abbu', exact: true })).toHaveAttribute('aria-checked', 'true')
      }
      await checkPage()
    })

    test('admin navigation and tables remain usable on desktop and mobile @desktop', async ({
      page,
      visit,
      checkPage,
    }) => {
      await loginViaApi(page, PHONES.admin)
      const base = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
      await page.request.patch('/api/v1/me', {
        headers: { 'x-jotno': '1', origin: base },
        data: { locale: variant.locale, theme: variant.theme },
      })
      await visit('/admin')
      await expect(page.locator('.admin-sidebar')).toBeVisible({ visible: variant.width >= 768 })
      await visit('/admin/users')
      if (desktop) await expect(page.locator('.admin-nav-link[aria-current="page"]')).toHaveCount(1)
      await expect(page.locator('table')).toHaveCount(1)
      await expect(page.locator('table')).toBeVisible({ visible: desktop })
      const search = page.getByRole('searchbox')
      await search.fill('01711000003')
      await expect(page).toHaveURL(/q=01711000003/)
      await expect(page.getByRole('link', { name: 'Abdul Karim', exact: true }).filter({ visible: true })).toBeVisible()
      await checkPage()
    })
  })
}
