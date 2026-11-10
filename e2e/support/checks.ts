import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }))
  expect(r.sw, `horizontal scroll: scrollWidth ${r.sw} > ${r.w}`).toBeLessThanOrEqual(r.w)
}

export async function expectNoMissingTranslations(page: Page): Promise<void> {
  // biome-ignore lint/performance/useDomNodeTextContent: visible text only
  const text = await page.evaluate(() => document.body.innerText)
  const m = /⟦[^⟧]+⟧/.exec(text)
  expect(m?.[0] ?? null, 'missing translation').toBeNull()
}

export async function expectAxeClean(page: Page): Promise<void> {
  // entrance animations fade colours in; check the settled page, not a frame in the middle of a fade
  // (looping ones such as the marquee, scroll-linked reveals and auto-playing demos marked data-autoplay,
  // which restart every few seconds, never "finish" and are left alone)
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const target = (a.effect as KeyframeEffect | null)?.target
      return (
        a.playState !== 'running' ||
        !(a.timeline instanceof DocumentTimeline) ||
        a.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY ||
        (target instanceof Element && target.closest('[data-autoplay]') !== null)
      )
    }),
  )
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  const summary = bad.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .map((n) => n.target.join(' '))
        .slice(0, 3)
        .join(' | ')}`,
  )
  expect(summary, 'axe serious/critical violations').toEqual([])
}

/** Visible interactive elements ≥ 44×44 (inline links inside running text excepted). */
export async function expectTapTargets(page: Page): Promise<void> {
  const small = await page.evaluate(() => {
    const out: string[] = []
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>(
        'button, a, [role=button], input, select, textarea, [role=radio], [role=tab]',
      ),
    )) {
      const r = el.getBoundingClientRect()
      if (r.width <= 1 || r.height <= 1) continue
      const style = getComputedStyle(el)
      if (style.visibility === 'hidden' || style.display === 'none') continue
      if (el.closest('[data-tap-exempt]')) continue
      if (el.tagName === 'A' && el.closest('p, li') && style.display === 'inline') continue
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) continue
      if (r.width < 44 || r.height < 44)
        out.push(
          `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`,
        )
    }
    return out
  })
  expect(small, 'tap targets smaller than 44×44').toEqual([])
}
