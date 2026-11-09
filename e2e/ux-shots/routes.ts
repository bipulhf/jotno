import type { Page } from '@playwright/test'

// biome-ignore lint/suspicious/noExplicitAny: seed results are scenario-specific JSON
export type Seed = Record<string, any>

export type Shot = {
  /** Unique, file-name safe. */
  name: string
  path: string | ((seed: Seed) => string)
  /** Don't set the language cookie (first-launch language pick). */
  noLangCookie?: boolean
  /** Scenario seed before visiting (06 §3), default `family_with_records` once it exists. */
  scenario?: string
  /** Log in first as this seeded phone (local form). */
  loginAs?: string
  loginPassword?: string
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
  {
    name: 'app-shell',
    state: 'add-sheet',
    path: '/app',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [360, 1366],
    prepare: async (p) => {
      await p.getByRole('button', { name: /যোগ করুন|Add/ }).first().click()
      await p.getByRole('dialog').waitFor()
    },
  },
  { name: 'not-found', path: '/nope' },

  // ── phase 1 ──
  { name: 'language-pick', path: '/', noLangCookie: true, widths: [320, 360, 768] },
  { name: 'signup', path: '/signup' },
  { name: 'signup', state: 'keyboard', path: '/signup', widths: [360], keyboard: true, prepare: async (p) => p.getByRole('textbox').first().focus() },
  {
    name: 'signup',
    state: 'errors',
    path: '/signup',
    widths: [320, 360],
    prepare: async (p) => {
      await p.locator('form button[type=submit]').click()
      await p.waitForTimeout(200)
    },
  },
  { name: 'login', path: '/login' },
  {
    name: 'login',
    state: 'wrong-password',
    path: '/login',
    scenario: 'family_basic',
    widths: [360],
    prepare: async (p) => {
      await p.locator('input[type=tel]').fill('01711000001')
      await p.locator('input[type=password]').fill('wrong-wrong')
      await p.locator('form button[type=submit]').click()
      await p.getByRole('alert').waitFor()
    },
  },
  { name: 'forgot', path: '/forgot' },
  { name: 'reset', state: 'invalid-link', path: '/reset-password?token=expired-token-123456', widths: [360] },
  { name: 'set-password', path: '/set-password', scenario: 'must_change', loginAs: '01711000004', loginPassword: '01711000004' },
  { name: 'onboarding', state: 'step1', path: '/app/onboarding', scenario: 'solo_user', loginAs: '01911000001' },
  {
    name: 'onboarding',
    state: 'step3',
    path: '/app/onboarding',
    scenario: 'solo_user',
    loginAs: '01911000001',
    widths: [320, 360, 768],
    prepare: async (p) => {
      for (let i = 0; i < 2; i++) {
        await p.locator('div.fixed button').last().click()
        await p.waitForTimeout(300)
      }
    },
  },
  { name: 'home', path: '/app', scenario: 'family_basic', loginAs: '01711000001' },
  { name: 'home', state: 'invitation', path: '/app', scenario: 'invite_pending', loginAs: '01911000001', widths: [360] },
  { name: 'family', path: '/app/family', scenario: 'family_basic', loginAs: '01711000001' },
  { name: 'family', state: 'member-view', path: '/app/family', scenario: 'family_basic', loginAs: '01711000003', widths: [360] },
  { name: 'member', path: (s) => `/app/family/${s.members.ammu.memberId}`, scenario: 'family_basic', loginAs: '01711000001', fullPage: true },
  {
    name: 'member',
    state: 'menu',
    path: (s) => `/app/family/${s.members.abbu.memberId}`,
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [360, 1366],
    prepare: async (p) => {
      await p.getByRole('button', { name: /আরও অপশন|More options/ }).click()
      await p.waitForTimeout(300)
    },
  },
  { name: 'member-edit', path: (s) => `/app/family/${s.members.ammu.memberId}/edit`, scenario: 'family_basic', loginAs: '01711000001', fullPage: true },
  { name: 'add-member', path: '/app/family/add', scenario: 'family_basic', loginAs: '01711000001' },
  {
    name: 'add-member',
    state: 'login-keyboard',
    path: '/app/family/add',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [360],
    keyboard: true,
    prepare: async (p) => {
      await p.getByRole('radio').nth(1).click()
      await p.locator('input[type=tel]').focus()
    },
  },
  { name: 'settings', path: '/app/settings', scenario: 'family_basic', loginAs: '01711000001', fullPage: true },
  { name: 'sessions', path: '/app/settings/sessions', scenario: 'family_basic', loginAs: '01711000001' },
  { name: 'change-password', path: '/app/settings/password', scenario: 'family_basic', loginAs: '01711000001' },
]
