import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = {
  familyId: string
  members: Record<'bipul' | 'nusrat' | 'abbu' | 'ammu' | 'ayaan', { memberId: string; userId: string | null }>
}
type FamilyDto = { planCode: string; planExpiresAt: string | null }
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const H = { 'x-jotno': '1', origin: BASE }

/** Dhaka calendar date `months` from today in the browser's clock (the plan sheet counts from there). */
async function dhakaDatePlusMonths(page: Page, months: number): Promise<string> {
  return page.evaluate((m) => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
    const [y, mo, d] = today.split('-').map(Number) as [number, number, number]
    const target = new Date(Date.UTC(y, mo - 1 + m, 1))
    const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
    target.setUTCDate(Math.min(d, last))
    return target.toISOString().slice(0, 10)
  }, months)
}

let fam: Fam
// The platform admin is the main page here, so every visit runs the axe / overflow / translation checks.
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_with_records')
  await testApi.seed('platform_admin')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.admin)
  // family_with_records starts on Plus; these tests upgrade it from Free
  await page.request.put(`/api/v1/admin/families/${fam.familyId}/plan`, {
    headers: H,
    data: { planCode: 'free', expiresAt: null },
  })
})

test.describe('@phase10 admin users & analytics', () => {
  test('E2E-1001 admin finds a user by phone, opens them and upgrades the family for 3 months @critical', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit('/admin/users')
    await expect(page.getByRole('heading', { level: 1, name: 'ব্যবহারকারী' })).toBeVisible()
    await page.getByLabel('খুঁজুন').fill('01711000003')
    await expect(page).toHaveURL(/q=01711000003/)
    const rows = page.locator('li, tr').filter({ hasText: 'Abdul Karim' }).filter({ visible: true })
    await expect(rows).toHaveCount(1)
    await expect(page.getByText('Bipul Hasan')).toHaveCount(0)
    await rows.first().getByRole('link', { name: 'Abdul Karim' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Abdul Karim' })).toBeVisible()
    await expect(page.getByText('এখানে শুধু অ্যাকাউন্টের তথ্য — কারও স্বাস্থ্যের তথ্য দেখানো হয় না।')).toBeVisible()
    await checkPage()
    // account facts only: no condition, allergy, medicine or record ever reaches this page
    for (const word of ['Hypertension', 'Penicillin', 'Osartil', 'Lipid', 'রেকর্ড'])
      await expect(page.getByText(word, { exact: false })).toHaveCount(0)

    await page.getByRole('button', { name: 'প্ল্যান বদলান' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText('এখন: ফ্রি')).toBeVisible()
    await sheet.getByRole('radio', { name: 'যত্ন প্লাস' }).click()
    await sheet.getByRole('button', { name: '৩ মাস' }).click()
    await expect(sheet.getByText('আজ থেকে গোনা হবে।')).toBeVisible()
    await expect(sheet.getByRole('status')).toContainText('যত্ন প্লাস প্ল্যানে থাকবে')
    await sheet.getByRole('button', { name: 'প্ল্যান চালু করুন' }).click()
    await expect(page.getByText('প্ল্যান বদলানো হয়েছে')).toBeVisible()
    await expect(sheet).toBeHidden()

    const until = await dhakaDatePlusMonths(page, 3)
    const f = (await (await page.request.get(`/api/v1/admin/families/${fam.familyId}`)).json()) as FamilyDto
    expect(f.planCode).toBe('plus')
    expect(f.planExpiresAt).toBe(new Date(`${until}T23:59:00+06:00`).toISOString())
  })

  test('E2E-1002 quick plan change from the families list, and back to Free', async ({ page, visit }) => {
    await visit('/admin/families')
    await page.getByRole('button', { name: 'Hasan family-এর প্ল্যান বদলান' }).filter({ visible: true }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('radio', { name: 'যত্ন প্লাস' }).click()
    await sheet.getByRole('button', { name: 'মেয়াদ ছাড়া' }).click()
    await expect(sheet.getByRole('status')).toHaveText('Hasan family যত্ন প্লাস প্ল্যানে থাকবে, মেয়াদ শেষ হবে না।')
    await sheet.getByRole('button', { name: 'প্ল্যান চালু করুন' }).click()
    await expect(page.getByText('প্ল্যান বদলানো হয়েছে')).toBeVisible()
    let f = (await (await page.request.get(`/api/v1/admin/families/${fam.familyId}`)).json()) as FamilyDto
    expect(f).toMatchObject({ planCode: 'plus', planExpiresAt: null })

    // a custom date must be in the future; Free needs no date at all
    await page.getByRole('button', { name: 'Hasan family-এর প্ল্যান বদলান' }).filter({ visible: true }).click()
    await sheet.getByRole('button', { name: 'তারিখ বাছুন' }).click()
    await sheet.getByLabel('মেয়াদ শেষের তারিখ').fill('2020-01-01')
    await sheet.getByRole('button', { name: 'প্ল্যান চালু করুন' }).click()
    await expect(sheet.getByText('আজকের পরের কোনো তারিখ দিন')).toBeVisible()
    await sheet.getByRole('radio', { name: 'ফ্রি' }).click()
    await expect(sheet.getByRole('status')).toContainText('ফ্রি প্ল্যানে চলে যাবে')
    await sheet.getByRole('button', { name: 'প্ল্যান চালু করুন' }).click()
    await expect(page.getByText('প্ল্যান বদলানো হয়েছে')).toBeVisible()
    f = (await (await page.request.get(`/api/v1/admin/families/${fam.familyId}`)).json()) as FamilyDto
    expect(f).toMatchObject({ planCode: 'free', planExpiresAt: null })
  })

  test('E2E-1003 analytics shows every section; the dashboard links into it @critical', async ({ page, visit }) => {
    await visit('/admin')
    await page.getByRole('link', { name: 'সব পরিসংখ্যান দেখুন' }).click()
    await expect(page).toHaveURL(/\/admin\/analytics$/)
    await expect(page.getByRole('heading', { level: 1, name: 'পরিসংখ্যান' })).toBeVisible()
    for (const h of ['বৃদ্ধি', 'সক্রিয়তা', 'প্ল্যান ও আয়', 'AI ব্যবহার ও খরচ', 'জায়গা', 'নোটিফিকেশন', 'ব্যাকগ্রাউন্ড জব'])
      await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible()
    // charts load lazily and carry their numbers in a table for screen readers
    await expect(page.getByRole('figure', { name: 'প্রতিদিন নতুন ব্যবহারকারী' })).toBeVisible()
    await expect(page.getByRole('table', { name: 'প্রতি মাসের আয় (গৃহীত পেমেন্ট)' })).toBeAttached()
    await expect(page.getByText('আজ সক্রিয়')).toBeVisible()
    await visit('/admin/analytics')
    await page.getByRole('radio', { name: '৩০ দিন' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'বৃদ্ধি' })).toBeVisible()
    await expect(page.getByRole('table', { name: 'প্রতিদিন নতুন ব্যবহারকারী' }).getByRole('row')).toHaveCount(31)
  })

  test('E2E-1004 new admin screens fit a 320 px phone @layout', async ({ page, visit }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await visit('/admin/users')
    await visit('/admin/analytics')
    await visit(`/admin/users/${fam.members.abbu.userId}`)
  })

  test('E2E-1005 non-admins cannot reach the users or analytics data @critical', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'bn-BD', timezoneId: 'Asia/Dhaka' })
    await setLang(ctx, 'bn')
    const owner = await ctx.newPage()
    await loginViaApi(owner, PHONES.bipul)
    // 06 §4: admin routes answer 403 to everyone but a platform admin
    for (const path of [
      '/api/v1/admin/users',
      '/api/v1/admin/users?q=0171',
      `/api/v1/admin/users/${fam.members.bipul.userId}`,
      '/api/v1/admin/analytics',
    ])
      expect((await owner.request.get(path)).status(), path).toBe(403)
    await owner.goto('/admin/users')
    await expect(owner).toHaveURL(/\/app/)
    await owner.goto('/admin/analytics')
    await expect(owner).toHaveURL(/\/app/)
    await ctx.close()
  })
})
