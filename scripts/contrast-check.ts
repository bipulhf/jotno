/**
 * Validates WCAG AA contrast for every text/background token pair in light and dark themes.
 * Parses apps/web/src/styles/tokens.css. Exit code 1 on any failure.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Theme = Record<string, string>

export function parseTokens(css: string): { light: Theme; dark: Theme } {
  const block = (selector: RegExp) => {
    const m = selector.exec(css)
    if (!m) throw new Error(`block not found: ${selector}`)
    const start = css.indexOf('{', m.index) + 1
    const end = css.indexOf('}', start)
    const out: Theme = {}
    for (const d of css.slice(start, end).matchAll(/--(jt-[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g))
      out[d[1] as string] = (d[2] as string).toLowerCase()
    return out
  }
  const light = block(/:root\s*\{/)
  const dark = { ...light, ...block(/\[data-theme=['"]dark['"]\]\s*\{/) }
  return { light, dark }
}

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** [foreground, background, minimum ratio, purpose] */
const PAIRS: [string, string, number, string][] = [
  ['jt-ink', 'jt-bg', 4.5, 'body text on app background'],
  ['jt-ink', 'jt-surface', 4.5, 'body text on cards'],
  ['jt-ink', 'jt-surface-sunken', 4.5, 'text on sunken surfaces'],
  ['jt-ink', 'jt-tint', 4.5, 'text on tinted cards'],
  ['jt-ink-2', 'jt-bg', 4.5, 'secondary text'],
  ['jt-ink-2', 'jt-surface', 4.5, 'secondary text on cards'],
  ['jt-ink-2', 'jt-tint', 4.5, 'secondary text on tinted cards'],
  ['jt-ink-3', 'jt-bg', 3, 'tertiary text (large / with icons only)'],
  ['jt-ink-3', 'jt-surface', 3, 'tertiary text on cards (large only)'],
  ['jt-primary', 'jt-surface', 4.5, 'links / outline buttons'],
  ['jt-primary', 'jt-bg', 4.5, 'links on background'],
  ['jt-on-primary', 'jt-primary', 4.5, 'filled primary button label'],
  ['jt-on-primary', 'jt-primary-pressed', 4.5, 'pressed primary button label'],
  ['jt-heading', 'jt-tint', 4.5, 'headings on tinted surfaces'],
  ['jt-heading', 'jt-surface', 4.5, 'headings on cards'],
  ['jt-focus', 'jt-bg', 3, 'focus ring vs background'],
  ['jt-focus', 'jt-surface', 3, 'focus ring vs cards'],
  ['jt-line-strong', 'jt-surface', 3, 'input borders'],
  ['jt-line-strong', 'jt-bg', 3, 'input borders on background'],
  ['jt-success-ink', 'jt-surface', 4.5, 'normal flag text'],
  ['jt-success-ink', 'jt-success-bg', 4.5, 'normal flag pill'],
  ['jt-success', 'jt-surface', 3, 'success icons'],
  ['jt-high', 'jt-surface', 4.5, 'high values / destructive text'],
  ['jt-high', 'jt-high-bg', 4.5, 'allergy chips / high pill'],
  ['jt-low', 'jt-surface', 4.5, 'low values'],
  ['jt-low', 'jt-low-bg', 4.5, 'low pill'],
  ['jt-amber', 'jt-surface', 4.5, 'warning text'],
  ['jt-amber', 'jt-amber-bg', 4.5, 'needs-check fields'],
  ['jt-surface', 'jt-high', 4.5, 'destructive filled button label'],
  ['jt-on-accent', 'jt-lilac', 4.5, 'text on lilac panels'],
  ['jt-on-accent', 'jt-sun', 4.5, 'text on sun panels'],
  ['jt-on-accent', 'jt-peach', 4.5, 'text on peach panels'],
  ['jt-on-accent', 'jt-lime', 4.5, 'text on lime panels'],
  ['jt-ink', 'jt-violet-soft', 4.5, 'text on soft violet'],
  ['jt-violet', 'jt-surface', 4.5, 'violet accent text / links'],
  ['jt-violet', 'jt-violet-soft', 4.5, 'violet text on soft violet pill'],
]
for (let i = 1; i <= 8; i++) {
  PAIRS.push([`jt-m${i}-tab`, 'jt-surface', 3, `member ${i} tab vs card`])
  PAIRS.push([`jt-m${i}-ink`, `jt-m${i}-bg`, 4.5, `member ${i} initials`])
}

export function check(themes: { light: Theme; dark: Theme }): string[] {
  const failures: string[] = []
  for (const [name, theme] of Object.entries(themes)) {
    for (const [fg, bg, min, why] of PAIRS) {
      const a = theme[fg]
      const b = theme[bg]
      if (!a || !b) {
        failures.push(`${name}: missing token ${!a ? fg : bg}`)
        continue
      }
      const r = contrast(a, b)
      if (r < min) failures.push(`${name}: ${fg} on ${bg} = ${r.toFixed(2)} < ${min} (${why})`)
    }
  }
  return failures
}

if (import.meta.main) {
  const css = readFileSync(join(import.meta.dir, '../apps/web/src/styles/tokens.css'), 'utf8')
  const failures = check(parseTokens(css))
  if (failures.length) {
    console.error(`Contrast check failed:\n${failures.map((f) => `  ✗ ${f}`).join('\n')}`)
    process.exit(1)
  }
  console.log(`Contrast check passed (${PAIRS.length} pairs × 2 themes)`)
}
