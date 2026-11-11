import { expect, test } from '../support/fixtures'
import { chooseMenuItem } from '../support/records'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = { familyId: string; records: Record<string, string>; members: Record<string, { memberId: string }> }
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const H = { 'x-jotno': '1', origin: BASE }

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_with_records')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

const m = (k: string) => fam.members[k]?.memberId as string

test.describe('@phase5 health tracking', () => {
  test('E2E-501 Medicines tab: current vs past; mark as stopped @critical', async ({ page, visit, checkPage }) => {
    await visit(`/app/family/${m('abbu')}?tab=medicines`)
    const current = page.getByRole('region', { name: 'এখন খাচ্ছেন' })
    await expect(current).toContainText('Osartil')
    await expect(current).toContainText('Ecosprin')
    await checkPage()
    await current.locator('li', { hasText: 'Osartil' }).getByRole('button', { name: 'খাওয়া বন্ধ করেছি' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'খাওয়া বন্ধ করেছি' }).click()
    await expect(page.getByText('বন্ধ হিসেবে রাখা হলো')).toBeVisible()
    await expect(current).not.toContainText('Osartil')
    await expect(page.getByRole('region', { name: 'আগে খেয়েছেন' })).toContainText('Osartil')
    // Ammu's finished courses are listed as past, grouped by generic
    await visit(`/app/family/${m('ammu')}?tab=medicines`)
    await expect(page.getByRole('region', { name: 'আগে খেয়েছেন' })).toBeVisible()
  })

  test('E2E-502 Lab trend: mixed units on one scale; table view; tap a point opens the report', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit(`/app/family/${m('ammu')}?tab=tests`)
    await page.getByRole('link', { name: /খালি পেটে রক্তের গ্লুকোজ/ }).click()
    await expect(page).toHaveURL(/tests\/glucose_fasting/)
    await expect(page.getByRole('group', { name: /খালি পেটে|Fasting/ })).toBeVisible()
    await checkPage()
    await page.getByRole('radio', { name: 'টেবিল' }).click()
    const rows = page.getByRole('table').locator('tbody tr')
    await expect(rows).toHaveCount(6)
    const units = await rows.locator('td:nth-child(2)').allTextContents()
    expect(new Set(units.map((u) => u.trim().split(' ').pop())).size).toBe(1)
    await page.getByRole('radio', { name: 'চার্ট' }).click()
    await page.getByRole('button', { name: /২৮ অক্টোবর ২০২৬/ }).click()
    await page.getByRole('status').getByRole('link', { name: 'রিপোর্ট দেখুন' }).click()
    await expect(page).toHaveURL(new RegExp(`/app/records/${fam.records.ammuLab5}`))
  })

  test('E2E-503 Spending: totals by month, member, category and illness; claimable filter', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit('/app/family')
    await page.getByRole('button', { name: /চিকিৎসার খরচ/ }).click()
    await expect(page).toHaveURL(/\/app\/spending/)
    await expect(page.getByRole('heading', { name: 'সদস্য অনুযায়ী' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'খাত অনুযায়ী' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'অসুখ অনুযায়ী' })).toBeVisible()
    await checkPage()
    await page.getByRole('button', { name: /দাবি করা বাকি/ }).click()
    const claim = page.locator('li', { hasText: 'Labaid Cardiac Hospital' })
    await expect(claim).toBeVisible()
    await claim.getByRole('button', { name: 'দাবি করা হয়েছে' }).click()
    await expect(page.getByText('দাবি করা হয়েছে হিসেবে রাখা হলো')).toBeVisible()
    await expect(page.locator('li', { hasText: 'Labaid Cardiac Hospital' })).toHaveCount(0)
  })

  test('E2E-504 EPI tracking for Ayaan: schedule from DOB, overdue dose, mark Penta-1 given', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit(`/app/family/${m('ayaan')}?tab=vaccines`)
    await page.getByLabel('সরকারি টিকাসূচি (ইপিআই) দেখান').check()
    const schedule = page.getByRole('region', { name: 'ইপিআই টিকাসূচি' })
    // 6-week visit (Penta-1, OPV-1, PCV-1, fIPV-1) is late; later Penta doses wait for it
    const sixWeeks = schedule.getByRole('article').filter({ hasText: 'পেন্টাভ্যালেন্ট, ১ম ডোজ' })
    await expect(sixWeeks).toContainText('দেরি হয়েছে')
    await expect(schedule.getByRole('article').filter({ hasText: 'পেন্টাভ্যালেন্ট, ২য় ডোজ' })).toContainText(
      'আগের ডোজের পরে',
    )
    await checkPage()
    await sixWeeks.getByRole('button', { name: 'এই দিনের সব টিকা দেওয়া হয়েছে' }).click()
    await page.getByRole('dialog').getByLabel('কোথায়', { exact: false }).fill('Upazila Health Complex')
    await page.getByRole('dialog').getByRole('button', { name: 'সেভ করুন' }).click()
    await expect(page.getByText('টিকার রেকর্ড হিসেবে রাখা হলো')).toBeVisible()
    await expect(schedule.getByRole('article').filter({ hasText: 'পেন্টাভ্যালেন্ট, ১ম ডোজ' })).toHaveCount(0)
    await schedule.getByText(/দেওয়া হয়ে গেছে/).click()
    await expect(schedule.getByText('পেন্টাভ্যালেন্ট, ১ম ডোজ')).toBeVisible()
    await page.goto(`/app/records?member=${m('ayaan')}&type=vaccination`)
    await expect(page.getByRole('link', { name: /পেন্টাভ্যালেন্ট/ }).first()).toBeVisible()
  })

  test('E2E-505 Doctors & hospitals: merge two duplicate doctors', async ({ page, visit }) => {
    for (const doctorName of ['Dr. Kamrul Islam', 'Kamrul Islam (Medicine)']) {
      await page.request.post('/api/v1/records/manual', {
        headers: H,
        data: {
          memberId: m('bipul'),
          type: 'prescription',
          recordDate: '2026-09-01',
          details: { doctorName, medicines: [{ rawText: 'Tab. Ace 500 mg' }] },
        },
      })
    }
    await visit('/app/directory')
    await chooseMenuItem(page, 'একই নাম মিলিয়ে দিন')
    await page.getByLabel(/^Dr\. Kamrul Islam/).check()
    await page.getByLabel(/^Kamrul Islam \(Medicine\)/).check()
    await page.getByRole('button', { name: /বাছাই করা ২টি একসাথে করুন/ }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Dr. Kamrul Islam' }).click()
    await dialog.getByRole('button', { name: 'একসাথে করুন', exact: true }).click()
    await expect(page.getByText('একসাথে করা হলো')).toBeVisible()
    await expect(page.getByText('Kamrul Islam (Medicine)')).toHaveCount(0)
    await expect(page.locator('li', { hasText: 'Dr. Kamrul Islam' })).toContainText('২ বার দেখিয়েছেন')
    // tapping the doctor lists both visits, each opening its record
    await page.getByRole('button', { name: /Dr\. Kamrul Islam/ }).click()
    const sheet = page.getByRole('dialog', { name: 'Dr. Kamrul Islam' })
    await expect(sheet.getByRole('link')).toHaveCount(2)
    await sheet.getByRole('link').first().click()
    await expect(page).toHaveURL(/\/app\/records\/[0-9a-f-]{36}$/)
  })

  test('health screens fit small phones @layout', async ({ visit }) => {
    await visit(`/app/family/${m('ammu')}?tab=tests`)
    await visit(`/app/family/${m('ammu')}/tests/hba1c`)
    await visit('/app/spending')
    await visit(`/app/family/${m('ayaan')}?tab=vaccines`)
  })
})
