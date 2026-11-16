import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

test.beforeEach(async ({ testApi, context, page }) => {
  await testApi.reset()
  await setLang(context, 'bn')
  await page.setViewportSize({ width: 1366, height: 860 })
})

async function ask(page: Page, q: string) {
  await page.getByLabel('আপনার প্রশ্ন').fill(q)
  await page.getByRole('button', { name: 'পাঠান' }).click()
  await expect(page.getByRole('button', { name: 'পাঠান' })).toBeVisible({ timeout: 20_000 })
}

test.describe('@phase12 laptop layout', () => {
  test('E2E-1201 Ask: chat history beside the chat, mode switch in the top bar, results open on the right @desktop', async ({
    page,
    visit,
    checkPage,
    testApi,
  }) => {
    await testApi.seed('family_with_records')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/ask?mode=chat')
    const history = page.getByRole('complementary', { name: 'আগের চ্যাট' })
    await expect(history.getByText('কোনো চ্যাট নেই')).toBeVisible()
    await ask(page, "Show Abbu's last ECG report")
    await expect(history.getByRole('button', { name: /^Show Abbu's last ECG/ })).toBeVisible()
    await history.getByRole('button', { name: 'নতুন চ্যাট' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'কী জানতে চান?' })).toBeVisible()
    await history.getByRole('button', { name: /^Show Abbu's last ECG/ }).click()
    await expect(page.getByRole('list', { name: 'কথোপকথন' })).toContainText("Show Abbu's last ECG report")
    await checkPage()

    await page.getByRole('radio', { name: 'খুঁজুন' }).click()
    await page.getByRole('searchbox', { name: 'রেকর্ডে খুঁজুন' }).fill('napa')
    const results = page.getByRole('list', { name: 'খোঁজার ফলাফল' })
    await results.getByRole('link', { name: /Napa Extra/ }).click()
    await expect(page).toHaveURL(/selected=/)
    const pane = page.getByRole('complementary', { name: 'বাছাই করা রেকর্ড' })
    await expect(pane.getByRole('link', { name: 'পুরো রেকর্ড খুলুন' })).toBeVisible()
    await checkPage()
  })

  test('E2E-1202 add member is a modal; Doctors & hospitals and settings sections are one click away @desktop', async ({
    page,
    visit,
    checkPage,
    testApi,
  }) => {
    await testApi.seed('family_basic')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/family')
    await page.getByRole('button', { name: 'সদস্য যোগ করুন' }).click()
    const dialog = page.getByRole('dialog', { name: 'সদস্য যোগ করুন' })
    await dialog.getByLabel('নাম', { exact: true }).fill('Mina')
    await dialog.getByRole('button', { name: 'অন্যান্য…' }).click()
    await dialog.getByRole('button', { name: 'বোন' }).click()
    await dialog.getByRole('button', { name: 'পরিবারে যোগ করুন' }).click()
    await expect(dialog.getByText('Mina-কে পরিবারে যোগ করা হয়েছে')).toBeVisible()
    await dialog.getByRole('button', { name: 'হয়ে গেছে' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page).toHaveURL(/\/app\/family$/)
    await expect(page.getByRole('link', { name: /Mina/ })).toBeVisible()

    const nav = page.getByRole('navigation', { name: 'মূল নেভিগেশন' }).last()
    await nav.getByRole('link', { name: 'ডাক্তার ও হাসপাতাল' }).click()
    await expect(page).toHaveURL(/\/app\/directory/)

    await visit('/app/settings')
    const sections = page.getByRole('navigation', { name: 'সেটিংসের অংশ' })
    await sections.getByRole('link', { name: 'নোটিফিকেশন' }).click()
    await expect(sections.getByRole('link', { name: 'নোটিফিকেশন' })).toHaveAttribute('aria-current', 'page')
    await expect(page).toHaveURL(/section=notifications/)
    await checkPage()
  })
})
