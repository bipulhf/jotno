import type { Page } from '@playwright/test'

export const DOCS = `${process.cwd()}/e2e/fixtures/docs`

/** Open the ＋ sheet (bottom nav on phones, sidebar/rail on larger screens). */
export async function openAddSheet(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: /^(যোগ করুন|Add)$/ })
    .first()
    .click()
  await page.getByRole('dialog').waitFor()
}

/** Pick an Add-sheet row that opens a native file chooser and feed it files. */
export async function chooseFiles(page: Page, rowName: RegExp, files: string[]): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('dialog').getByRole('button', { name: rowName }).click()
  await (await chooser).setFiles(files.map((f) => `${DOCS}/${f}`))
}

export async function apiPost<T>(page: Page, path: string, data: unknown): Promise<T> {
  const r = await page.request.post(`/api/v1${path}`, {
    data,
    headers: { 'x-jotno': '1', origin: new URL(page.url() || 'http://localhost:3100').origin },
  })
  if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`)
  return (await r.json()) as T
}

/** Pick an item from the "⋮" menu: a bottom sheet on phones, a dropdown on larger screens. */
export async function chooseMenuItem(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: /আরও অপশন|More options/ }).click()
  await page.locator('[role=menuitem], [role=dialog] button').filter({ hasText: name }).first().click()
}
