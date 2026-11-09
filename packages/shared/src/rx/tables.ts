import { toLatinDigits } from '../digits'

export type Form =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'suspension'
  | 'injection'
  | 'drops'
  | 'cream'
  | 'ointment'
  | 'inhaler'
  | 'sachet'
  | 'other'
export type Timing = 'before_meal' | 'after_meal' | 'with_meal' | 'empty_stomach' | 'bedtime' | 'none'

/** BD form words (05 §2), longest first so "tab." wins over "t". */
const FORM_WORDS: [RegExp, Form][] = [
  [/^(tab\.?|tablet|tabs|ট্যাব\.?|ট্যাবলেট)$/i, 'tablet'],
  [/^(cap\.?|capsule|caps|ক্যাপ\.?|ক্যাপসুল)$/i, 'capsule'],
  [/^(syp\.?|syr\.?|syrup|সিরাপ)$/i, 'syrup'],
  [/^(susp\.?|suspension|সাসপেনশন)$/i, 'suspension'],
  [/^(inj\.?|injection|ইনজ\.?|ইনজেকশন)$/i, 'injection'],
  [/^(drop|drops|gtt|ড্রপ)$/i, 'drops'],
  [/^(cream|ক্রিম)$/i, 'cream'],
  [/^(oint\.?|ointment|মলম)$/i, 'ointment'],
  [/^(inhaler|ইনহেলার|puff)$/i, 'inhaler'],
  [/^(sachet|sach\.?|স্যাশে)$/i, 'sachet'],
]

export function formFromWord(word: string): Form | null {
  const w = word.trim()
  for (const [re, f] of FORM_WORDS) if (re.test(w)) return f
  return null
}

/** Timing words in Bangla, English and Latin abbreviations. */
export function timingFromText(text: string | null | undefined): Timing | null {
  const s = (text ?? '').toLowerCase()
  if (!s) return null
  if (/খালি পেটে|empty stomach/.test(s)) return 'empty_stomach'
  if (/খাবারের আগে|ভরা পেটে নয়|before (meal|food)|\ba\/?c\b/.test(s)) return 'before_meal'
  if (/খাবারের পরে|খাওয়ার পর|after (meal|food)|\bp\/?c\b/.test(s)) return 'after_meal'
  if (/খাবারের সাথে|with (meal|food)/.test(s)) return 'with_meal'
  if (/শোবার আগে|ঘুমানোর আগে|bed ?time|\bh\/?s\b/.test(s)) return 'bedtime'
  return null
}

/**
 * Normalise a medicine line for drug matching: lowercase, Latin digits, strip form words and strength.
 * "Tab. Seclo 20 mg" → { name: "seclo", strength: "20 mg", form: "tablet" }.
 */
export function normalizeDrugText(raw: string): { name: string; strength: string | null; form: Form | null } {
  const s = toLatinDigits(raw).replace(/[()]/g, ' ').trim()
  const strengthMatch = /(\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%)(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:mg|ml))?)/i.exec(s)
  let form: Form | null = null
  const words = s.split(/\s+/).filter((w) => {
    const f = formFromWord(w)
    if (f && !form) {
      form = f
      return false
    }
    return true
  })
  let name = words.join(' ')
  if (strengthMatch) name = name.replace(strengthMatch[0], ' ')
  name = name
    .replace(/\b\d+(\.\d+)?\b(?!\s*\+)/g, ' ')
    .replace(/[০-৯\d]+\s*[+\-x×]\s*[\d০-৯]+.*$/, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  return { name, strength: strengthMatch ? strengthMatch[0].replace(/\s+/g, ' ').toLowerCase() : null, form }
}

/** "20 mg" vs "20mg" vs "20 MG" equal? */
export function sameStrength(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return true
  const n = (x: string) => toLatinDigits(x).toLowerCase().replace(/\s+/g, '')
  return n(a) === n(b) || n(b).startsWith(n(a))
}
