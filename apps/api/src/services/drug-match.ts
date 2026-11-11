import { numbersAgree, parseMedicineName, strengthNumbers } from '@jotno/shared/rx/tables'
import type { DrugSuggestion } from '@jotno/shared/types/review'
import { sql } from '../db'

type Row = {
  id: string
  brand_name: string
  generic_name: string
  strength: string | null
  form: string | null
  score: number
  trigram: number
  full_close: number
}

/** Products offered to the AI's second look at an unsure line. */
const POOL_SIZE = 8

/** Letters a brand name may differ by and still count as close: none for very short names. */
export const allowedEdits = (n: number) => (n <= 3 ? 0 : n <= 7 ? 1 : 2)

/** Same active ingredients in any order, salts ignored ("Paracetamol + Caffeine" is not "Paracetamol"). */
const sameGeneric = (a: string | null, b: string | null) => {
  if (!a || !b) return false
  const parts = (x: string) =>
    x
      .toLowerCase()
      .split(/[+,/&]|\band\b/)
      // the main name of each ingredient, without its salt ("Fexofenadine Hydrochloride" is fexofenadine)
      .map((w) => (w.trim().match(/[a-z]+/) ?? [''])[0])
      .filter(Boolean)
      .sort()
      .join('+')
  return parts(a) === parts(b)
}

/**
 * Match a medicine line against the register (05 §1.5.4), close rather than exact:
 * - trigram similarity of brand names, aliases (and generic names when there is no brand);
 * - edit distance, so a brand misread by a letter or two (handwriting, OCR) still matches;
 * - the brand found inside a longer line ("Napa Extra 500 Square").
 * Strengths are compared as the numbers written ("5/20MG" fits "5 mg+20 mg", not "5 mg+40 mg"), counting a
 * number that is part of the brand ("Mixtard 30"). A strong name match whose strength fits is picked; it is
 * marked `close` (the user is asked to check) when more than one strength or form of the brand still fits.
 * An almost-identical name (a letter or two off, or found in part of the line) is picked too, as is a name whose
 * strength doesn't fit; both are always marked `close` so the user checks them.
 */
export async function matchDrug(m: {
  brand: string | null
  rawText: string
  genericGuess: string | null
  strength: string | null
  /** The form read by the AI (tablet, injection…), when there is one. */
  form?: string | null
}): Promise<{ match: DrugSuggestion | null; suggestions: DrugSuggestion[]; close: boolean; pool: DrugSuggestion[] }> {
  const parsed = parseMedicineName(m.brand ?? m.rawText)
  // the form from the AI, else from the brand or the whole line ("Tab." stays on the line when the brand is split)
  const line = { ...parsed, form: m.form ?? parsed.form ?? parseMedicineName(m.rawText).form }
  const q = line.name.slice(0, 120)
  // the strength read by the AI when there is one, else the numbers written on the line
  const written = m.strength ? strengthNumbers(m.strength) : line.numbers
  if (q.length < 2) return { match: null, suggestions: [], close: false, pool: [] }
  // the brand alone, and with the number written after it for brands that carry one ("mixtard 30")
  const wholes = [...new Set([q, line.nameWithNumber?.slice(0, 120)].filter((w): w is string => Boolean(w)))]
  const useGeneric = !m.brand && m.genericGuess ? m.genericGuess.toLowerCase() : null
  // the brand may be followed by other words on the line ("napa extra square"): also try its first 1-3 words
  const words = q.split(' ')
  const parts = [1, 2, 3]
    .filter((n) => n < words.length)
    .map((n) => ({ text: words.slice(0, n).join(' '), weight: Math.min(0.9, 0.65 + 0.1 * n) }))
    .filter((p) => p.text.length >= 3)
  const phrases = [...wholes.map((text) => ({ text, weight: 1 })), ...parts]
  const s = sql()
  const or = (list: ReturnType<typeof s>[]) => list.reduce((a, b) => s`${a} or ${b}`)
  // candidates through the indexes only: trigram GIN for names and phrases, a small alias set, and for the
  // edit distance the same first letter and a similar length (btree), so the register is never scanned
  const editable = phrases.filter((p) => allowedEdits(p.text.length) > 0)
  // 1 - edits/length when the brand is within the allowed edits of this text (same first letter), else 0
  const editScore = (text: string, weight: number) => {
    const k = allowedEdits(text.length)
    return k > 0
      ? s`, case when left(lower(d.brand_name), 1) = left(${text}, 1)
              and levenshtein_less_equal(lower(d.brand_name), ${text}, ${k}) <= ${k}
            then (1 - levenshtein_less_equal(lower(d.brand_name), ${text}, ${k})::float
                      / greatest(length(d.brand_name), ${text.length})) * ${weight}
            else 0 end`
      : s``
  }
  const rows = await s<Row[]>`
    with hits as (
      select id from drugs where ${or(phrases.map((p) => s`lower(brand_name) % ${p.text}`))}
        or lower(brand_name) = any(${wholes}::text[])
      ${useGeneric ? s`or lower(generic_name) % ${useGeneric}` : s``}
      union
      select id from drugs
       where cardinality(aliases) > 0 and exists (select 1 from unnest(aliases) a where lower(a) % ${q})
      ${editable
        .map((p) => {
          const k = allowedEdits(p.text.length)
          return s`union
      select id from drugs
       where left(lower(brand_name), 1) = left(${p.text}, 1)
         and length(brand_name) between ${p.text.length - k} and ${p.text.length + k}
         and levenshtein_less_equal(lower(brand_name), ${p.text}, ${k}) <= ${k}`
        })
        .reduce((a, b) => s`${a} ${b}`, s``)}
    ), scored as (
      select d.id, d.brand_name, d.generic_name, d.strength, d.form,
        greatest(
          ${wholes.map((w) => s`similarity(lower(d.brand_name), ${w})`).reduce((a, b) => s`${a}, ${b}`)},
          coalesce((select max(similarity(lower(a), ${q})) from unnest(d.aliases) a), 0),
          ${useGeneric ? s`similarity(lower(d.generic_name), ${useGeneric})` : s`0`}
        )::float as trigram,
        greatest(0 ${wholes.map((w) => editScore(w, 1)).reduce((a, b) => s`${a} ${b}`, s``)})::float as full_close,
        greatest(0 ${parts.map((p) => s`, similarity(lower(d.brand_name), ${p.text}) * ${p.weight} ${editScore(p.text, p.weight)}`).reduce((x, y) => s`${x} ${y}`, s``)})::float as part_close
      from drugs d join hits using (id)
    )
    select id, brand_name, generic_name, strength, form, trigram, full_close,
      greatest(trigram, full_close, part_close) as score
      from scored
     order by score desc, trigram desc, brand_name
     limit 40`
  const all = rows.map((r) => {
    // a brand that carries a number ("Mixtard 30") is the same name as "MIXTARD" with "30/70 u100" as strength
    const stem = parseMedicineName(r.brand_name).name === q && /\d/.test(r.brand_name)
    const trigram = stem ? Math.max(r.trigram, 0.95) : r.trigram
    return {
      id: r.id,
      brandName: r.brand_name,
      genericName: r.generic_name,
      strength: r.strength,
      form: r.form,
      score: Math.round(Math.max(r.score, trigram) * 100) / 100,
      trigram,
      whole: Math.max(trigram, r.full_close),
    }
  })
  // what the paper says: the numbers fit this product's strength (and any number in its brand), the form fits
  const fits = (d: (typeof all)[number]): boolean | null =>
    written.length ? numbersAgree(written, [...strengthNumbers(d.brandName), ...strengthNumbers(d.strength)]) : null
  const formFits = (d: (typeof all)[number]) => !line.form || !d.form || d.form.includes(line.form)
  // ties go to the product whose generic name, strength and form agree with the paper
  const rank = (d: (typeof all)[number]) =>
    d.score +
    (sameGeneric(m.genericGuess, d.genericName) ? 0.1 : 0) +
    (fits(d) ? 0.05 : 0) +
    (line.form && formFits(d) ? 0.02 : 0)
  all.sort((a, b) => rank(b) - rank(a) || b.trigram - a.trigram)
  // one entry per brand (the register lists each plant and strength separately); the best variant first
  const seen = new Set<string>()
  const unique = all.filter((d) => {
    const key = d.brandName.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const strip = ({ trigram: _t, whole: _w, ...d }: (typeof unique)[number]): DrugSuggestion => d
  const top = unique[0]
  const brand = top?.brandName.toLowerCase()
  // the other strengths and forms of the best brand come first, so a wrong strength is one tap to fix
  const seenVariant = new Set<string>()
  const otherVariants = all.filter((d) => {
    const key = `${d.strength ?? ''}|${d.form ?? ''}`
    if (d.brandName.toLowerCase() !== brand || d.id === top?.id || seenVariant.has(key)) return false
    seenVariant.add(key)
    return fits(d) !== false
  })
  const suggestions = [...(top ? [top] : []), ...otherVariants.slice(0, 2), ...unique.slice(1)].slice(0, 4).map(strip)
  // the best distinct products (brand, strength, form) for a second look by the AI when the line is unsure
  const seenProduct = new Set<string>()
  const pool = all
    .filter((d) => {
      const key = `${d.brandName.toLowerCase()}|${d.strength ?? ''}|${d.form ?? ''}`
      if (seenProduct.has(key)) return false
      seenProduct.add(key)
      return true
    })
    .slice(0, POOL_SIZE)
    .map(strip)
  if (!top) return { match: null, suggestions, close: false, pool }
  // more than one strength or form of this brand still fits, or another brand of the same name ("Mixtard 30"
  // and "Mixtard 50" for "Mixtard"): pick the best, but ask the user to check
  const variants = new Set(
    all
      .filter((d) => d.brandName.toLowerCase() === brand && fits(d) !== false && formFits(d))
      .map((d) => `${d.strength ?? ''}|${d.form ?? ''}`),
  )
  const sameName = unique.filter((d) => d.trigram >= 0.95 && fits(d) !== false).length > 1
  // the same name with a strength that fits: picked as sure unless several products still fit
  if (top.trigram >= 0.75 && fits(top) !== false)
    return { match: strip(top), suggestions, close: variants.size > 1 || sameName, pool }
  // an almost-identical name (a letter or two off, or part of the line) is a match too, but the user checks it,
  // and so does a strength that doesn't fit what the paper says
  if (top.score >= 0.6) return { match: strip(top), suggestions, close: true, pool }
  return { match: null, suggestions, close: false, pool }
}
