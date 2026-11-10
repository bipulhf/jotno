import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { loginViaApi, PHONES, setLang } from '../support/session'

type Fam = {
  familyId: string
  members: Record<'bipul' | 'nusrat' | 'abbu' | 'ammu' | 'ayaan', { memberId: string; userId: string | null }>
}
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const H = { 'x-jotno': '1', origin: BASE }

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

test.describe('@phase9 hardening', () => {
  test('E2E-902 the landing page is complete without JavaScript', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, locale: 'bn-BD' })
    await setLang(ctx, 'bn')
    const page = await ctx.newPage()
    await page.goto('/')
    await expect(
      page.getByRole('heading', { level: 1, name: 'আপনার পরিবারের মেডিকেল ফাইল — গোছানো, খুঁজে পাওয়া সহজ, সবসময় সাথে।' }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'পরিবারের ফাইল খুলুন' })).toBeVisible()
    await expect(page.getByRole('link', { name: /গোপনীয়তা/ }).first()).toBeVisible()
    await ctx.close()
  })

  test('E2E-903 large text and 200% zoom: no sideways scrolling on the main screens', async ({
    page,
    testApi,
    context,
  }) => {
    await testApi.reset()
    const fam = await testApi.seed<Fam>('family_with_records')
    await setLang(context, 'bn')
    await loginViaApi(page, PHONES.bipul)
    await page.request.patch('/api/v1/me', { headers: H, data: { textSize: 'large' } })
    const paths = ['/app', '/app/records', '/app/review', '/app/ask', `/app/family/${fam.members.abbu.memberId}`]
    // a 360 px phone with large text, and a 1280 px desktop at 200% zoom (640 CSS px)
    for (const width of [360, 640]) {
      await page.setViewportSize({ width, height: 800 })
      for (const p of paths) {
        await page.goto(p)
        await page.waitForLoadState('networkidle')
        expect(await noSideScroll(page), `${p} at ${width}px`).toBe(true)
      }
    }
  })

  test('E2E-904 security headers on the app, the API and the public pages', async ({ page, testApi }) => {
    await testApi.reset()
    await testApi.seed('with_sharing')
    const check = async (path: string, extra: Record<string, string | RegExp> = {}) => {
      const r = await page.request.get(path, { maxRedirects: 0 })
      const h = r.headers()
      expect(h['x-content-type-options'], path).toBe('nosniff')
      expect(h['x-frame-options'], path).toBe('DENY')
      expect(h['content-security-policy'] ?? '', path).toContain("frame-ancestors 'none'")
      for (const [k, v] of Object.entries(extra))
        typeof v === 'string' ? expect(h[k], `${path} ${k}`).toBe(v) : expect(h[k] ?? '', `${path} ${k}`).toMatch(v)
      return h
    }
    const html = await check('/', { 'content-security-policy': /script-src 'self' 'nonce-[0-9a-f]{32}'/ })
    expect(html['permissions-policy']).toContain('camera=(self)')
    await check('/app', { 'content-security-policy': /'nonce-/ })
    await check('/api/v1/me')
    for (const p of ['/s/demoShareToken0000000A', '/e/demoEmergencyToken000A', '/s/unknownTokenZZZZZZZZZZ']) {
      await check(p, {
        'x-robots-tag': 'noindex, nofollow',
        'cache-control': 'no-store',
        'referrer-policy': 'no-referrer',
      })
    }
    await check('/api/v1/public/emergency/demoEmergencyToken000A', {
      'x-robots-tag': 'noindex, nofollow',
      'cache-control': 'no-store',
    })
    // every inline script carries the nonce from the header
    const r = await page.request.get('/')
    const nonce = /'nonce-([0-9a-f]+)'/.exec(r.headers()['content-security-policy'] ?? '')?.[1]
    const body = await r.text()
    const inline = [...body.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)].map((m) => m[0])
    expect(inline.length).toBeGreaterThan(0)
    for (const tag of inline) expect(tag).toContain(`nonce="${nonce}"`)
  })
})
