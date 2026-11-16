import type { Browser, Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = { records: Record<string, string> }
type Report = { message: string; status: string; context: { path: string; error: string | null } }

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_with_records')
  await testApi.seed('platform_admin')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

/** The platform admin, in a browser of their own. */
async function adminPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ locale: 'bn-BD', timezoneId: 'Asia/Dhaka' })
  await setLang(ctx, 'bn')
  const p = await ctx.newPage()
  await loginViaApi(p, PHONES.admin)
  return p
}

test.describe('@phase14 bug reports', () => {
  test('E2E-1401 report a problem from settings; the admin reads it and marks it fixed @critical', async ({
    page,
    browser,
  }) => {
    await page.goto('/app/settings?section=about')
    await page.getByRole('button', { name: 'সমস্যা জানান' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('button', { name: 'রিপোর্ট পাঠান' }).click()
    await expect(sheet.getByText('আরেকটু বিস্তারিত লিখুন', { exact: false })).toBeVisible()
    await sheet.getByLabel('কী হয়েছে?').fill('রিমাইন্ডার সেভ করলে পাতাটা সাদা হয়ে যায়')
    await sheet.getByRole('button', { name: 'রিপোর্ট পাঠান' }).click()
    await expect(page.getByText('ধন্যবাদ! আপনার রিপোর্ট আমরা পেয়েছি।')).toBeVisible()
    await expect(sheet).toBeHidden()

    const admin = await adminPage(browser)
    await admin.goto('/admin/bugs')
    const card = admin.getByRole('article').filter({ hasText: 'পাতাটা সাদা হয়ে যায়' })
    await expect(card).toBeVisible()
    await expect(card.getByText('/app/settings')).toBeVisible()
    await card.getByRole('button', { name: 'ঠিক হয়েছে চিহ্ন দিন' }).click()
    await expect(admin.getByText('এখানে কোনো রিপোর্ট নেই।')).toBeVisible()
    await admin.getByRole('radio', { name: 'ঠিক হয়েছে' }).click()
    await expect(admin.getByRole('article').filter({ hasText: 'পাতাটা সাদা হয়ে যায়' })).toBeVisible()
    await admin.context().close()
  })

  test('E2E-1402 an error box offers to report it, and the report carries the error shown', async ({
    page,
    browser,
  }) => {
    const id = fam.records.abbuRx as string
    await page.route(`**/api/v1/records/${id}*`, (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'INTERNAL', message: 'boom' } }),
      }),
    )
    await page.goto(`/app/records/${id}`)
    await page.getByRole('button', { name: 'এই সমস্যাটি জানান' }).click({ timeout: 20_000 })
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText('স্ক্রিনে যে সমস্যার বার্তা দেখাচ্ছিল, সেটিও যাবে।')).toBeVisible()
    await sheet.getByLabel('কী হয়েছে?').fill('রেকর্ড খুললেই সমস্যা দেখায়')
    await sheet.getByRole('button', { name: 'রিপোর্ট পাঠান' }).click()
    await expect(page.getByText('ধন্যবাদ! আপনার রিপোর্ট আমরা পেয়েছি।')).toBeVisible()

    const admin = await adminPage(browser)
    await admin.goto('/admin')
    const r = (await (await admin.request.get('/api/v1/admin/bug-reports')).json()) as { reports: Report[] }
    expect(r.reports[0]).toMatchObject({ message: 'রেকর্ড খুললেই সমস্যা দেখায়', status: 'open' })
    expect(r.reports[0]?.context.path).toBe(`/app/records/${id}`)
    expect(r.reports[0]?.context.error).toBeTruthy()
    await admin.context().close()
  })
})
