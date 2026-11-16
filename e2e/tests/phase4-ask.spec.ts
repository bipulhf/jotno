import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = { familyId: string; records: Record<string, string>; members: Record<string, { memberId: string }> }

let fam: Fam
test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<Fam>('family_with_records')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

async function ask(page: Page, q: string) {
  await page.getByLabel('আপনার প্রশ্ন').fill(q)
  await page.getByRole('button', { name: 'পাঠান' }).click()
  // the Stop button is replaced by Send again when the answer is complete
  await expect(page.getByRole('button', { name: 'পাঠান' })).toBeVisible({ timeout: 20_000 })
}
const lastAnswer = (page: Page) => page.getByRole('list', { name: 'কথোপকথন' }).locator('> li').last()

test.describe('@phase4 search & ask', () => {
  test('E2E-401 Results mode: "napa" and "নাপা" find the pharmacy entry; member and date filters @critical', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit('/app/ask?mode=results')
    const box = page.getByRole('searchbox', { name: 'রেকর্ডে খুঁজুন' })
    await expect(box).toBeFocused()
    await box.fill('napa')
    const results = page.getByRole('list', { name: 'খোঁজার ফলাফল' })
    await expect(results.getByRole('link', { name: /Napa Extra/ })).toBeVisible()
    await expect(results.locator('mark').first()).toHaveText(/napa/i)
    await box.fill('নাপা')
    await expect(results.getByRole('link', { name: /Napa Extra/ })).toBeVisible()
    await checkPage()
    // member filter: only Ayaan's syrup remains
    await box.fill('napa')
    await page.getByRole('button', { name: 'সদস্য' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ayaan' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'ফলাফল দেখুন' }).click()
    await expect(results.getByRole('link', { name: /Napa syrup/ })).toBeVisible()
    await expect(results.getByRole('link', { name: /Napa Extra/ })).toHaveCount(0)
    // date filter: last 30 days keeps the November entry
    await page.getByRole('button', { name: 'সদস্য · ১' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ayaan' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'ফলাফল দেখুন' }).click()
    await page.getByRole('button', { name: 'তারিখ' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'গত ৩০ দিন' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'ফলাফল দেখুন' }).click()
    await expect(results.getByRole('link', { name: /Napa Extra/ })).toBeVisible()
    // the search is remembered
    await page.goto('/app/ask?mode=results')
    await expect(page.getByRole('button', { name: 'napa' })).toBeVisible()
  })

  test('E2E-402 Chat (bn): HbA1c trend → Bangla answer, inline chart, citation chips open the record @critical', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, 'আম্মুর HbA1c কেমন বদলেছে?')
    const answer = lastAnswer(page)
    await expect(answer).toContainText('HbA1c')
    await expect(answer).toContainText(/কমেছে|বেড়েছে|একই আছে/)
    await expect(answer.getByRole('img', { name: /HbA1c/ })).toBeVisible()
    const chips = answer.getByRole('button', { name: /Ammu/ })
    await expect(chips.first()).toBeVisible()
    expect(await chips.count()).toBeGreaterThanOrEqual(2)
    await checkPage()
    await chips.first().click()
    await expect(page.getByRole('dialog').getByRole('heading', { level: 2, name: /HbA1c/ })).toBeVisible()
  })

  test('E2E-403 Chat (en): "Show Abbu\'s last ECG report" cites the ECG', async ({ page, visit }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, "Show Abbu's last ECG report")
    const chip = lastAnswer(page).getByRole('button', { name: /Abbu/ }).first()
    await chip.click()
    await expect(page.getByRole('dialog').getByRole('heading', { level: 2, name: /ECG/i })).toBeVisible()
  })

  test('E2E-409 an answer can be rated helpful, taken back, and the rating stays after reload', async ({
    page,
    visit,
  }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, "Show Abbu's last ECG report")
    const up = () => lastAnswer(page).getByRole('button', { name: 'উত্তরটি কাজে লেগেছে' })
    const down = () => lastAnswer(page).getByRole('button', { name: 'কাজে লাগেনি' })
    await expect(up()).toHaveAttribute('aria-pressed', 'false')
    await up().click()
    await expect(up()).toHaveAttribute('aria-pressed', 'true')
    await down().click()
    await expect(down()).toHaveAttribute('aria-pressed', 'true')
    await expect(up()).toHaveAttribute('aria-pressed', 'false')
    await page.reload()
    await expect(down()).toHaveAttribute('aria-pressed', 'true')
    await down().click()
    await expect(down()).toHaveAttribute('aria-pressed', 'false')
  })

  test('E2E-410 the connection drops while asking: the answer is still shown and the question is not asked twice', async ({
    page,
    visit,
    consoleErrors,
  }) => {
    await visit('/app/ask?mode=chat')
    // the question reaches the server, but nothing comes back to the phone
    await page.route(
      '**/api/v1/chat/threads/*/messages',
      async (route) => {
        await route.fetch()
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await page.getByLabel('আপনার প্রশ্ন').fill("Show Abbu's last ECG report")
    await page.getByRole('button', { name: 'পাঠান' }).click()
    await expect(lastAnswer(page)).toContainText('ECG', { timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'পাঠান' })).toBeVisible()
    await expect(page.getByLabel('আপনার প্রশ্ন')).toHaveValue('')
    await expect(page.getByRole('list', { name: 'কথোপকথন' }).locator('> li')).toHaveCount(2)
    // the browser reports the dropped connection itself; nothing else may be logged
    expect(consoleErrors.filter((e) => !/^Failed to load resource/.test(e))).toEqual([])
    consoleErrors.length = 0
  })

  test('E2E-411 a chat opened while its answer is still being written waits for it, with Stop', async ({
    page,
    visit,
  }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, "Show Abbu's last ECG report")
    await expect(page).toHaveURL(/thread=/)
    // opened again while the answer is being written: the server says so once, then has the answer
    let first = true
    await page.route('**/api/v1/chat/threads/*', async (route) => {
      if (route.request().method() !== 'GET' || !first) return route.fallback()
      first = false
      const res = await route.fetch()
      const body = (await res.json()) as { messages: unknown[] }
      await route.fulfill({ response: res, json: { ...body, answering: true, messages: body.messages.slice(0, 1) } })
    })
    await page.reload()
    await expect(page.getByText('উত্তর এখনো লেখা হচ্ছে। তৈরি হলে এখানেই দেখতে পাবেন।')).toBeVisible()
    await expect(page.getByRole('button', { name: 'উত্তর থামান' })).toBeVisible()
    await expect(lastAnswer(page)).toContainText('ECG', { timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'পাঠান' })).toBeVisible()
  })

  test('E2E-404 Chat cost question returns the spending total with sources', async ({ page, visit }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, 'How much did we spend in 2026?')
    const answer = lastAnswer(page)
    await expect(answer).toContainText(/৳[\d,]+/)
    await expect(answer.getByRole('button', { name: /২০২৬/ }).first()).toBeVisible()
  })

  test('E2E-405 a private record is never cited for the owner, even when asked directly', async ({ page, visit }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, "Show Abbu's Sergel medicine")
    const answer = lastAnswer(page)
    await expect(answer).not.toContainText('Sergel')
    // the private Sergel entry is dated 2 Nov 2026
    await expect(answer.getByRole('button', { name: /Abbu · ২ নভে/ })).toHaveCount(0)
  })

  test('E2E-406 quota at 29/30: meter visible; the 31st question shows the limit sheet', async ({
    page,
    visit,
    testApi,
  }) => {
    await testApi.seed('quota_almost_full')
    await visit('/app/ask?mode=chat')
    await expect(page.getByRole('meter', { name: 'AI প্রশ্ন' })).toBeVisible()
    await ask(page, 'napa')
    await page.getByLabel('আপনার প্রশ্ন').fill('napa again')
    await page.getByRole('button', { name: 'পাঠান' }).click()
    const sheet = page.getByRole('dialog', { name: 'এ মাসের AI প্রশ্ন শেষ' })
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: '‘খুঁজুন’-এ যান' }).click()
    await expect(page).toHaveURL(/mode=results/)
  })

  test('E2E-407 threads drawer: new chat, reopen the old thread with its history', async ({ page, visit }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, "Show Abbu's last ECG report")
    await expect(page).toHaveURL(/thread=/)
    await page.getByRole('button', { name: 'আগের চ্যাট' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'নতুন চ্যাট' }).click()
    await expect(page.getByText('পরিবারের রেকর্ড নিয়ে বাংলা বা ইংরেজিতে প্রশ্ন করুন।')).toBeVisible()
    await ask(page, 'How much did we spend in 2026?')
    await page.getByRole('button', { name: 'আগের চ্যাট' }).click()
    const list = page.getByRole('dialog')
    await expect(list.getByRole('button', { name: /^Show Abbu's last ECG/ })).toBeVisible()
    await list.getByRole('button', { name: /^Show Abbu's last ECG/ }).click()
    await expect(page.getByRole('list', { name: 'কথোপকথন' })).toContainText("Show Abbu's last ECG report")
    await expect(page.getByRole('list', { name: 'কথোপকথন' })).not.toContainText('How much did we spend')
  })

  test('E2E-408 interaction question ends with the doctor/pharmacist line in the question language', async ({
    page,
    visit,
  }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, 'আব্বু কি নতুন ওষুধ একসাথে খেতে পারবে?')
    await expect(lastAnswer(page).locator('p').last()).toHaveText('এ বিষয়ে আপনার ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।')
    await ask(page, 'Can Abbu take this together with his current medicines?')
    await expect(lastAnswer(page).locator('p').last()).toHaveText('Please confirm with your doctor or pharmacist.')
  })

  test('saved Bangla answer with a list, a table and a chart fits a 320 px phone @layout', async ({
    page,
    visit,
    testApi,
  }) => {
    await testApi.reset()
    const s = await testApi.seed<{ threadId: string }>('chat_history')
    await loginViaApi(page, PHONES.bipul)
    await visit(`/app/ask?mode=chat&thread=${s.threadId}`)
    const answer = lastAnswer(page)
    await expect(answer.getByRole('region', { name: 'টেবিল' }).getByRole('table')).toBeVisible()
    await expect(answer.getByRole('img', { name: /HbA1c/ })).toBeVisible()
    expect(await answer.getByRole('button', { name: /Ammu/ }).count()).toBeGreaterThanOrEqual(2)
  })

  test('ask screens fit small phones @layout', async ({ visit, page }) => {
    await visit('/app/ask?mode=results')
    await page.getByRole('searchbox').fill('napa')
    await expect(page.getByRole('list', { name: 'খোঁজার ফলাফল' })).toBeVisible()
    await visit('/app/ask?mode=chat')
    await ask(page, 'আম্মুর HbA1c কেমন বদলেছে?')
    void fam
  })
})
