import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

test.describe('@phase13 titles and search engines', () => {
  test('E2E-1301 public pages carry a title, description, canonical link, social card and structured data', async ({
    page,
    context,
  }) => {
    await setLang(context, 'bn')
    await page.goto('/')
    await expect(page).toHaveTitle('যত্ন: পরিবারের মেডিকেল ফাইল, প্রেসক্রিপশন আর রিপোর্ট এক জায়গায়')
    const head = page.locator('head')
    await expect(head.locator('meta[name="description"]')).toHaveAttribute('content', /প্রেসক্রিপশন/)
    await expect(head.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jotno.bipulhf.dev/')
    await expect(head.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\/jotno-og\.png/)
    await expect(head.locator('meta[name="robots"]')).toHaveAttribute('content', /^index/)
    const ld = await head.locator('script[type="application/ld+json"]').allTextContents()
    const types = ld.map((j) => (JSON.parse(j) as { '@type': string })['@type'])
    expect(types).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'WebApplication', 'FAQPage']))
    // one description, one title: page tags replace the defaults
    await expect(head.locator('meta[name="description"]')).toHaveCount(1)

    await page.goto('/pricing')
    await expect(page).toHaveTitle('দাম ও প্ল্যান | যত্ন')
    await expect(head.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jotno.bipulhf.dev/pricing')

    await setLang(context, 'en')
    await page.goto('/contact')
    await expect(page).toHaveTitle('Contact us | Jotno')
    await expect(head.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US')

    expect((await page.request.get('/robots.txt')).status()).toBe(200)
    expect(await (await page.request.get('/robots.txt')).text()).toContain('Disallow: /app')
    expect(await (await page.request.get('/sitemap.xml')).text()).toContain(
      '<loc>https://jotno.bipulhf.dev/pricing</loc>',
    )
    expect((await page.request.get('/og/jotno-og.png')).status()).toBe(200)
  })

  test('E2E-1302 private screens are never indexed and name the screen in the tab', async ({
    page,
    context,
    testApi,
    visit,
  }) => {
    await testApi.reset()
    await testApi.seed('family_with_records')
    await setLang(context, 'bn')
    await loginViaApi(page, PHONES.bipul)
    await visit('/app/records')
    await expect(page).toHaveTitle('রেকর্ড | যত্ন')
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
    await visit('/app/settings')
    await expect(page).toHaveTitle('সেটিংস | যত্ন')
  })

  test('E2E-1303 app pages need a login, login and sign-up skip to the app, and Back after logout shows no app @critical', async ({
    page,
    context,
    testApi,
  }) => {
    await testApi.reset()
    await testApi.seed('family_with_records')
    await setLang(context, 'bn')
    await page.goto('/app/records')
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Frecords/)
    await page.goto('/forgot')
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')

    await loginViaApi(page, PHONES.bipul)
    for (const path of ['/login', '/signup', '/forgot']) {
      await page.goto(path)
      await expect(page, path).toHaveURL(/\/app\/?$/)
    }
    await page.goto('/login?next=%2Fapp%2Freminders')
    await expect(page).toHaveURL(/\/app\/reminders/)

    await page.goto('/app/settings')
    await page.getByRole('button', { name: 'লগ আউট' }).click()
    await expect(page).toHaveURL(/\/login/)
    await page.goBack()
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('লগইন')
  })

  test('E2E-1304 the site bar turns into a floating bar when scrolling, stays in view, and is full width at the top', async ({
    page,
    context,
  }) => {
    await setLang(context, 'bn')
    await page.goto('/')
    const nav = page.locator('header nav').first()
    const box = async () => (await nav.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
    const width = page.viewportSize()?.width ?? 0
    // the page must be interactive (its scroll listener attached) before scrolling
    await page.waitForLoadState('networkidle')
    await expect(nav).toHaveAttribute('data-state', 'expanded')
    expect((await box()).width).toBeGreaterThanOrEqual(width - 1)
    for (const y of [300, 700, 1200]) await page.evaluate((to) => window.scrollTo(0, to), y)
    await expect(nav).toHaveAttribute('data-state', 'compact')
    // inset from the screen edges and never hidden while reading down the page
    await expect.poll(async () => (await box()).x).toBeGreaterThan(8)
    expect((await box()).y).toBeGreaterThanOrEqual(0)
    await expect(nav.getByRole('link', { name: 'শুরু করুন' })).toBeInViewport()
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(nav).toHaveAttribute('data-state', 'expanded')
    await expect.poll(async () => (await box()).width).toBeGreaterThanOrEqual(width - 1)
  })
})
