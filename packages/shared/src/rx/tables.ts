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

/** Numbers of a strength in order, units ignored: "5 mg+20 mg" → [5, 20]; "30%+70% in 100 IU/ml" → [30, 70, 100]. */
export function strengthNumbers(text: string | null | undefined): number[] {
  return (toLatinDigits(text ?? '').match(/\d+(?:\.\d+)?|\.\d+/g) ?? []).map(Number)
}

/** `line` appears in order inside `drug` (not necessarily side by side): [5, 50] in [5, 50] but not in [5, 25]. */
export function numbersAgree(line: number[], drug: number[]): boolean {
  let j = 0
  for (const n of drug) if (j < line.length && Math.abs(n - (line[j] ?? Number.NaN)) < 1e-9) j++
  return j === line.length
}

export type MedicineName = {
  /** Brand words only ("mixtard", "reelife ds", "cardi-q"). */
  name: string
  /** The brand with the number written right after it, for brands that carry one ("mixtard 30"). */
  nameWithNumber: string | null
  /** Strength numbers as written ("30/70 U100" → [30, 70, 100]); dose patterns and durations left out. */
  numbers: number[]
  form: Form | null
}

const UNIT_WORD = /^(?:mg|mcg|µg|ug|g|gm|kg|ml|l|iu|i\.u\.?|units?|u|%|mmol|meq|mi\.?গ্রা\.?|মি\.গ্রা\.|মিগ্রা|মিলি)$/i
/** Strength-like: "20", "20mg", "5/20mg", "25+10mg", "2.5/500", "u100", "500mg/5ml", "30%". */
const STRENGTH_TOKEN = /^(?:u?\d|\.\d)[\d.,]*(?:[a-zµ%.]*)(?:[/+][\d.]+[a-zµ%.]*)*(?:\/[a-z]+)?$/i
/** Dose patterns ("1+0+1", "1-0-1", "০+০+১") are single digits joined by + or -. */
const DOSE_TOKEN = /^(?:[0-9½]\s*[+-]\s*){1,3}[0-9½]$/
/** A unit carrying the rest of a strength: "mg/5" in "120 mg/5 ml". */
const UNIT_TAIL = /^[a-zµ%.]+(?:[/+][\d.]*[a-zµ%.]*)+$/i
const DURATION_WORD = /^(?:days?|weeks?|months?|দিন|সপ্তাহ|মাস)$/i

/**
 * Read the medicine name and strength from a prescription line the way doctors write it:
 * "ABECAB 5/20MG" → abecab [5, 20]; "REELIFE DS 25+10MG" → reelife ds [25, 10]; "MIXTARD 30/70 U100" →
 * mixtard (or mixtard 30) [30, 70, 100]; "Levocar 330" → levocar [330]; "Tab. Seclo 20 mg 1+0+1" → seclo [20].
 */
export function parseMedicineName(raw: string): MedicineName {
  const text = toLatinDigits(raw)
    .toLowerCase()
    .replace(/[()]/g, ' ')
    // "mixtard-30" → "mixtard 30" (a hyphen between letters stays: "cardi-q")
    .replace(/(\p{L})-(\d)/gu, '$1 $2')
    .replace(/\s*([/+])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  let form: Form | null = null
  const nameWords: string[] = []
  const numbers: number[] = []
  let firstNumber: string | null = null
  let inStrength = false
  for (const w of text.split(' ').filter(Boolean)) {
    const f = formFromWord(w)
    if (f) {
      form ??= f
      continue
    }
    if (DOSE_TOKEN.test(w)) break
    if (STRENGTH_TOKEN.test(w) || (inStrength && (UNIT_WORD.test(w) || UNIT_TAIL.test(w)))) {
      if (DURATION_WORD.test(w)) break
      inStrength = true
      firstNumber ??= (w.match(/^u?(\d+(?:\.\d+)?)/) ?? [])[1] ?? null
      numbers.push(...strengthNumbers(w))
      continue
    }
    if (inStrength) break
    nameWords.push(w.replace(/[-.,:;]+$/, ''))
  }
  const name = nameWords.filter(Boolean).join(' ')
  return { name, nameWithNumber: name && firstNumber ? `${name} ${firstNumber}` : null, numbers, form }
}
