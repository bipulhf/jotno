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
  /** Re-seed the scenario before every variant (prepare mutates data). */
  reseed?: boolean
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
  { name: 'landing-first-visit', path: '/', noLangCookie: true, widths: [320, 360, 768] },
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
  { name: 'family', path: '/app/family', scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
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
  { name: 'settings', state: 'appearance', path: '/app/settings?section=appearance', scenario: 'family_basic', loginAs: '01711000001', widths: [320, 360, 1366] },
  {
    name: 'bug-report',
    path: '/app/settings?section=about',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [320, 360, 768, 1366],
    prepare: async (p) => {
      await p.getByRole('button', { name: /সমস্যা জানান|Report a problem/ }).click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(400)
    },
  },
  { name: 'sessions', path: '/app/settings/sessions', scenario: 'family_basic', loginAs: '01711000001' },
  { name: 'change-password', path: '/app/settings/password', scenario: 'family_basic', loginAs: '01711000001' },

  // ── phase 2 ──
  { name: 'home', state: 'with-records', path: '/app', scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  { name: 'records', path: '/app/records', scenario: 'family_with_records', loginAs: '01711000001' },
  { name: 'records', state: 'filtered', path: (s) => `/app/records?member=${s.members.ammu.memberId}&type=test_report`, scenario: 'family_with_records', loginAs: '01711000001', widths: [320, 360] },
  { name: 'records', state: 'episodes', path: '/app/records?view=episodes', scenario: 'family_with_records', loginAs: '01711000001' },
  { name: 'records', state: 'empty', path: '/app/records', scenario: 'family_basic', loginAs: '01711000001', widths: [360] },
  { name: 'record', state: 'prescription-with-file', path: (s) => `/app/records/${s.records.abbuRx}`, scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  { name: 'record', state: 'test-report', path: (s) => `/app/records/${s.records.ammuLab5}`, scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  { name: 'record', state: 'bill', path: (s) => `/app/records/${s.records.ammuDengueBill}`, scenario: 'family_with_records', loginAs: '01711000001', widths: [320, 360, 1366] },
  { name: 'record', state: 'ecg', path: (s) => `/app/records/${s.records.abbuEcg}`, scenario: 'family_with_records', loginAs: '01711000001', widths: [360] },
  {
    name: 'record',
    state: 'menu',
    path: (s) => `/app/records/${s.records.bipulNapa}`,
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [360, 1366],
    prepare: async (p) => {
      await p.getByRole('button', { name: /আরও অপশন|More options/ }).click()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'record',
    state: 'fullscreen',
    path: (s) => `/app/records/${s.records.abbuRx}`,
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /পুরো স্ক্রিনে দেখুন|Full screen/ }).click()
      await p.waitForTimeout(400)
    },
  },
  { name: 'episode', path: (s) => `/app/records/episodes/${s.episodes.dengue}`, scenario: 'family_with_records', loginAs: '01711000001', widths: [360, 768] },
  {
    name: 'add-sheet',
    state: 'members',
    path: '/app',
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [320, 360, 768],
    prepare: async (p) => {
      await p.getByRole('button', { name: /^(যোগ করুন|Add)$/ }).first().click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'capture',
    state: 'crop',
    path: '/app',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [320, 360, 768],
    prepare: async (p) => {
      // the add sheet loads on first open
      await p.getByRole('button', { name: /যোগ করুন|^Add$/ }).first().click()
      await p.getByTestId('camera-input').setInputFiles(`${process.cwd()}/e2e/fixtures/docs/page-a.jpg`)
      await p.getByRole('button', { name: /পাতাটি নিন|Use page/ }).waitFor()
      await p.waitForTimeout(800)
    },
  },
  {
    name: 'capture',
    state: 'pages',
    path: '/app',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [320, 360, 768],
    prepare: async (p) => {
      // the add sheet loads on first open
      await p.getByRole('button', { name: /যোগ করুন|^Add$/ }).first().click()
      await p.getByTestId('camera-input').setInputFiles(`${process.cwd()}/e2e/fixtures/docs/page-a.jpg`)
      await p.getByRole('button', { name: /পাতাটি নিন|Use page/ }).click()
      await p.getByTestId('page-strip').waitFor()
      await p.getByTestId('capture-camera-input').setInputFiles(`${process.cwd()}/e2e/fixtures/docs/rx-handwritten-bn-01.jpg`)
      await p.getByRole('button', { name: /পাতাটি নিন|Use page/ }).click()
      await p.getByTestId('page-strip').waitFor()
      await p.waitForTimeout(500)
    },
  },
  { name: 'add-pharmacy', path: (s) => `/app/add/pharmacy?member=${s.members.ayaan.memberId}`, scenario: 'family_basic', loginAs: '01711000001' },
  {
    name: 'add-pharmacy',
    state: 'autocomplete-keyboard',
    path: (s) => `/app/add/pharmacy?member=${s.members.ayaan.memberId}`,
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [360],
    keyboard: true,
    prepare: async (p) => {
      await p.getByRole('combobox').fill('nap')
      await p.getByRole('option').first().waitFor()
    },
  },
  { name: 'add-manual', state: 'prescription', path: (s) => `/app/add/manual?type=prescription&member=${s.members.abbu.memberId}`, scenario: 'family_basic', loginAs: '01711000001', fullPage: true },
  {
    name: 'add-manual',
    state: 'prescription-medicine',
    path: (s) => `/app/add/manual?type=prescription&member=${s.members.abbu.memberId}`,
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [320, 360],
    fullPage: true,
    prepare: async (p) => {
      await p.getByRole('button', { name: /ওষুধ যোগ করুন|Add medicine/ }).click()
      await p.getByRole('combobox').fill('Seclo 20 mg')
      await p.getByLabel(/ডোজের নিয়ম|Dose pattern/).fill('১+০+১')
    },
  },
  { name: 'add-manual', state: 'bill', path: (s) => `/app/add/manual?type=bill&member=${s.members.bipul.memberId}`, scenario: 'family_basic', loginAs: '01711000001', widths: [360] },
  { name: 'add-vaccine', path: (s) => `/app/add/vaccine?member=${s.members.ayaan.memberId}`, scenario: 'family_basic', loginAs: '01711000001', widths: [360] },
  { name: 'record-edit', path: (s) => `/app/records/${s.records.nusratRx}/edit`, scenario: 'family_with_records', loginAs: '01711000001', widths: [360], fullPage: true },
  { name: 'review', state: 'empty', path: '/app/review', scenario: 'family_basic', loginAs: '01711000001', widths: [360] },
  // ── phase 8 ──
  { name: 'plan', path: '/app/settings/plan', scenario: 'admin_demo', loginAs: '01711000001', widths: [320, 360, 768], fullPage: true },
  { name: 'plan', state: 'plus', path: '/app/settings/plan', scenario: 'family_with_records', loginAs: '01711000001', widths: [360, 1366], fullPage: true },
  { name: 'plan-pay', path: '/app/settings/plan/pay?plan=plus', scenario: 'admin_demo', loginAs: '01711000001', widths: [320, 360, 768], fullPage: true },
  { name: 'settings', state: 'data', path: '/app/settings/data', scenario: 'admin_demo', loginAs: '01711000001', widths: [320, 360] },
  { name: 'settings', state: 'data-member', path: '/app/settings/data', scenario: 'admin_demo', loginAs: '01711000002', widths: [360] },
  { name: 'settings', state: 'family-owner', path: '/app/settings/family', scenario: 'admin_demo', loginAs: '01711000001', widths: [320, 360] },
  { name: 'settings', state: 'family-member', path: '/app/settings/family', scenario: 'admin_demo', loginAs: '01711000003', widths: [360] },
  {
    name: 'settings',
    state: 'delete-account',
    path: '/app/settings/data',
    scenario: 'admin_demo',
    loginAs: '01711000002',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /অ্যাকাউন্ট মুছে ফেলুন|Delete my account/ }).click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(400)
    },
  },
  {
    name: 'member',
    state: 'remove',
    path: (s) => `/app/family/${s.members.ayaan.memberId}`,
    scenario: 'admin_demo',
    loginAs: '01711000001',
    widths: [360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /আরও অপশন|More options/ }).first().click()
      await p
        .locator('[role=menuitem], [role=dialog] button')
        .filter({ hasText: /পরিবার থেকে সরান|Remove from family/ })
        .first()
        .click()
      await p.getByRole('dialog').getByRole('textbox').waitFor()
      await p.waitForTimeout(400)
    },
  },
  { name: 'admin', path: '/admin', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-families', path: '/admin/families', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-bugs', path: '/admin/bugs', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-bugs', state: 'all', path: '/admin/bugs', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 1366], fullPage: true, prepare: async (p) => { await p.getByRole('radio', { name: /^(সব|All)$/ }).click(); await p.getByRole('article').nth(1).waitFor() } },
  { name: 'admin-payments', path: '/admin/payments', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-plans', path: '/admin/plans', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-drugs', path: '/admin/drugs', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-lab-tests', path: '/admin/lab-tests', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-vaccines', path: '/admin/vaccines', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-ai-usage', path: '/admin/ai-usage', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-jobs', path: '/admin/jobs', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-family', path: (s) => `/admin/families/${s.familyId}`, scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 1366], fullPage: true },
  { name: 'admin-users', path: '/admin/users', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  { name: 'admin-user', path: (s) => `/admin/users/${s.members.abbu.userId}`, scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 1366], fullPage: true },
  { name: 'admin-analytics', path: '/admin/analytics', scenario: 'admin_demo', loginAs: '01999000000', widths: [360, 768, 1366], fullPage: true },
  // ── phase 7 ──
  { name: 'member', state: 'care', path: (s) => `/app/family/${s.members.abbu.memberId}`, scenario: 'with_sharing', loginAs: '01711000001', widths: [320, 360, 768], fullPage: true },
  { name: 'share', state: 'records', path: (s) => `/app/share?member=${s.members.abbu.memberId}`, scenario: 'with_sharing', loginAs: '01711000001', widths: [320, 360, 768, 1366] },
  {
    name: 'share',
    state: 'summary',
    path: (s) => `/app/share?member=${s.members.abbu.memberId}`,
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /পরের ধাপ|Next/ }).click()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'share',
    state: 'link',
    path: (s) => `/app/share?member=${s.members.abbu.memberId}`,
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360],
    reseed: true,
    prepare: async (p) => {
      await p.getByRole('button', { name: /পরের ধাপ|Next/ }).click()
      await p.getByRole('button', { name: /লিংক তৈরি করুন|Create link/ }).click()
      await p.getByTestId('qr').locator('svg').waitFor()
      await p.waitForTimeout(300)
    },
  },
  { name: 'shares', path: (s) => `/app/family/${s.members.abbu.memberId}/shares`, scenario: 'with_sharing', loginAs: '01711000001', widths: [320, 360, 768] },
  { name: 'share-public', path: (s) => `/s/${s.shareToken}`, scenario: 'with_sharing', fullPage: true, widths: [320, 360, 768, 1366] },
  { name: 'share-public', state: 'expired', path: '/s/thisLinkDoesNotExist00', scenario: 'with_sharing', widths: [360] },
  { name: 'emergency', path: (s) => `/app/family/${s.members.abbu.memberId}/emergency`, scenario: 'with_sharing', loginAs: '01711000001', fullPage: true, widths: [320, 360, 768] },
  {
    name: 'emergency',
    state: 'edit',
    path: (s) => `/app/family/${s.members.abbu.memberId}/emergency`,
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /কার্ড বদলান|Edit card/ }).click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(400)
    },
  },
  {
    name: 'emergency',
    state: 'qr',
    path: (s) => `/app/family/${s.members.abbu.memberId}/emergency/qr`,
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360, 768, 1366],
    prepare: async (p) => {
      await p.getByTestId('qr').locator('svg').waitFor()
      await p.locator('button img').nth(1).waitFor()
    },
  },
  { name: 'emergency', state: 'qr-off', path: (s) => `/app/family/${s.members.ammu.memberId}/emergency/qr`, scenario: 'with_sharing', loginAs: '01711000001', widths: [360] },
  { name: 'emergency-public', path: (s) => `/e/${s.emergencyToken}`, scenario: 'with_sharing', fullPage: true, widths: [320, 360, 768] },
  { name: 'emergency-public', state: 'gone', path: '/e/thisCardDoesNotExist0', scenario: 'with_sharing', widths: [360] },
  { name: 'settings', state: 'lock', path: '/app/settings/lock', scenario: 'with_sharing', loginAs: '01711000001', widths: [320, 360] },
  {
    name: 'settings',
    state: 'lock-on',
    path: '/app/settings/lock',
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /অ্যাপ লক চালু করুন|Turn on app lock/ }).click()
      await p.getByRole('status').first().waitFor()
      await p.keyboard.type('2580')
      await p.waitForTimeout(300)
      await p.keyboard.type('2580')
      await p.getByRole('button', { name: /PIN বদলান|Change PIN/ }).waitFor()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'settings',
    state: 'lock-pin',
    path: '/app/settings/lock',
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /অ্যাপ লক চালু করুন|Turn on app lock/ }).click()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'lock',
    path: '/app/settings/lock',
    scenario: 'with_sharing',
    loginAs: '01711000001',
    widths: [320, 360, 768],
    prepare: async (p) => {
      await p.evaluate(() => {
        try {
          localStorage.removeItem('jt_lock')
        } catch {}
      })
      await p.getByRole('button', { name: /অ্যাপ লক চালু করুন|Turn on app lock/ }).click()
      await p.getByRole('status').first().waitFor()
      await p.keyboard.type('2580')
      await p.waitForTimeout(300)
      await p.keyboard.type('2580')
      await p.waitForTimeout(800)
      await p.reload()
      await p.getByTestId('lock-screen').waitFor()
      await p.waitForTimeout(300)
    },
  },
  // ── phase 6 ──
  { name: 'reminders', path: '/app/reminders', scenario: 'with_reminders', loginAs: '01711000001' },
  {
    name: 'reminders',
    state: 'upcoming',
    path: '/app/reminders',
    scenario: 'with_reminders',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('radio', { name: /সামনে|Upcoming/ }).click()
      await p.waitForTimeout(300)
    },
  },
  { name: 'reminders', state: 'empty', path: '/app/reminders', scenario: 'family_basic', loginAs: '01711000001', widths: [320, 360, 768] },
  {
    name: 'reminders',
    state: 'new-medicine',
    path: '/app/reminders',
    scenario: 'with_reminders',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /নতুন রিমাইন্ডার|New reminder/ }).click()
      await p.getByRole('dialog').getByRole('button', { name: /^(ওষুধ|Medicine)$/ }).click()
      await p.waitForTimeout(600)
    },
  },
  {
    name: 'reminders',
    state: 'new',
    path: '/app/reminders',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /নতুন রিমাইন্ডার|New reminder/ }).click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(400)
    },
  },
  {
    name: 'record',
    state: 'set-reminders',
    path: (s) => `/app/records/${s.records.abbuRx}`,
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /রিমাইন্ডার দিন|Set reminders/ }).first().click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(400)
    },
  },
  { name: 'settings', state: 'notifications', path: '/app/settings?section=notifications', scenario: 'with_reminders', loginAs: '01711000001', widths: [320, 360, 768], fullPage: true },
  { name: 'home', state: 'today', path: '/app', scenario: 'with_reminders', loginAs: '01711000001', widths: [320, 360, 768] },
  // ── phase 5 ──
  { name: 'member', state: 'overview', path: (s) => `/app/family/${s.members.ammu.memberId}`, scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  { name: 'member', state: 'medicines', path: (s) => `/app/family/${s.members.abbu.memberId}?tab=medicines`, scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  { name: 'member', state: 'tests', path: (s) => `/app/family/${s.members.ammu.memberId}?tab=tests`, scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  {
    name: 'member',
    state: 'vaccines',
    path: (s) => `/app/family/${s.members.ayaan.memberId}?tab=vaccines`,
    scenario: 'family_with_records',
    loginAs: '01711000001',
    fullPage: true,
    reseed: true,
    prepare: async (p) => {
      await p.getByRole('checkbox').first().check()
      await p.waitForTimeout(600)
    },
  },
  { name: 'member', state: 'spending', path: (s) => `/app/family/${s.members.ammu.memberId}?tab=spending`, scenario: 'family_with_records', loginAs: '01711000001', widths: [360] },
  { name: 'lab-trend', path: (s) => `/app/family/${s.members.ammu.memberId}/tests/glucose_fasting`, scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  {
    name: 'lab-trend',
    state: 'point',
    path: (s) => `/app/family/${s.members.ammu.memberId}/tests/hba1c`,
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [320, 360],
    prepare: async (p) => {
      await p.locator('svg circle[role=button]').last().click()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'lab-trend',
    state: 'table',
    path: (s) => `/app/family/${s.members.ammu.memberId}/tests/hba1c`,
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [360],
    prepare: async (p) => {
      await p.getByRole('radio', { name: /টেবিল|Table/ }).click()
      await p.waitForTimeout(300)
    },
  },
  { name: 'spending', path: '/app/spending', scenario: 'family_with_records', loginAs: '01711000001', fullPage: true },
  { name: 'directory', path: '/app/directory', scenario: 'family_with_records', loginAs: '01711000001', widths: [320, 360, 768, 1366], fullPage: true },
  {
    name: 'home',
    state: 'member-meds',
    path: '/app',
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [360],
    prepare: async (p) => {
      await p.getByRole('radio', { name: 'Abbu' }).click()
      await p.waitForTimeout(500)
    },
  },
  // ── phase 4 ──
  { name: 'ask', state: 'results-empty', path: '/app/ask?mode=results', scenario: 'family_with_records', loginAs: '01711000001', widths: [360, 1366] },
  {
    name: 'ask',
    state: 'results',
    path: '/app/ask?mode=results',
    scenario: 'family_with_records',
    loginAs: '01711000001',
    prepare: async (p) => {
      await p.getByRole('searchbox').fill('napa')
      await p.getByRole('list', { name: /খোঁজার ফলাফল|Search results/ }).waitFor()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'ask',
    state: 'filter-sheet',
    path: '/app/ask?mode=results',
    scenario: 'family_with_records',
    loginAs: '01711000001',
    widths: [360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /^(তারিখ|Date)/ }).click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(300)
    },
  },
  { name: 'ask', state: 'chat-empty', path: '/app/ask?mode=chat', scenario: 'family_with_records', loginAs: '01711000001' },
  { name: 'ask', state: 'chat-history', path: (s) => `/app/ask?mode=chat&thread=${s.threadId}`, scenario: 'chat_history', loginAs: '01711000001', fullPage: true },
  {
    name: 'ask',
    state: 'chat-keyboard',
    path: (s) => `/app/ask?mode=chat&thread=${s.threadId}`,
    scenario: 'chat_history',
    loginAs: '01711000001',
    widths: [320, 360],
    keyboard: true,
    prepare: async (p) => {
      await p.getByRole('textbox', { name: /আপনার প্রশ্ন|Your question/ }).focus()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'ask',
    state: 'threads',
    path: (s) => `/app/ask?mode=chat&thread=${s.threadId}`,
    scenario: 'chat_history',
    loginAs: '01711000001',
    widths: [360, 1366],
    prepare: async (p) => {
      await p.getByRole('button', { name: /আগের চ্যাট|Chats/ }).click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(300)
    },
  },
  {
    name: 'ask',
    state: 'citation-sheet',
    path: (s) => `/app/ask?mode=chat&thread=${s.threadId}`,
    scenario: 'chat_history',
    loginAs: '01711000001',
    widths: [360],
    prepare: async (p) => {
      await p.getByRole('button', { name: /Ammu/ }).first().click()
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(600)
    },
  },
  {
    name: 'ask',
    state: 'limit',
    path: '/app/ask?mode=chat',
    scenario: 'family_basic',
    loginAs: '01711000001',
    widths: [360],
    reseed: true,
    prepare: async (p) => {
      await p.request.post(new URL('/api/__test/seed', p.url()).toString(), { data: { scenario: 'quota_almost_full' } })
      await p.reload({ waitUntil: 'networkidle' })
      for (const q of ['napa', 'napa again']) {
        await p.getByRole('textbox').fill(q)
        await p.getByRole('button', { name: /^(পাঠান|Send)$/ }).click()
        await p.waitForTimeout(1200)
      }
      await p.getByRole('dialog').waitFor()
      await p.waitForTimeout(300)
    },
  },
  // ── phase 3 ──
  { name: 'review', state: 'inbox', path: '/app/review', scenario: 'review_drafts', loginAs: '01711000001', widths: [320, 360, 768] },
  { name: 'home', state: 'to-review', path: '/app', scenario: 'review_drafts', loginAs: '01711000001', widths: [360] },
  { name: 'review-screen', state: 'prescription', path: (s) => `/app/review/${s.drafts.rx}`, scenario: 'review_drafts', loginAs: '01711000001', fullPage: true },
  {
    name: 'review-screen',
    state: 'keyboard',
    path: (s) => `/app/review/${s.drafts.rx}`,
    scenario: 'review_drafts',
    loginAs: '01711000001',
    widths: [320, 360],
    keyboard: true,
    prepare: async (p) => {
      await p.getByTestId('medicine-3').getByRole('combobox').focus()
      await p.waitForTimeout(400)
    },
  },
  { name: 'review-screen', state: 'lab', path: (s) => `/app/review/${s.drafts.lab}`, scenario: 'review_drafts', loginAs: '01711000001', widths: [320, 360, 1366], fullPage: true },
  { name: 'review-screen', state: 'allergy', path: (s) => `/app/review/${s.drafts.allergy}`, scenario: 'review_drafts', loginAs: '01711000001', widths: [360] },
  { name: 'review-screen', state: 'name-mismatch', path: (s) => `/app/review/${s.drafts.mismatch}`, scenario: 'review_drafts', loginAs: '01711000001', widths: [360] },
  { name: 'review-screen', state: 'failed', path: (s) => `/app/review/${s.drafts.failed}`, scenario: 'review_drafts', loginAs: '01711000001', widths: [320, 360] },
  {
    name: 'review-screen',
    state: 'after-confirm',
    path: (s) => `/app/review/${s.drafts.lab}`,
    scenario: 'review_drafts',
    loginAs: '01711000001',
    widths: [360],
    reseed: true,
    prepare: async (p) => {
      await p.getByRole('button', { name: /তথ্য নিশ্চিত করুন|Confirm details/ }).click()
      await p.waitForURL(/\/app\/records\//)
      await p.waitForTimeout(600)
    },
  },
  { name: 'settings', state: 'usage', path: '/app/settings?section=plan', scenario: 'family_with_records', loginAs: '01711000001', widths: [360] },
]
