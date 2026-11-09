import { expect, test } from '../support/fixtures'
import { chooseFiles, openAddSheet } from '../support/records'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = {
  familyId: string
  members: Record<'bipul' | 'nusrat' | 'abbu' | 'ammu' | 'ayaan', { memberId: string; userId: string | null }>
}

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_basic')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

async function uploadAs(page: import('@playwright/test').Page, member: string, file: string) {
  await page.goto('/app')
  await openAddSheet(page)
  await page.getByRole('dialog').getByRole('radio', { name: member }).click()
  await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, [file])
  await expect(page.getByText(/পড়া হচ্ছে… দেখতে চাপুন/)).toBeVisible({ timeout: 20_000 })
}

async function openFirstReview(page: import('@playwright/test').Page) {
  await page.goto('/app/review')
  await page
    .getByRole('link', { name: /Bipul|Ammu|Abbu|Nusrat|Ayaan/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('তথ্যগুলো মিলিয়ে নিন')
}

test.describe('@phase3 extraction & review', () => {
  test('E2E-301 handwritten Bangla prescription: check, fix, confirm @critical', async ({
    page,
    testApi,
    checkPage,
  }) => {
    await uploadAs(page, 'Bipul', 'rx-handwritten-bn-01.jpg')
    await testApi.runJobs()
    await openFirstReview(page)
    const check = page.getByTestId('please-check')
    await expect(check).toBeVisible()
    await expect(check).toContainText('তারিখ')
    await expect(check).toContainText('Xyzolin')
    await checkPage()
    // fix the unmatched medicine name
    const med = page.getByTestId('medicine-3')
    await med.getByRole('combobox').fill('Fexo 120')
    await page.getByRole('option').first().click()
    await page.getByRole('button', { name: 'তথ্য নিশ্চিত করুন' }).click()
    // 06 E2E-301: the reminder suggestion sheet comes next (enabled in phase 6) → "Not now"
    await page.getByRole('dialog', { name: 'রিমাইন্ডার দেবেন?' }).getByRole('button', { name: 'এখন না' }).click()
    await expect(page).toHaveURL(/\/app\/records\/[0-9a-f-]+$/)
    await expect(page.getByText('তথ্য নিশ্চিত হয়েছে')).toBeVisible()
    await expect(page.getByText('Omeprazole')).toBeVisible()
    await expect(page.getByText('Paracetamol')).toBeVisible()
  })

  test('E2E-302 allergy warning for a penicillin-class prescription for Ammu', async ({ page, testApi }) => {
    await uploadAs(page, 'Ammu', 'rx-penicillin-01.jpg')
    await testApi.runJobs()
    await openFirstReview(page)
    await expect(page.getByRole('alert').filter({ hasText: 'অ্যালার্জির সতর্কতা' })).toContainText('Penicillin')
  })

  test('E2E-303 name-mismatch banner and changing member from it', async ({ page, testApi }) => {
    await uploadAs(page, 'Bipul', 'rx-name-mismatch-01.jpg')
    await testApi.runJobs()
    await openFirstReview(page)
    await expect(page.getByText(/Rahima Begum/)).toBeVisible()
    await page.getByRole('button', { name: 'সদস্য বদলান' }).first().click()
    await page.getByRole('dialog').getByRole('radio', { name: 'Ammu' }).click()
    await page.getByRole('button', { name: 'তথ্য নিশ্চিত করুন' }).click()
    await expect(page.getByText('Ammu').first()).toBeVisible()
  })

  test('E2E-304 lab report: confirm → canonical names and flags', async ({ page, testApi }) => {
    await uploadAs(page, 'Bipul', 'lab-diabetes-01.jpg')
    await testApi.runJobs()
    await openFirstReview(page)
    await page.getByRole('button', { name: 'তথ্য নিশ্চিত করুন' }).click()
    await expect(page.getByText('খালি পেটে রক্তের গ্লুকোজ')).toBeVisible()
    await expect(page.getByText('বেশি').first()).toBeVisible()
  })

  test('E2E-305 unreadable → retry → manual fill → confirm', async ({ page, testApi }) => {
    await uploadAs(page, 'Bipul', 'fail-blurry-01.jpg')
    await testApi.runJobs()
    await page.goto('/app/review')
    await expect(page.getByRole('heading', { name: 'পড়া যায়নি' })).toBeVisible()
    await page.getByRole('link', { name: /Bipul/ }).first().click()
    await page.getByRole('button', { name: 'আরও অপশন' }).click()
    await page.locator('[role=menuitem], [role=dialog] button').filter({ hasText: 'আবার পড়তে দিন' }).click()
    await testApi.runJobs()
    await page.getByRole('link', { name: /Bipul/ }).first().click()
    await expect(page.getByText('ডকুমেন্টটি পড়া যায়নি')).toBeVisible()
    await page.getByRole('button', { name: 'অন্যান্য' }).click()
    await page.getByLabel('সারাংশ').fill('ঝাপসা কাগজ — ডাক্তারের নোট')
    await page.getByRole('button', { name: 'তথ্য সেভ করুন' }).click()
    await expect(page.getByText('তথ্য নিশ্চিত হয়েছে')).toBeVisible()
  })

  test('E2E-306 quota 19/20: second upload saved as file only with upgrade/manual banner', async ({
    page,
    testApi,
  }) => {
    await testApi.seed('quota_almost_full')
    await uploadAs(page, 'Bipul', 'rx-printed-01.jpg')
    await testApi.runJobs()
    await uploadAs(page, 'Bipul', 'lab-cbc-01.jpg')
    await testApi.runJobs()
    await page.goto('/app/records')
    await page.getByRole('link', { name: /অন্যান্য/ }).first().click()
    await expect(page.getByText(/এই মাসের ডকুমেন্ট পড়ার সীমা শেষ/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'তথ্য যোগ করুন' })).toBeVisible()
  })

  test('E2E-307 push sink receives "ready to check" for the uploader', async ({ page, testApi }) => {
    await uploadAs(page, 'Bipul', 'rx-printed-01.jpg')
    await testApi.runJobs()
    const n = await testApi.notifications(fam.members.bipul.userId as string)
    expect(n.notifications).toHaveLength(1)
    expect(n.notifications[0]?.payload.url).toBe('/app/review')
    await page.goto('/app')
    await expect(page.locator('main').getByText('১টি ডকুমেন্ট মিলিয়ে দেখা বাকি')).toBeVisible()
    await page.getByRole('link', { name: 'এখনই দেখুন' }).click()
    await expect(page).toHaveURL(/\/app\/review\/?$/)
  })
})
