import type { Page } from '@playwright/test'

export type Shot = {
  /** Unique, file-name safe. */
  name: string
  path: string
  /** Scenario seed before visiting (06 §3), default `family_with_records` once it exists. */
  scenario?: string
  /** Log in first as this seeded phone (local form). */
  loginAs?: string
  state?: string
  prepare?: (page: Page) => Promise<void>
  /** Emulate the on-screen keyboard (height − 300 px) after `prepare`. */
  keyboard?: boolean
  widths?: number[]
  fullPage?: boolean
}

/** Every route & key state, grows each phase. */
export const SHOTS: Shot[] = [
  { name: 'dev-ui', path: '/dev/ui', fullPage: true },
  {
    name: 'dev-ui',
    state: 'sheet',
    path: '/dev/ui',
    widths: [360, 768],
    prepare: async (p) => {
      await p.getByRole('button', { name: /একটি শিট খুলুন|Open a sheet/ }).click()
      await p.getByRole('dialog').waitFor()
    },
  },
  {
    name: 'dev-ui',
    state: 'typed-confirm',
    path: '/dev/ui',
    widths: [360],
    keyboard: true,
    prepare: async (p) => {
      await p.locator('.divide-y button', { hasText: /মুছে ফেলুন|Delete/ }).click()
      await p.getByRole('dialog').waitFor()
    },
  },
  { name: 'landing', path: '/' },
  { name: 'app-shell', path: '/app' },
  {
    name: 'app-shell',
    state: 'add-sheet',
    path: '/app',
    widths: [360, 1366],
    prepare: async (p) => {
      await p.getByRole('button', { name: /যোগ করুন|Add/ }).first().click()
      await p.getByRole('dialog').waitFor()
    },
  },
  { name: 'not-found', path: '/nope' },
]
