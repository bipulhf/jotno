import type { FamilyDto } from '../../packages/shared/src/types/api'
import { expect, test } from '../support/fixtures'
import { chooseFiles, chooseMenuItem, DOCS, openAddSheet, saveDraftsAsFiles } from '../support/records'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = { familyId: string; members: Record<'bipul' | 'nusrat' | 'abbu' | 'ammu' | 'ayaan', { memberId: string }> }
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const H = { 'x-jotno': '1', origin: BASE }

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_basic')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

test.describe('@phase2 records core', () => {
  test('E2E-201 camera scan: two pages, rotate, reorder, upload → To review @critical', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit('/app')
    await openAddSheet(page)
    await page.getByRole('dialog').getByRole('radio', { name: 'Ammu' }).click()
    await chooseFiles(page, /ক্যামেরায় স্ক্যান করুন/, ['page-a.jpg'])
    await expect(page.getByRole('heading', { name: 'পাতাটি কেটে নিন' })).toBeVisible()
    await page.getByRole('button', { name: 'ঘোরান' }).click()
    await page.getByRole('button', { name: 'পাতাটি নিন' }).click()
    await expect(page.getByRole('heading', { name: 'আপনার পাতাগুলো' })).toBeVisible()
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'আরেকটি পাতা যোগ করুন' }).click()
    await (await chooser).setFiles(`${DOCS}/page-b.jpg`)
    await page.getByRole('button', { name: 'পাতাটি নিন' }).click()
    await expect(page.getByTestId('page-strip').getByRole('listitem')).toHaveCount(2)
    await checkPage()
    // reorder with the keyboard sensor: move page 1 after page 2
    await page.getByRole('button', { name: '১ নম্বর পাতা সরিয়ে বসান' }).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    await page
      .getByRole('radio', { name: 'প্রেসক্রিপশন' })
      .or(page.getByRole('button', { name: 'প্রেসক্রিপশন' }))
      .first()
      .click()
    await page.getByRole('button', { name: '২টি পাতা আপলোড করুন' }).click()
    await expect(page).toHaveURL(/\/app\/?$/)
    // the toast at the start says "being read" too; the pill's link appears only once the pages have arrived,
    // and loading another page before that would cut the upload short
    await expect(page.getByRole('link', { name: /পড়া হচ্ছে… দেখতে চাপুন/ })).toBeVisible({ timeout: 15_000 })
    await page.goto('/app/review')
    await expect(page.getByRole('heading', { name: 'পড়া হচ্ছে' })).toBeVisible()
    await expect(page.getByText('Ammu').first()).toBeVisible()
  })

  test('E2E-202 three photos as separate documents → three drafts', async ({ page, visit, testApi }) => {
    await visit('/app')
    await openAddSheet(page)
    await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, ['photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg'])
    await page.getByRole('button', { name: 'আলাদা আলাদা ডকুমেন্ট' }).click()
    await expect(page.getByText(/পড়া হচ্ছে… দেখতে চাপুন/)).toBeVisible({ timeout: 20_000 })
    await page.goto('/app/review')
    await expect(page.getByRole('heading', { name: 'পড়া হচ্ছে' })).toBeVisible()
    await expect(page.locator('li', { hasText: 'পড়া হচ্ছে…' })).toHaveCount(3)
    await testApi.runJobs()
    await saveDraftsAsFiles(page)
    await page.goto('/app/records')
    await expect(page.getByRole('link', { name: /অন্যান্য/ })).toHaveCount(3)
  })

  test('E2E-203 3-page PDF → viewer shows 3 pages', async ({ page, visit, testApi }) => {
    await visit('/app')
    await openAddSheet(page)
    await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, ['lab-3page.pdf'])
    await expect(page.getByText(/পড়া হচ্ছে… দেখতে চাপুন/)).toBeVisible({ timeout: 20_000 })
    await testApi.runJobs()
    await saveDraftsAsFiles(page)
    await page.goto('/app/records')
    await page
      .getByRole('link', { name: /টেস্ট রিপোর্ট/ })
      .first()
      .click()
    await expect(page.getByText('১ / ৩')).toBeVisible()
  })

  test('10-page PDF upload completes on a phone', async ({ page, visit, testApi }) => {
    await visit('/app')
    await openAddSheet(page)
    await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, ['lab-10page.pdf'])
    await expect(page.getByText(/পড়া হচ্ছে… দেখতে চাপুন/)).toBeVisible({ timeout: 30_000 })
    await testApi.runJobs()
    await saveDraftsAsFiles(page)
    await page.goto('/app/records')
    await page
      .getByRole('link', { name: /টেস্ট রিপোর্ট/ })
      .first()
      .click()
    await expect(page.getByText('১ / ১০')).toBeVisible()
  })

  test('E2E-204 pharmacy entry appears in timeline with member tab @critical', async ({ page, visit, checkPage }) => {
    await visit('/app')
    await openAddSheet(page)
    await page.getByRole('dialog').getByRole('radio', { name: 'Ayaan' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /ফার্মেসির ওষুধ/ })
      .click()
    await expect(page).toHaveURL(/\/app\/add\/pharmacy/)
    await page.getByRole('combobox', { name: 'ওষুধের নাম' }).fill('নাপা')
    await page.getByRole('option', { name: /Napa 500 mg/ }).click()
    await page.getByRole('button', { name: 'জ্বর' }).click()
    await checkPage()
    await page.getByRole('button', { name: 'ওষুধ সেভ করুন' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Napa 500 mg')
    await expect(page.getByText('Paracetamol')).toBeVisible()
    await page.goto('/app/records')
    const card = page.getByRole('link', { name: /Napa 500 mg/ })
    await expect(card).toContainText('Ayaan')
    await checkPage()
  })

  test('E2E-205 manual bill with claim status', async ({ page, visit }) => {
    await visit(`/app/add/manual?type=bill&member=${fam.members.bipul.memberId}`)
    await page.getByLabel('দোকান, হাসপাতাল বা ল্যাব').fill('Popular Diagnostic')
    await page.getByRole('button', { name: 'খরচ যোগ করুন' }).click()
    await page.getByLabel('খরচ', { exact: true }).fill('HbA1c')
    await page.getByLabel('টাকা (৳)').fill('১২০০')
    await page.getByRole('group', { name: 'ধরন' }).getByRole('button', { name: 'টেস্ট' }).click()
    await page.getByRole('button', { name: 'দাবি করা যাবে' }).click()
    await page.getByRole('button', { name: 'রেকর্ড সেভ করুন' }).click()
    await expect(page.getByText('৳১,২০০').first()).toBeVisible()
    await expect(page.getByText('দাবি করা যাবে')).toBeVisible()
  })

  test('E2E-206 record viewer: pages, full screen, download', async ({ page, testApi, visit }) => {
    await page.goto('/app')
    const pdf = await page.request.post('/api/v1/uploads/init', {
      headers: H,
      data: {
        memberId: fam.members.bipul.memberId,
        grouping: 'one',
        files: [
          {
            name: 'lab-3page.pdf',
            size: (await import('node:fs')).statSync(`${DOCS}/lab-3page.pdf`).size,
            mime: 'application/pdf',
          },
        ],
      },
    })
    const init = (await pdf.json()) as { records: { recordId: string; files: { putUrl: string }[] }[] }
    const rec = init.records[0]!
    await page.request.put(rec.files[0]!.putUrl, {
      data: (await import('node:fs')).readFileSync(`${DOCS}/lab-3page.pdf`),
      headers: { 'content-type': 'application/pdf' },
    })
    await page.request.post('/api/v1/uploads/complete', { headers: H, data: { recordIds: [rec.recordId] } })
    await testApi.runJobs()
    await saveDraftsAsFiles(page)
    await visit(`/app/records/${rec.recordId}`)
    await expect(page.getByText('১ / ৩')).toBeVisible()
    await page.getByRole('button', { name: 'পরের পাতা' }).click()
    await expect(page.getByText('২ / ৩')).toBeVisible()
    await page.getByRole('button', { name: 'পুরো স্ক্রিনে দেখুন' }).click()
    await expect(page.getByRole('button', { name: 'পুরো স্ক্রিন বন্ধ করুন' })).toBeVisible()
    const href = await page.getByRole('link', { name: 'মূল ফাইল ডাউনলোড করুন' }).getAttribute('href')
    expect(href).toContain('variant=original')
    const dl = await page.request.get(href!, { maxRedirects: 0 })
    expect(dl.status()).toBe(302)
    await page.getByRole('button', { name: 'পুরো স্ক্রিন বন্ধ করুন' }).click()
  })

  test('E2E-207 episodes: create, add records, totals', async ({ page, visit }) => {
    await page.goto('/app')
    const bill = await page.request.post('/api/v1/records/manual', {
      headers: H,
      data: {
        memberId: fam.members.ammu.memberId,
        type: 'bill',
        recordDate: '2026-08-20',
        details: { bill: { items: [{ description: 'Platelet count', amount: 450, category: 'tests' }] } },
      },
    })
    const billId = ((await bill.json()) as { id: string }).id
    await visit('/app/records?view=episodes')
    await page.getByRole('button', { name: 'নতুন অসুখ' }).click()
    await page.getByRole('dialog').getByRole('radio', { name: 'Ammu' }).click()
    await page.getByRole('dialog').getByLabel('নাম').fill('আম্মুর ডেঙ্গু')
    await page.getByRole('dialog').getByRole('button', { name: 'সেভ করুন' }).click()
    await expect(page.getByRole('link', { name: /আম্মুর ডেঙ্গু/ })).toBeVisible()
    await page.goto(`/app/records/${billId}`)
    await chooseMenuItem(page, 'একটি অসুখে যোগ করুন')
    await page.getByRole('button', { name: /আম্মুর ডেঙ্গু/ }).click()
    await expect(page.getByText('অসুখে যোগ হয়েছে')).toBeVisible()
    await page.goto('/app/records?view=episodes')
    await page.getByRole('link', { name: /আম্মুর ডেঙ্গু/ }).click()
    await expect(page.getByText('৳৪৫০')).toBeVisible()
    await expect(page.getByText('১টি রেকর্ড').first()).toBeVisible()
  })

  test('E2E-208 privacy: Abbu makes his record private → owner cannot see it @critical', async ({
    page,
    browser,
    baseURL,
  }) => {
    const ctx = await browser.newContext({ baseURL: baseURL! })
    await setLang(ctx, 'bn')
    const abbu = await ctx.newPage()
    await loginViaApi(abbu, PHONES.abbu)
    await abbu.goto('/app')
    const r = await abbu.request.post('/api/v1/records/pharmacy', {
      headers: H,
      data: { memberId: fam.members.abbu.memberId, recordDate: '2026-11-08', medicines: [{ name: 'Seclo 20 mg' }] },
    })
    const id = ((await r.json()) as { id: string }).id
    await abbu.goto(`/app/records/${id}`)
    await chooseMenuItem(abbu, 'প্রাইভেট করুন')
    await abbu.getByRole('dialog').getByRole('button', { name: 'প্রাইভেট করুন' }).click()
    await expect(abbu.getByText('প্রাইভেট', { exact: true })).toBeVisible()
    await ctx.close()

    await page.goto('/app/records')
    await expect(page.getByText(/Seclo/)).toHaveCount(0)
    await page.goto(`/app/records/${id}`)
    await expect(page.getByRole('alert')).toBeVisible()
  })

  test('E2E-209 delete record; storage meter decreases', async ({ page, testApi, visit }) => {
    await visit('/app')
    await openAddSheet(page)
    await chooseFiles(page, /ছবি বা PDF আপলোড করুন/, ['photo-1.jpg'])
    await expect(page.getByText(/পড়া হচ্ছে… দেখতে চাপুন/)).toBeVisible({ timeout: 20_000 })
    await testApi.runJobs()
    await saveDraftsAsFiles(page)
    await page.goto('/app/settings?section=plan')
    const meter = page.getByRole('meter', { name: 'স্টোরেজ' })
    await expect(meter).toBeVisible()
    const before = await page.getByRole('main').textContent()
    await page.goto('/app/records')
    await page.getByRole('link', { name: /অন্যান্য/ }).first().click()
    await chooseMenuItem(page, 'মুছে ফেলুন')
    await page.getByRole('dialog').getByRole('button', { name: 'মুছে ফেলুন' }).click()
    await expect(page).toHaveURL(/\/app\/records/)
    await expect(page.getByText('রেকর্ড মুছে ফেলা হয়েছে')).toBeVisible()
    await page.goto('/app/settings?section=plan')
    await expect(page.getByRole('meter', { name: 'স্টোরেজ' })).toBeVisible()
    await expect(page.getByRole('main')).not.toHaveText(before ?? '')
  })

  test('E2E-210 storage full → upload blocked with explanation', async ({ page, testApi, visit }) => {
    await testApi.seed('quota_storage_full')
    await page.request.post('/api/__test/storage', { data: { familyId: fam.familyId, mb: 500 } })
    await visit('/app')
    await openAddSheet(page)
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /ছবি বা PDF আপলোড করুন/ })
      .click()
    await expect(page.getByRole('heading', { name: 'আপনার স্টোরেজ ভরে গেছে' })).toBeVisible()
    await expect(page.getByRole('meter', { name: 'স্টোরেজ' })).toBeVisible()
  })

  test('records & detail fit small phones @layout', async ({ page, visit }) => {
    await page.goto('/app')
    const r = await page.request.post('/api/v1/records/manual', {
      headers: H,
      data: {
        memberId: fam.members.ammu.memberId,
        type: 'prescription',
        recordDate: '2026-11-01',
        details: {
          doctorName: 'Prof. Dr. Farhana Ahmed Chowdhury',
          doctorSpecialty: 'Cardiology',
          medicines: [
            {
              rawText: 'Tab. Amlodipine Besilate + Olmesartan Medoxomil 5/20 mg',
              dosePattern: '1+0+1',
              durationDays: 30,
            },
          ],
        },
      },
    })
    const id = ((await r.json()) as { id: string }).id
    await visit('/app/records')
    await visit(`/app/records/${id}`)
    await visit(`/app/add/pharmacy?member=${fam.members.ammu.memberId}`)
    void ({} as FamilyDto)
  })

  test('desktop: records list | detail side by side @desktop', async ({ page, visit, checkPage }) => {
    await page.setViewportSize({ width: 1366, height: 860 })
    await page.goto('/app')
    await page.request.post('/api/v1/records/pharmacy', {
      headers: H,
      data: { memberId: fam.members.ammu.memberId, recordDate: '2026-11-08', medicines: [{ name: 'Seclo 20 mg' }] },
    })
    await visit('/app/records')
    const pane = page.getByRole('complementary', { name: 'বাছাই করা রেকর্ড' })
    // the newest record is already open, so the pane is never empty
    await expect(pane.getByRole('heading', { level: 2 }).first()).toBeVisible()
    await page.getByRole('link', { name: /Seclo 20 mg/ }).click()
    await expect(page).toHaveURL(/selected=/)
    await expect(pane.getByRole('heading', { level: 2, name: /Seclo 20 mg/ })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('রেকর্ড')
    await checkPage()
  })
})
