import type { Browser, Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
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

/** family_with_records starts on Plus; most plan tests start from Free. */
async function toFree(admin: Page) {
  await admin.request.put(`/api/v1/admin/families/${fam.familyId}/plan`, {
    headers: H,
    data: { planCode: 'free', expiresAt: null },
  })
}

async function submitTrx(page: Page, trx: string) {
  await page.goto('/app/settings/plan')
  await page.getByRole('link', { name: 'আপগ্রেড করুন' }).click()
  await expect(page.getByTestId('bkash-number')).toHaveText('০১৭০০-০০০০০০')
  await page.getByLabel('TrxID').fill(trx)
  await page.getByRole('button', { name: 'পেমেন্ট জমা দিন' }).click()
}

test.describe('@phase8 plans & payments', () => {
  test('E2E-801 upgrade: TrxID → admin approves → family on Plus with expiry and a push @critical', async ({
    page,
    browser,
    testApi,
    checkPage,
  }) => {
    const admin = await adminPage(browser)
    await toFree(admin)
    await submitTrx(page, '9F3K2L7QWE')
    await expect(page.getByText('পেমেন্ট জমা হয়েছে। যাচাইয়ের পর প্ল্যান চালু হবে')).toBeVisible()
    await expect(page.getByText('পেমেন্ট যাচাই হচ্ছে')).toBeVisible()
    await checkPage()

    await admin.goto('/admin/payments')
    const row = admin.locator('li, tr').filter({ hasText: '9F3K2L7QWE' }).filter({ visible: true }).first()
    await row.getByRole('button', { name: 'গ্রহণ করুন' }).click()
    await expect(admin.getByText('পেমেন্ট গৃহীত। প্ল্যান চালু হয়েছে')).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { name: 'যত্ন প্লাস', level: 2 }).first()).toBeVisible()
    await expect(page.getByText('৯ ডিসেম্বর ২০২৬ পর্যন্ত চালু').first()).toBeVisible()
    const pushes = await testApi.notifications(fam.members.bipul.userId as string)
    expect(pushes.notifications.map((n) => n.payload.title)).toContain('যত্ন প্লাস চালু হয়েছে')
    await admin.context().close()
  })

  test('E2E-802 invalid and duplicate TrxIDs are refused with a clear message', async ({ page, browser }) => {
    const admin = await adminPage(browser)
    await toFree(admin)
    await submitTrx(page, '12AB')
    await expect(page.getByText('বিকাশ TrxID-তে ১০টি অক্ষর ও সংখ্যা থাকে।')).toBeVisible()
    await page.getByLabel('TrxID').fill('9F3K2L7QWE')
    await page.getByRole('button', { name: 'পেমেন্ট জমা দিন' }).click()
    await expect(page.getByText('পেমেন্ট যাচাই হচ্ছে')).toBeVisible()
    const pay = (await (await admin.request.get('/api/v1/admin/payments')).json()) as { payments: { id: string }[] }
    await admin.request.post(`/api/v1/admin/payments/${pay.payments[0]?.id}/reject`, {
      headers: H,
      data: { reason: 'TrxID পাওয়া যায়নি' },
    })
    await page.reload()
    await expect(page.getByText('কারণ: TrxID পাওয়া যায়নি')).toBeVisible()
    await submitTrx(page, '9f3k2l7qwe')
    await expect(page.getByText('এই TrxID আগেই জমা দেওয়া হয়েছে।')).toBeVisible()
    await admin.context().close()
  })

  test('E2E-803 expiry: notices at 7 and 1 days; Free after the grace days; data stays, new members blocked', async ({
    page,
    browser,
    testApi,
  }) => {
    const admin = await adminPage(browser)
    await toFree(admin)
    await submitTrx(page, '9F3K2L7QWE')
    const pay = (await (await admin.request.get('/api/v1/admin/payments')).json()) as { payments: { id: string }[] }
    await admin.request.post(`/api/v1/admin/payments/${pay.payments[0]?.id}/approve`, { headers: H })
    const titles = async () =>
      (await testApi.notifications(fam.members.bipul.userId as string)).notifications.map((n) => n.payload.title)
    await testApi.setClock('2026-12-02T11:00:00+06:00')
    await testApi.runJobs()
    expect(await titles()).toContain('যত্ন প্লাস ৭ দিনের মধ্যে শেষ হচ্ছে')
    await testApi.setClock('2026-12-08T11:00:00+06:00')
    await testApi.runJobs()
    expect(await titles()).toContain('যত্ন প্লাস কাল শেষ হচ্ছে')
    await testApi.setClock('2026-12-13T11:00:00+06:00')
    await testApi.runJobs()
    expect(await titles()).toContain('যত্ন প্লাস-এর মেয়াদ শেষ')
    await loginViaApi(page, PHONES.bipul) // a month on, the old session has ended
    await page.goto('/app/settings/plan')
    await expect(page.getByRole('heading', { name: 'ফ্রি', level: 2 })).toBeVisible()
    await page.goto(`/app/records/${fam.records.abbuRx}`)
    await expect(page.getByText('Osartil').first()).toBeVisible()
    const add = await page.request.post('/api/v1/members', {
      headers: H,
      data: { kind: 'profile', name: 'Nanu', relation: 'other' },
    })
    expect(add.status()).toBe(409)
    await admin.context().close()
  })
})

test.describe('@phase8 admin', () => {
  test('E2E-804 drug CSV: preview shows the bad row, commit adds the good ones', async ({ browser }) => {
    const admin = await adminPage(browser)
    await admin.goto('/admin/drugs')
    await admin.getByRole('button', { name: 'CSV থেকে আনুন' }).click()
    await admin.getByLabel('CSV ফাইল').setInputFiles({
      name: 'drugs.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'brand_name,generic_name,strength\nTestol,Testolamine,10 mg\n,Nogeneric,5 mg\nOkcef,Cefuroxime,250 mg\n',
      ),
    })
    // the file is checked as soon as it is chosen
    const dialog = admin.getByRole('dialog', { name: 'CSV থেকে আনুন' })
    await expect(dialog.getByText('যোগ করার জন্য তৈরি')).toBeVisible()
    await expect(dialog.getByText('লাইন ৩: brand_name is empty')).toBeVisible()
    await expect(dialog.getByText('drugs.csv')).toBeVisible()
    await admin.getByRole('button', { name: '২টি ওষুধ যোগ করুন' }).click()
    await expect(admin.getByText('২টি যোগ হয়েছে, ১টি বাদ')).toBeVisible()
    await admin.getByLabel('ব্র্যান্ড বা জেনেরিক নাম').fill('Okcef')
    await expect(admin.getByText('Cefuroxime').filter({ visible: true }).first()).toBeVisible()
    await admin.context().close()
  })

  test('E2E-805 the admin cannot reach any record content @critical', async ({ browser, page }) => {
    const admin = await adminPage(browser)
    await admin.goto(`/admin/families/${fam.familyId}`)
    await expect(admin.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(admin.getByText('Abbu').filter({ visible: true }).first()).toBeVisible()
    for (const word of ['Osartil', 'Farhana', 'Lipid', 'রেকর্ড'])
      await expect(admin.getByText(word, { exact: false })).toHaveCount(0)
    await page.goto('/app')
    const detail = (await (await page.request.get(`/api/v1/records/${fam.records.abbuRx}`)).json()) as {
      files: { id: string }[]
    }
    for (const path of [
      `/api/v1/records/${fam.records.abbuRx}`,
      `/api/v1/files/${detail.files[0]?.id}/url`,
      `/api/v1/members/${fam.members.abbu.memberId}`,
      `/api/v1/members/${fam.members.abbu.memberId}/medicines`,
    ])
      expect((await admin.request.get(path)).status(), path).toBe(404)
    await admin.context().close()
  })
})

test.describe('@phase8 lifecycle', () => {
  test('E2E-806 leave family: Abbu lands in his own family with his records; the old family no longer has them @critical', async ({
    page,
    context,
  }) => {
    await context.clearCookies()
    await setLang(context, 'bn')
    await loginViaApi(page, PHONES.abbu)
    await page.goto('/app/settings?section=family')
    await page.getByRole('link', { name: 'পরিবার ছেড়ে যান' }).click()
    await page.getByRole('button', { name: 'পরিবার ছেড়ে যান' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'পরিবার ছেড়ে যান' }).click()
    await expect(page).toHaveURL(/\/app\/?$/)
    await expect(page.getByText('এখন আপনার নিজের একটি পরিবারের ফাইল আছে। আপনার সব রেকর্ড সাথে এসেছে।')).toBeVisible()
    await page.goto(`/app/records/${fam.records.abbuRx}`)
    await expect(page.getByText('Osartil').first()).toBeVisible()
    await context.clearCookies()
    await setLang(context, 'bn')
    await loginViaApi(page, PHONES.bipul)
    expect((await page.request.get(`/api/v1/records/${fam.records.abbuRx}`)).status()).toBe(404)
    await page.goto('/app/family')
    await expect(page.getByRole('link', { name: /Abbu/ })).toHaveCount(0)
  })

  test('E2E-807 export my data and the family’s: a ZIP with index.html and the files', async ({ page, testApi }) => {
    await page.goto('/app/settings/data')
    await page.getByRole('button', { name: 'পরিবারের তথ্য ডাউনলোড' }).click()
    await expect(page.getByText('তৈরি হচ্ছে। শেষ হলে জানানো হবে')).toBeVisible()
    await testApi.runJobs()
    await page.reload()
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'ডাউনলোড' }).first().click(),
    ])
    const { readFile } = await import('node:fs/promises')
    const zip = (await readFile(await dl.path())).toString('latin1')
    expect(zip.startsWith('PK')).toBe(true)
    for (const name of ['index.html', 'records.json', 'Abbu/', '.jpg']) expect(zip).toContain(name)
    await page.getByRole('button', { name: 'আমার তথ্য ডাউনলোড' }).click()
    await testApi.runJobs()
    const list = (await (await page.request.get('/api/v1/exports')).json()) as {
      exports: { scope: string; status: string }[]
    }
    expect(list.exports.map((e) => `${e.scope}:${e.status}`).sort()).toEqual(['family:ready', 'self:ready'])
  })

  test('E2E-808 delete account (typed word) and delete the family (typed name)', async ({ page, context }) => {
    await context.clearCookies()
    await setLang(context, 'bn')
    await loginViaApi(page, PHONES.nusrat)
    await page.goto('/app/settings/data')
    await page.getByRole('button', { name: 'অ্যাকাউন্ট মুছে ফেলুন' }).click()
    const dialog = page.getByRole('dialog')
    const confirm = dialog.getByRole('button', { name: 'অ্যাকাউন্ট মুছে ফেলুন' })
    await expect(confirm).toBeDisabled()
    await dialog.getByRole('textbox').fill('মুছে ফেলুন')
    await confirm.click()
    await expect(page).toHaveURL(/\/login/)
    const again = await page.request.post('/api/v1/auth/login', {
      headers: H,
      data: { phone: PHONES.nusrat, password: 'test-pass-1234' },
    })
    expect(again.status()).toBe(401)

    await loginViaApi(page, PHONES.bipul)
    const famName = ((await (await page.request.get('/api/v1/family')).json()) as { name: string }).name
    await page.goto('/app/settings/family')
    await page.getByRole('button', { name: 'পরিবার মুছে ফেলুন' }).click()
    const d2 = page.getByRole('dialog')
    await d2.getByRole('textbox').fill(famName)
    await d2.getByRole('button', { name: 'পরিবার মুছে ফেলুন' }).click()
    await expect(page).toHaveURL(/\/login/)
    expect((await page.request.get('/api/v1/me')).status()).toBe(401)
  })

  test('E2E-809 the admin sets model prices, with or without a cached input price; the page fits a small phone', async ({
    browser,
  }) => {
    const admin = await adminPage(browser)
    await admin.goto('/admin/ai-usage')
    const add = async (model: string, cached: string | null) => {
      await admin.getByRole('button', { name: 'মডেলের দাম যোগ করুন' }).click()
      const sheet = admin.getByRole('dialog')
      await sheet.getByLabel('মডেল', { exact: true }).fill(model)
      await sheet.getByLabel('ইনপুট দাম', { exact: true }).fill('2')
      if (cached) await sheet.getByLabel('ক্যাশ করা ইনপুটের দাম', { exact: true }).fill(cached)
      await sheet.getByLabel('আউটপুট দাম', { exact: true }).fill('8')
      await sheet.getByRole('button', { name: 'সেভ করুন' }).click()
      await expect(sheet).toBeHidden()
      return admin.locator('li, tr').filter({ hasText: model }).filter({ visible: true }).first()
    }
    await expect(await add('gpt-cached', '0.5')).toContainText('$0.5')
    // left empty: cached input is charged like any input
    await expect(await add('gpt-plain', null)).toContainText('ইনপুটের সমান')
    await admin.setViewportSize({ width: 320, height: 640 })
    await admin.waitForLoadState('networkidle')
    expect(await admin.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await admin.context().close()
  })

  test('plan, data, family and admin screens fit small phones @layout', async ({ visit, browser }) => {
    await visit('/app/settings/plan')
    await visit('/app/settings/plan/pay?plan=plus')
    await visit('/app/settings/data')
    await visit('/app/settings/family')
    const admin = await adminPage(browser)
    await admin.setViewportSize({ width: 320, height: 640 })
    for (const p of ['/admin', '/admin/families', '/admin/payments', '/admin/drugs']) {
      await admin.goto(p)
      await admin.waitForLoadState('networkidle')
      expect(await admin.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), p).toBe(true)
    }
    await admin.context().close()
  })
})
