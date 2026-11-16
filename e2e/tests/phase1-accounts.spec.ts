import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, SEED_PASSWORD, setLang } from '../support/session'

test.beforeEach(async ({ testApi, context }) => {
  await testApi.reset()
  await setLang(context, 'bn')
})

test.describe('@phase1 accounts & family', () => {
  test('E2E-101 sign up (bn) with Bangla-digit phone → onboarding → Home @critical', async ({
    page,
    visit,
    checkPage,
  }) => {
    await visit('/signup')
    await page.getByLabel('আপনার নাম').fill('রিনা আক্তার')
    await page.getByLabel('মোবাইল নম্বর').fill('০১৫১২৩৪৫৬৭৮')
    await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill('rina-strong-pass')
    await page.getByRole('checkbox', { name: /আমি/ }).check()
    await page.getByRole('checkbox', { name: /OpenAI/ }).check()
    await page.getByRole('button', { name: 'অ্যাকাউন্ট খুলুন' }).click()
    await expect(page).toHaveURL(/\/app\/onboarding/)
    // step 1: family name prefilled
    await expect(page.getByLabel('পরিবারের নাম')).toHaveValue('রিনা-এর পরিবার')
    await checkPage()
    await page.getByRole('button', { name: 'পরের ধাপ' }).click()
    // step 2: about you
    await expect(page.getByRole('heading', { name: 'আপনার সম্পর্কে' })).toBeVisible()
    await page.getByRole('button', { name: 'নারী' }).click()
    await page.getByRole('button', { name: 'O+' }).click()
    await checkPage()
    await page.getByRole('button', { name: 'পরের ধাপ' }).click()
    // step 3: add a child
    await expect(page.getByRole('heading', { name: 'পরিবারে আর কে কে আছেন?' })).toBeVisible()
    await page.getByRole('button', { name: 'মেয়ে' }).click()
    await page.getByLabel('নাম', { exact: true }).fill('মিম')
    await page.getByRole('button', { name: 'সদস্য যোগ করুন' }).click()
    await expect(page.getByText('মিম-কে যোগ করা হয়েছে')).toBeVisible()
    await checkPage()
    await page.getByRole('button', { name: 'পরের ধাপ' }).click()
    // step 4
    await expect(page.getByRole('heading', { name: 'যত্ন থেকে আরও বেশি সুবিধা নিন' })).toBeVisible()
    await page.getByRole('button', { name: 'আমার পরিবারের ফাইলে যান' }).click()
    await expect(page).toHaveURL(/\/app\/?$/)
    await expect(page.getByText(/রিনা/).first()).toBeVisible()
    await expect(page.getByRole('radio', { name: 'মিম' })).toBeVisible()
    await checkPage()
  })

  test('E2E-102 login, wrong password, lockout after 5 failures, logout @critical', async ({
    page,
    visit,
    testApi,
  }) => {
    await testApi.seed('family_basic')
    await visit('/login')
    await page.getByLabel('মোবাইল নম্বর').fill(PHONES.bipul)
    await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill('wrong-password')
    await page.getByRole('button', { name: 'লগইন করুন' }).click()
    await expect(page.getByRole('alert')).toContainText('মোবাইল নম্বর বা পাসওয়ার্ড ভুল')
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'লগইন করুন' }).click()
    await expect(page.getByRole('alert')).toContainText('১৫ মিনিট পর')
    await testApi.advanceClock(15 * 60_000 + 1000)
    await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill(SEED_PASSWORD)
    await page.getByRole('button', { name: 'লগইন করুন' }).click()
    await expect(page).toHaveURL(/\/app\/?$/)
    await expect(page.getByText(/^(সুপ্রভাত|শুভ বিকাল|শুভ সন্ধ্যা), /).first()).toBeVisible()
    await page.getByRole('button', { name: 'অ্যাকাউন্ট মেনু' }).click()
    await page.locator('[role=menuitem], [role=dialog] button').filter({ hasText: 'লগ আউট' }).click()
    await expect(page).toHaveURL(/\/login/)
  })

  test('E2E-103 admin adds login member → forced password change @critical', async ({
    page,
    visit,
    testApi,
    browser,
    baseURL,
  }) => {
    await testApi.seed('family_basic')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/family')
    await page.getByRole('button', { name: 'সদস্য যোগ করুন' }).click()
    await page.getByRole('radio', { name: 'হ্যাঁ, লগইন চালু করুন' }).click()
    await page.getByLabel('নাম', { exact: true }).fill('Rafi')
    await page.getByRole('button', { name: 'অন্যান্য…' }).click()
    await page.getByRole('button', { name: 'ভাই' }).click()
    await page.getByLabel('মোবাইল নম্বর').fill('01711000004')
    await page.getByRole('button', { name: 'যোগ করুন ও লগইন খুলুন' }).click()
    await expect(page.getByTestId('share-text')).toContainText('০১৭১১-০০০০০৪')
    await page.getByRole('button', { name: 'কপি করুন' }).click()
    await expect(page.locator('[data-sonner-toast]')).toBeVisible()

    const ctx = await browser.newContext({ baseURL: baseURL! })
    await setLang(ctx, 'bn')
    const rafi = await ctx.newPage()
    await rafi.goto('/login')
    await rafi.getByLabel('মোবাইল নম্বর').fill('01711000004')
    await rafi.getByLabel('পাসওয়ার্ড', { exact: true }).fill('01711000004')
    await rafi.getByRole('button', { name: 'লগইন করুন' }).click()
    await expect(rafi).toHaveURL(/\/set-password/)
    await rafi.goto('/app/family')
    await expect(rafi).toHaveURL(/\/set-password/)
    await rafi.getByLabel('নতুন পাসওয়ার্ড', { exact: true }).fill('01711000004')
    await rafi.getByLabel('নতুন পাসওয়ার্ডটি আবার লিখুন').fill('01711000004')
    await rafi.getByRole('button', { name: 'নতুন পাসওয়ার্ড সেভ করুন' }).click()
    await expect(rafi.getByRole('alert').first()).toContainText('মোবাইল নম্বর ছাড়া')
    await rafi.getByLabel('নতুন পাসওয়ার্ড', { exact: true }).fill('rafi-own-pass')
    await rafi.getByLabel('নতুন পাসওয়ার্ডটি আবার লিখুন').fill('rafi-own-pass')
    await rafi.getByRole('button', { name: 'নতুন পাসওয়ার্ড সেভ করুন' }).click()
    await expect(rafi).toHaveURL(/\/app\/?$/)
    await ctx.close()
  })

  test('platform admin sets a password when the temporary one is not the mobile number', async ({
    browser,
    baseURL,
    testApi,
  }) => {
    await testApi.seed('platform_admin_first_login')
    const ctx = await browser.newContext({ baseURL: baseURL! })
    await setLang(ctx, 'bn')
    const p = await ctx.newPage()
    await p.goto('/login')
    await p.getByLabel('মোবাইল নম্বর').fill(PHONES.admin)
    await p.getByLabel('পাসওয়ার্ড', { exact: true }).fill(SEED_PASSWORD)
    await p.getByRole('button', { name: 'লগইন করুন' }).click()
    await expect(p).toHaveURL(/\/set-password/)
    const newPw = p.getByLabel(/^(নতুন পাসওয়ার্ড|New password)$/)
    const again = p.getByLabel(/^(নতুন পাসওয়ার্ডটি আবার লিখুন|Type the new password again)$/)
    const save = p.getByRole('button', { name: /নতুন পাসওয়ার্ড সেভ করুন|Save new password/ })
    await newPw.fill('admin-own-pass')
    await again.fill('admin-own-pass')
    await save.click()
    // the mobile number was not the temporary password: the page asks for it instead of failing silently
    await expect(p.getByRole('alert').first()).toContainText(/এইমাত্র যে পাসওয়ার্ড|the password you just logged in with/)
    await p.getByLabel(/^(বর্তমান পাসওয়ার্ড|Current password)$/).fill(SEED_PASSWORD)
    await save.click()
    await expect(p).not.toHaveURL(/\/set-password/)
    await ctx.close()
  })

  test('E2E-104 add profile-only child, upgrade to login later', async ({ page, visit, testApi }) => {
    await testApi.seed('family_basic')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/family/add')
    await page.getByLabel('নাম', { exact: true }).fill('Mina')
    await page.getByRole('button', { name: 'মেয়ে' }).click()
    await page.getByRole('button', { name: 'সঠিক তারিখ জানেন না? বয়স লিখুন' }).click()
    await page.getByLabel('বয়স (বছর)').fill('৬')
    await page.getByRole('button', { name: 'পরিবারে যোগ করুন' }).click()
    await expect(page.getByText('Mina-কে পরিবারে যোগ করা হয়েছে')).toBeVisible()
    await page.getByRole('button', { name: 'হয়ে গেছে' }).click()
    await page.getByRole('link', { name: /Mina/ }).click()
    await expect(page.getByText('৬ বছর').first()).toBeVisible()
    await page.getByRole('button', { name: 'নিজের লগইন চালু করুন' }).last().click()
    await page.getByRole('dialog').getByLabel('মোবাইল নম্বর').fill('01711000008')
    await page.getByRole('button', { name: 'লগইন চালু করুন', exact: true }).click()
    await expect(page.getByTestId('share-text')).toContainText('Mina')
  })

  test('E2E-105 invite existing solo user → accept → appears in family', async ({
    page,
    visit,
    testApi,
    browser,
    baseURL,
  }) => {
    await testApi.seed('family_basic')
    await testApi.seed('solo_user')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/family/add')
    await page.getByRole('radio', { name: 'হ্যাঁ, লগইন চালু করুন' }).click()
    await page.getByLabel('নাম', { exact: true }).fill('Sumi')
    await page.getByRole('button', { name: 'অন্যান্য…' }).click()
    await page.getByRole('button', { name: 'বোন' }).click()
    await page.getByLabel('মোবাইল নম্বর').fill(PHONES.sumi)
    await page.getByRole('button', { name: 'যোগ করুন ও লগইন খুলুন' }).click()
    await expect(page.getByText(/আমন্ত্রণ পাঠানো হয়েছে/)).toBeVisible()

    const ctx = await browser.newContext({ baseURL: baseURL! })
    await setLang(ctx, 'bn')
    const sumi = await ctx.newPage()
    await loginViaApi(sumi, PHONES.sumi)
    await sumi.goto('/app')
    await expect(sumi.getByText(/Hasan family-তে বোন হিসেবে/)).toBeVisible()
    await sumi.getByRole('button', { name: 'পরিবারে যোগ দিন' }).click()
    await sumi.getByRole('dialog').getByRole('button', { name: 'পরিবারে যোগ দিন' }).click()
    await expect(sumi).toHaveURL(/\/app\/family/)
    await expect(sumi.getByRole('link', { name: /Bipul/ })).toBeVisible()
    await ctx.close()
    await page.goto('/app/family')
    await expect(page.getByRole('link', { name: /Sumi/ })).toBeVisible()
  })

  test('E2E-106 promote/demote admin; member cannot add members', async ({
    page,
    visit,
    testApi,
    browser,
    baseURL,
  }) => {
    await testApi.seed('family_basic')
    const ctx = await browser.newContext({ baseURL: baseURL! })
    await setLang(ctx, 'bn')
    const abbu = await ctx.newPage()
    await loginViaApi(abbu, PHONES.abbu)
    await abbu.goto('/app/family')
    await expect(abbu.getByRole('link', { name: /Bipul/ })).toBeVisible()
    await expect(abbu.getByRole('button', { name: 'সদস্য যোগ করুন' })).toHaveCount(0)

    await loginViaApi(page, PHONES.bipul)
    await visit('/app/family')
    await page.getByRole('link', { name: /Abbu/ }).click()
    await page.getByRole('button', { name: 'আরও অপশন' }).click()
    await page.getByRole('button', { name: 'অ্যাডমিন বানান' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'অ্যাডমিন বানান' }).click()
    await expect(page.getByText('এখন অ্যাডমিন')).toBeVisible()

    await abbu.reload()
    await expect(abbu.getByRole('button', { name: 'সদস্য যোগ করুন' })).toBeVisible()

    await page.getByRole('button', { name: 'আরও অপশন' }).click()
    await page.getByRole('button', { name: 'অ্যাডমিন অধিকার সরান' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'অ্যাডমিন অধিকার সরান' }).click()
    await abbu.reload()
    await expect(abbu.getByRole('link', { name: /Bipul/ })).toBeVisible()
    await expect(abbu.getByRole('button', { name: 'সদস্য যোগ করুন' })).toHaveCount(0)
    await ctx.close()
  })

  test('E2E-107 sessions & devices: sign out the other device', async ({ page, visit, testApi, browser, baseURL }) => {
    await testApi.seed('family_basic')
    const ctx = await browser.newContext({
      baseURL: baseURL!,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
    })
    await setLang(ctx, 'bn')
    const other = await ctx.newPage()
    await loginViaApi(other, PHONES.bipul)
    await other.goto('/app')
    await expect(other.getByText(/^(সুপ্রভাত|শুভ বিকাল|শুভ সন্ধ্যা), /).first()).toBeVisible()

    await loginViaApi(page, PHONES.bipul)
    await visit('/app/settings?section=privacy')
    await page.getByRole('button', { name: 'লগইন করা ডিভাইস' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText('এই ডিভাইস')).toBeVisible()
    await expect(sheet.getByText('Safari on iPhone')).toBeVisible()
    await sheet.getByRole('button', { name: 'লগ আউট', exact: true }).click()
    await expect(sheet.getByText('শুধু এই ডিভাইসেই লগইন করা আছে।')).toBeVisible()

    await other.goto('/app/family')
    await expect(other).toHaveURL(/\/login/)
    await ctx.close()
  })

  test('E2E-108 forgot password via email → reset → login', async ({ page, visit, testApi, request }) => {
    await testApi.seed('family_basic')
    await request.delete(`${process.env.MAILPIT_URL ?? 'http://localhost:58125'}/api/v1/messages`)
    await visit('/forgot')
    await page.getByLabel('মোবাইল নম্বর').fill(PHONES.bipul)
    await page.getByRole('button', { name: 'এগিয়ে যান' }).click()
    await expect(page.getByRole('status')).toContainText('যাচাই করা ইমেইল থাকলে')
    const mails = await testApi.emails('bipul@example.com')
    const link = /http\S+reset-password\?token=[\w-]+/.exec(mails.emails[0]?.text ?? '')?.[0]
    expect(link).toBeTruthy()
    await page.goto(new URL(link!).pathname + new URL(link!).search)
    await page.getByLabel('নতুন পাসওয়ার্ড', { exact: true }).fill('brand-new-pass')
    await page.getByLabel('নতুন পাসওয়ার্ডটি আবার লিখুন').fill('brand-new-pass')
    await page.getByRole('button', { name: 'নতুন পাসওয়ার্ড সেভ করুন' }).click()
    await expect(page.getByText('পাসওয়ার্ড বদলানো হয়েছে।')).toBeVisible()
    await page.getByRole('link', { name: 'লগইন করুন' }).click()
    await page.getByLabel('মোবাইল নম্বর').fill(PHONES.bipul)
    await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill('brand-new-pass')
    await page.getByRole('button', { name: 'লগইন করুন' }).click()
    await expect(page).toHaveURL(/\/app\/?$/)
  })

  test('E2E-111 SMS code at sign-up, and a forgotten password reset by SMS', async ({
    page,
    visit,
    testApi,
    checkPage,
  }) => {
    await testApi.smsMode('sink')
    try {
      await visit('/signup')
      await page.getByLabel('আপনার নাম').fill('রিনা আক্তার')
      await page.getByLabel('মোবাইল নম্বর').fill('01512345678')
      await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill('rina-strong-pass')
      await page.getByRole('checkbox', { name: /আমি/ }).check()
      await page.getByRole('checkbox', { name: /OpenAI/ }).check()
      await page.getByRole('button', { name: 'অ্যাকাউন্ট খুলুন' }).click()
      await expect(page.getByRole('heading', { name: 'নম্বর যাচাই করুন' })).toBeVisible()
      await checkPage()
      await page.getByLabel('SMS কোড').fill('000000')
      await page.getByRole('button', { name: 'যাচাই করে অ্যাকাউন্ট খুলুন' }).click()
      await expect(page.getByText('কোডটি ঠিক নয়।')).toBeVisible()
      await page.getByLabel('SMS কোড').fill(await testApi.smsCode('+8801512345678'))
      await page.getByRole('button', { name: 'যাচাই করে অ্যাকাউন্ট খুলুন' }).click()
      await expect(page).toHaveURL(/\/app\/onboarding/)

      await page.context().clearCookies()
      await visit('/forgot')
      await page.getByLabel('মোবাইল নম্বর').fill('01512345678')
      await page.getByRole('button', { name: 'এগিয়ে যান' }).click()
      await expect(page.getByText('SMS-এ ৬ সংখ্যার কোড পাঠিয়েছি')).toBeVisible()
      await checkPage()
      await page.getByLabel('SMS কোড').fill(await testApi.smsCode('+8801512345678'))
      await page.getByLabel('নতুন পাসওয়ার্ড', { exact: true }).fill('brand-new-pass')
      await page.getByLabel('নতুন পাসওয়ার্ডটি আবার লিখুন').fill('brand-new-pass')
      await page.getByRole('button', { name: 'নতুন পাসওয়ার্ড সেভ করুন' }).click()
      await expect(page.getByText('পাসওয়ার্ড বদলানো হয়েছে।')).toBeVisible()
      await page.getByRole('link', { name: 'লগইন করুন' }).click()
      await page.getByLabel('মোবাইল নম্বর').fill('01512345678')
      await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill('brand-new-pass')
      await page.getByRole('button', { name: 'লগইন করুন' }).click()
      await expect(page).toHaveURL(/\/app/)
    } finally {
      await testApi.smsMode('off')
    }
  })

  test('E2E-109 language switch persists across reload and on the login page', async ({ page, visit, testApi }) => {
    await testApi.seed('family_basic')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/settings?section=appearance')
    await page.getByRole('radio', { name: 'English' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.goto('/app/settings')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Log in')
  })

  test('E2E-110 dark theme renders and passes axe', async ({ page, visit, testApi }) => {
    await testApi.seed('family_basic')
    await loginViaApi(page, PHONES.bipul)
    // light is the default; dark is the account's choice
    const base = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
    const r = await page.request.patch(`${base}/api/v1/me`, {
      data: { theme: 'dark' },
      headers: { 'x-jotno': '1', origin: base },
    })
    expect(r.ok()).toBe(true)
    await visit('/app')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await visit('/app/family')
    // the login page only shows signed out (signed in, it goes straight to the app)
    await page.context().clearCookies({ name: 'jt_sid' })
    await visit(`/login`)
  })

  test('public auth pages fit small phones @layout', async ({ visit }) => {
    for (const path of ['/signup', '/login', '/forgot', '/']) await visit(path)
  })

  test('first visit opens the landing in Bangla, no language pick (no JS needed)', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL: baseURL!, javaScriptEnabled: false })
    const p = await ctx.newPage()
    await p.goto('/')
    await expect(p.locator('html')).toHaveAttribute('lang', 'bn')
    await expect(p.getByRole('heading', { level: 1 })).toContainText('আপনার পরিবারের মেডিকেল ফাইল')
    await expect(p.getByRole('link', { name: 'পরিবারের ফাইল খুলুন' })).toBeVisible()
    await ctx.close()
  })

  test('first visit is light even when the phone is set to dark', async ({ page, visit }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await visit('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})
