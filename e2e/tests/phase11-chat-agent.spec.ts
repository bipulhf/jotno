import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

let fam: { records: { abbuRx: string } }

test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  fam = await testApi.seed<typeof fam>('family_with_records')
  await setLang(context, 'bn')
  await loginViaApi(page, PHONES.bipul)
})

async function ask(page: Page, q: string) {
  await page.getByLabel('আপনার প্রশ্ন').fill(q)
  await page.getByRole('button', { name: 'পাঠান' }).click()
  await expect(page.getByRole('button', { name: 'পাঠান' })).toBeVisible({ timeout: 20_000 })
}
const lastAnswer = (page: Page) => page.getByRole('list', { name: 'কথোপকথন' }).locator('> li').last()

test.describe('@phase11 agentic chat', () => {
  test('E2E-1101 the assistant shows its steps, prepares a reminder and sets it only after Confirm @critical', async ({
    page,
    visit,
  }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, 'আব্বুর রাতের ওষুধের রিমাইন্ডার দাও')
    const answer = lastAnswer(page)
    await expect(answer.getByText(/জিনিস দেখে উত্তর দিয়েছি/)).toBeVisible()
    await expect(answer).toContainText('ডাক্তারের পরামর্শ নিন')
    const card = answer.getByRole('article', { name: 'রিমাইন্ডার' })
    await expect(card).toContainText('দেখে নিশ্চিত করুন')
    await expect(card).toContainText('Abbu')

    // not set yet
    await visit('/app/reminders')
    await expect(page.getByText(/রাতের ওষুধ/)).toHaveCount(0)

    await page.goBack()
    const again = lastAnswer(page).getByRole('article', { name: 'রিমাইন্ডার' })
    await again.getByRole('button', { name: 'নিশ্চিত করুন' }).click()
    await expect(again).toContainText('হয়ে গেছে')
    await visit('/app/reminders')
    await expect(page.getByText(/রাতের ওষুধ/).first()).toBeVisible()
  })

  test('E2E-1102 a prepared doctor link can be cancelled and then never happens', async ({ page, visit }) => {
    await visit('/app/ask?mode=chat')
    await ask(page, 'আব্বুর ডাক্তারকে দেখানোর লিংক বানাও')
    const card = lastAnswer(page).getByRole('article', { name: 'ডাক্তারের লিংক' })
    await card.getByRole('button', { name: 'বাতিল' }).click()
    await expect(card).toContainText('বাতিল করা হয়েছে')
    await expect(card.getByRole('button', { name: 'নিশ্চিত করুন' })).toHaveCount(0)
  })
})

test.describe('@phase11 asking about chosen records', () => {
  test('E2E-1103 records attached from the picker are answered from and shown with the question', async ({
    page,
    visit,
  }) => {
    await visit('/app/ask?mode=chat')
    await page.getByRole('button', { name: 'রেকর্ড যোগ করুন' }).click()
    const sheet = page.getByRole('dialog', { name: 'রেকর্ড নিয়ে প্রশ্ন' })
    await sheet.getByLabel('সদস্য, ডাক্তার বা ধরন দিয়ে খুঁজুন').fill('Farhana')
    await sheet.getByRole('list', { name: 'রেকর্ড নিয়ে প্রশ্ন' }).getByRole('button').first().click()
    await sheet.getByRole('button', { name: /টি যোগ করুন$/ }).click()

    const composer = page.getByRole('list', { name: 'যোগ করা রেকর্ড' })
    await expect(composer).toContainText('Abbu')
    await ask(page, 'এতে কী আছে?')
    // the composer is empty again; only the question keeps its records
    await expect(composer).toHaveCount(1)
    const conversation = page.getByRole('list', { name: 'কথোপকথন' })
    await expect(conversation.getByRole('list', { name: 'যোগ করা রেকর্ড' })).toContainText('Abbu')
    const answer = lastAnswer(page)
    await expect(answer).toContainText('আপনার যুক্ত করা রেকর্ডে যা আছে')
    await expect(answer).toContainText('Osartil')
    await expect(answer.getByRole('button', { name: /Abbu/ }).first()).toBeVisible()
  })

  test('E2E-1104 "Ask about this record" opens a chat with the record attached', async ({ page, visit }) => {
    await visit(`/app/records/${fam.records.abbuRx}`)
    // laptop: a button beside the record; phone: in the ⋮ menu
    const action = page.getByRole('button', { name: 'এই রেকর্ড নিয়ে প্রশ্ন করুন' })
    if (!(await action.first().isVisible())) await page.getByRole('button', { name: 'আরও অপশন' }).first().click()
    await action.filter({ visible: true }).first().click()
    await expect(page).toHaveURL(/\/app\/ask\?mode=chat$/)
    const composer = page.getByRole('list', { name: 'যোগ করা রেকর্ড' })
    await expect(composer).toContainText('Abbu')
    await composer.getByRole('button', { name: /সরান$/ }).click()
    await expect(composer).toHaveCount(0)
  })
})
