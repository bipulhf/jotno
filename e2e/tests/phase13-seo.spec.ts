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
    await page.goto('/forgot')
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  })
})
