import { diffDays, isIsoDate } from '../dates'
import { trigramSimilarity } from '../labs/normalize'

export type DocType = 'prescription' | 'test_report' | 'bill' | 'other'

/** User hint wins unless the model is ≥ 0.9 sure of something else (05 §1.5.1). */
export function decideType(
  hint: DocType | null | undefined,
  model: DocType,
  confidence: number,
): { type: DocType; overridden: boolean } {
  if (!hint) return { type: model, overridden: false }
  if (model !== hint && confidence >= 0.9) return { type: model, overridden: true }
  return { type: hint, overridden: false }
}

/** Future dates or > 50 years old → null (low confidence). */
export function validateDocDate(date: string | null, today: string): string | null {
  if (!date || !isIsoDate(date)) return null
  const d = diffDays(date, today)
  if (d < 0 || d > 50 * 366) return null
  return date
}

const nameNorm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(md|mst|mrs?|ms|mohammad|mohammed|muhammad|begum|khatun)\b\.?/g, ' ')
    .replace(/[^a-zঀ-৿ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Patient-name check (05 §1.5.7): warn when the document's name is present and similarity to every
 * candidate (member display name, linked user's name) is below 0.4. Different scripts can't be compared → warn.
 */
export function patientNameMismatch(
  docName: string | null | undefined,
  candidates: (string | null | undefined)[],
): boolean {
  if (!docName?.trim()) return false
  const a = nameNorm(docName)
  if (!a) return false
  const best = Math.max(
    0,
    ...candidates
      .filter((c): c is string => Boolean(c?.trim()))
      .map((c) => {
        const b = nameNorm(c)
        if (!b) return 0
        if (a.includes(b) || b.includes(a)) return 1
        return trigramSimilarity(a, b)
      }),
  )
  return best < 0.4
}

export type CheckItem = { path: string; kind: 'field' | 'medicine' | 'test' | 'unmatched' | 'close'; index?: number }

/** "Please check these": every field/item with confidence < 0.75 plus every unmatched medicine (05 §1.5.9). */
export function lowConfidenceList(input: {
  fieldConfidence: { path: string; confidence: number }[]
  medicines: { confidence: number; matched: boolean; close?: boolean }[]
  tests: { confidence: number }[]
  dateMissing: boolean
}): CheckItem[] {
  const out: CheckItem[] = []
  for (const f of input.fieldConfidence) if (f.confidence < 0.75) out.push({ path: f.path, kind: 'field' })
  if (input.dateMissing && !out.some((x) => x.path === 'documentDate'))
    out.push({ path: 'documentDate', kind: 'field' })
  input.medicines.forEach((m, i) => {
    if (m.confidence < 0.75) out.push({ path: `medicines.${i}`, kind: 'medicine', index: i })
    else if (!m.matched) out.push({ path: `medicines.${i}`, kind: 'unmatched', index: i })
    else if (m.close) out.push({ path: `medicines.${i}`, kind: 'close', index: i })
  })
  input.tests.forEach((t, i) => {
    if (t.confidence < 0.75) out.push({ path: `tests.${i}`, kind: 'test', index: i })
  })
  return out
}
