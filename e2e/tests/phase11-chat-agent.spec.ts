import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  await testApi.seed('family_with_records')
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
