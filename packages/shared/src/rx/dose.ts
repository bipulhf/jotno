import { toLatinDigits } from '../digits'

export type Slot = 'morning' | 'noon' | 'evening' | 'night'
export type DoseParse = { parts: number[]; slots: Slot[]; normalized: string }

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }

function parsePart(raw: string): number | null {
  const s = raw.trim()
  if (s === '') return null
  if (s in FRACTIONS) return FRACTIONS[s] ?? null
  const mixed = /^(\d+)\s*([½¼¾])$/.exec(s)
  if (mixed) return Number(mixed[1]) + (FRACTIONS[mixed[2] as string] ?? 0)
  const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(s)
  if (frac) {
    const d = Number(frac[2])
    return d === 0 ? null : Number(frac[1]) / d
  }
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
  return null
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100))

/**
 * Bangladeshi dose notation → slots. "1+0+1", "১+০+১", "1-0-1", "½+0+½", "1/2+0+1/2", "1+1+1+1".
 * 3 parts = morning/noon/night; 4 parts = morning/noon/evening/night. Returns null when unparseable.
 */
export function parseDosePattern(input: string | null | undefined): DoseParse | null {
  if (!input) return null
  let s = toLatinDigits(input).replace(/[−–—]/g, '-').replace(/[×x*]/gi, '+').replace(/\s+/g, ' ').trim()
  // find the pattern inside surrounding words like "Tab. Seclo 20 1+0+1 before meal"
  const PART = String.raw`(?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?\s?[½¼¾]?|[½¼¾⅓⅔])`
  const re = new RegExp(
    String.raw`(?<![\d./]|[+\-]\s*)${PART}(?:\s*[+\-]\s*${PART}){2,3}(?![\d./]|\s*[+\-]\s*[\d½¼¾⅓⅔])`,
  )
  const m = re.exec(s)
  if (!m) return null
  s = m[0].trim()
  const raw = s.split(/\s*[+-]\s*/)
  if (raw.length !== 3 && raw.length !== 4) return null
  const parts = raw.map(parsePart)
  if (parts.some((p) => p === null || (p as number) > 10)) return null
  const nums = parts as number[]
  const names: Slot[] = nums.length === 3 ? ['morning', 'noon', 'night'] : ['morning', 'noon', 'evening', 'night']
  return { parts: nums, slots: names.filter((_, i) => (nums[i] ?? 0) > 0), normalized: nums.map(fmt).join('+') }
}

/** "7 days" / "৭ দিন" / "2 weeks" / "1 month" / "চলবে" → days or continuing. */
export function parseDuration(input: string | null | undefined): { days: number | null; continuing: boolean } {
  if (!input) return { days: null, continuing: false }
  const s = toLatinDigits(input).toLowerCase().trim()
  if (/(চলবে|continue|cont\.?|চালিয়ে|ongoing|to be continued)/.test(s)) return { days: null, continuing: true }
  const m = /(\d+(?:\.\d+)?)\s*(দিন|days?|d\b|সপ্তাহ|weeks?|wks?|wk\b|মাস|months?|mo\b|বছর|years?|yr)/.exec(s)
  if (!m) {
    const bare = /^(\d+)$/.exec(s)
    return { days: bare ? Number(bare[1]) : null, continuing: false }
  }
  const n = Number(m[1])
  const unit = m[2] ?? ''
  const mult = /সপ্তাহ|week|wk/.test(unit) ? 7 : /মাস|month|mo/.test(unit) ? 30 : /বছর|year|yr/.test(unit) ? 365 : 1
  return { days: Math.round(n * mult), continuing: false }
}
