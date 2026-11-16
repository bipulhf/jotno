import { expect, test } from '../support/fixtures'
import { chooseFiles, chooseMenuItem, openAddSheet } from '../support/records'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = {
  familyId: string
  members: Record<'bipul' | 'nusrat' | 'abbu' | 'ammu' | 'ayaan', { memberId: string; userId: string | null }>
}
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const H = { 'x-jotno': '1', origin: BASE }

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_basic')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

async function clockTo(page: import('@playwright/test').Page, iso: string) {
  await page.request.post('/api/__test/clock', { data: { set: iso } })
}

test.describe('@phase6 reminders & push', () => {
  test('E2E-601 1+0+1 · 7 days prescription → reminders for Abbu and Bipul → both notified at 08:00 @critical', async ({
    page,
    testApi,
    checkPage,
  }) => {
    // the sheet decides in the browser whether the 7-day course still runs; the API's test clock is
    // frozen on the prescription's day, so the browser must agree (not drift with the real date)
    await page.clock.setSystemTime(new Date('2026-11-09T10:00:00+06:00'))
    await page.goto('/app')
    await openAddSheet(page)
    await page.getByRole('dialog').getByRole('radio', { name: 'Abbu' }).click()
    await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, ['rx-cipro-7days-01.jpg'])
    await expect(page.getByText(/পড়া হচ্ছে… দেখতে চাপুন/)).toBeVisible({ timeout: 20_000 })
    await testApi.runJobs()
    await page.goto('/app/review')
    await page.getByRole('link', { name: /Abbu/ }).first().click()
    await page.getByRole('button', { name: 'তথ্য নিশ্চিত করুন' }).click()
    const sheet = page.getByRole('dialog', { name: 'রিমাইন্ডার দেবেন?' })
    await expect(sheet.getByLabel(/Ciprocin 500 mg: সকাল · রাত/)).toBeChecked()
    await sheet.getByRole('checkbox', { name: 'Bipul' }).click()
    await expect(sheet.getByRole('checkbox', { name: 'Abbu' })).toHaveAttribute('aria-checked', 'true')
    await checkPage()
    await sheet.getByRole('button', { name: 'রিমাইন্ডার দিন' }).click()
    await expect(page.getByText('রিমাইন্ডার দেওয়া হলো')).toBeVisible()
    await clockTo(page, '2026-11-10T08:00:00+06:00')
    await testApi.runJobs()
    for (const u of [fam.members.abbu.userId, fam.members.bipul.userId]) {
      const n = await testApi.notifications(u as string)
      const rem = n.notifications.filter((x) => String(x.payload.tag ?? '').startsWith('reminder-'))
      expect(rem).toHaveLength(1)
      expect(rem[0]?.payload.title).toBe('💊 Abbu: Ciprocin 500 mg')
      expect(rem[0]?.payload.body).toBe('১ ট্যাবলেট · খাবারের পরে · সকাল ৮:০০')
    }
  })

  test('E2E-602 follow-up "১ মাস পর" fires the day before at 09:00', async ({ page, visit, testApi }) => {
    await page.goto('/app')
    const r = await page.request.post('/api/v1/records/manual', {
      headers: H,
      data: {
        memberId: fam.members.abbu.memberId,
        type: 'prescription',
        recordDate: '2026-11-09',
        details: { doctorName: 'Dr. Rahman', followUpDays: 30, followUpText: '১ মাস পর দেখা করবেন', medicines: [] },
      },
    })
    const id = ((await r.json()) as { id: string }).id
    await visit(`/app/records/${id}`)
    await page.getByRole('button', { name: 'রিমাইন্ডার দিন' }).click()
    const sheet = page.getByRole('dialog', { name: 'রিমাইন্ডার দেবেন?' })
    await expect(sheet.getByLabel(/৯ ডিসেম্বর ২০২৬ ডাক্তারের কাছে আবার যাওয়া/)).toBeChecked()
    await sheet.getByRole('button', { name: 'রিমাইন্ডার দিন' }).click()
    await expect(page.getByText('রিমাইন্ডার দেওয়া হলো')).toBeVisible()
    await clockTo(page, '2026-12-08T08:59:00+06:00')
    await testApi.runJobs()
    expect((await testApi.notifications(fam.members.abbu.userId as string)).notifications).toHaveLength(0)
    await clockTo(page, '2026-12-08T09:00:00+06:00')
    await testApi.runJobs()
    const n = (await testApi.notifications(fam.members.abbu.userId as string)).notifications
    expect(n).toHaveLength(1)
    expect(n[0]?.payload.body).toContain('আগামীকাল')
  })

  test('E2E-603 pause/resume; editing family time slots moves the next delivery', async ({
    page,
    visit,
    checkPage,
  }) => {
    await page.goto('/app')
    const r = await page.request.post('/api/v1/records/manual', {
      headers: H,
      data: {
        memberId: fam.members.abbu.memberId,
        type: 'prescription',
        recordDate: '2026-11-09',
        details: {
          medicines: [
            {
              rawText: 'Tab. Osartil 50 mg',
              brand: 'Osartil',
              strength: '50 mg',
              dosePattern: '1+0+0',
              isContinuing: true,
            },
          ],
        },
      },
    })
    const id = ((await r.json()) as { id: string }).id
    const detail = (await (await page.request.get(`/api/v1/records/${id}`)).json()) as { medicines: { id: string }[] }
    await page.request.post(`/api/v1/reminders/from-record/${id}`, {
      headers: H,
      data: { prescriptionItemIds: [detail.medicines[0]?.id] },
    })
    await visit('/app/reminders')
    await page.getByRole('radio', { name: 'সামনে' }).click()
    const row = page.locator('li', { hasText: 'Osartil 50 mg' })
    await expect(row).toContainText('সকাল ৮:০০')
    await checkPage()
    await row.getByRole('button', { name: /আরও অপশন/ }).click()
    await page.locator('[role=menuitem], [role=dialog] button').filter({ hasText: 'থামিয়ে রাখুন' }).first().click()
    await expect(page.getByText('রিমাইন্ডার থামানো হলো')).toBeVisible()
    await page.getByRole('radio', { name: 'থামানো' }).click()
    await expect(page.locator('li', { hasText: 'Osartil 50 mg' })).toBeVisible()
    await chooseMenuItemIn(page, 'Osartil 50 mg', 'আবার চালু করুন')
    await expect(page.getByText('রিমাইন্ডার আবার চালু হলো')).toBeVisible()
    await visit('/app/settings?section=notifications')
    await page.getByLabel('সকাল', { exact: true }).fill('07:30')
    await page.getByRole('button', { name: 'সময় সেভ করুন' }).click()
    await expect(page.getByText('রিমাইন্ডারের সময় সেভ হয়েছে')).toBeVisible()
    await visit('/app/reminders')
    await page.getByRole('radio', { name: 'সামনে' }).click()
    await expect(page.locator('li', { hasText: 'Osartil 50 mg' })).toContainText('সকাল ৭:৩০')
  })

  test.describe('iPhone not installed', () => {
    test.use({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
    test('E2E-604 notification permission UX: iOS Safari shows the install guide instead of a permission prompt', async ({
      page,
      visit,
    }) => {
      await visit('/app/reminders')
      await expect(page.getByTestId('ios-install-guide')).toBeVisible()
      await expect(page.getByRole('button', { name: 'নোটিফিকেশন চালু করুন' })).toHaveCount(0)
      await page.getByRole('button', { name: 'নতুন রিমাইন্ডার' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
    })
  })

  test('reminder screens fit small phones @layout', async ({ visit }) => {
    await visit('/app/reminders')
    await visit('/app/settings')
  })
})

async function chooseMenuItemIn(page: import('@playwright/test').Page, rowText: string, item: string) {
  await page
    .locator('li', { hasText: rowText })
    .getByRole('button', { name: /আরও অপশন/ })
    .click()
  await page.locator('[role=menuitem], [role=dialog] button').filter({ hasText: item }).first().click()
}
void chooseMenuItem
