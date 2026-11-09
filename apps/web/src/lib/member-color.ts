import type { CSSProperties } from 'react'

export const MEMBER_COLOR_COUNT = 8

/** CSS custom properties for a member's colour (0-based index; 8+ repeat with a dashed tab). */
export function memberColorStyle(colorIndex: number): CSSProperties {
  const n = (((colorIndex % MEMBER_COLOR_COUNT) + MEMBER_COLOR_COUNT) % MEMBER_COLOR_COUNT) + 1
  return {
    '--m-tab': `var(--jt-m${n}-tab)`,
    '--m-bg': `var(--jt-m${n}-bg)`,
    '--m-ink': `var(--jt-m${n}-ink)`,
  } as CSSProperties
}

export const isDashedTab = (colorIndex: number) => colorIndex >= MEMBER_COLOR_COUNT

/** Initials from a display name: "Bipul Hasan" → "BH", "আম্মু" → "আ". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = Array.from(parts[0] ?? '')[0] ?? ''
  const isLatin = /[A-Za-z]/.test(first)
  if (!isLatin || parts.length === 1) return first.toUpperCase()
  const last = Array.from(parts[parts.length - 1] ?? '')[0] ?? ''
  return `${first}${last}`.toUpperCase()
}
