import { normalizeDrugText, sameStrength } from '@jotno/shared/rx/tables'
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
 * A strong trigram match with an agreeing strength is picked as before. A close match is picked only when it
 * clearly beats the next product and the strength or generic name agrees, and it is marked `close` so the
 * user is asked to check it.
 */
export async function matchDrug(m: {
  brand: string | null
  rawText: string
  genericGuess: string | null
  strength: string | null
}): Promise<{ match: DrugSuggestion | null; suggestions: DrugSuggestion[]; close: boolean }> {
  const base = normalizeDrugText(m.brand ?? m.rawText)
  const q = base.name.slice(0, 120)
  const strength = m.strength ?? base.strength
  if (q.length < 2) return { match: null, suggestions: [], close: false }
  const useGeneric = !m.brand && m.genericGuess ? m.genericGuess.toLowerCase() : null
  // the brand may be followed by other words on the line ("napa extra square"): also try its first 1-3 words
  const words = q.split(' ')
  const parts = [1, 2, 3]
    .filter((n) => n < words.length)
    .map((n) => ({ text: words.slice(0, n).join(' '), weight: Math.min(0.9, 0.65 + 0.1 * n) }))
    .filter((p) => p.text.length >= 3)
  const phrases = [{ text: q, weight: 1 }, ...parts]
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
        or lower(brand_name) = ${q}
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
          similarity(lower(d.brand_name), ${q}),
          coalesce((select max(similarity(lower(a), ${q})) from unnest(d.aliases) a), 0),
          ${useGeneric ? s`similarity(lower(d.generic_name), ${useGeneric})` : s`0`}
        )::float as trigram,
        greatest(0 ${editScore(q, 1)})::float as full_close,
        greatest(0 ${parts.map((p) => s`, similarity(lower(d.brand_name), ${p.text}) * ${p.weight} ${editScore(p.text, p.weight)}`).reduce((x, y) => s`${x} ${y}`, s``)})::float as part_close
      from drugs d join hits using (id)
    )
    select id, brand_name, generic_name, strength, form, trigram, full_close,
      greatest(trigram, full_close, part_close) as score
      from scored
     order by score desc, trigram desc, brand_name
     limit 40`
  const all = rows.map((r) => ({
    id: r.id,
    brandName: r.brand_name,
    genericName: r.generic_name,
    strength: r.strength,
    form: r.form,
    score: Math.round(r.score * 100) / 100,
    trigram: r.trigram,
    whole: Math.max(r.trigram, r.full_close),
  }))
  // ties go to the product whose generic name and strength agree with what the paper says
  const rank = (d: (typeof all)[number]) =>
    d.score +
    (sameGeneric(m.genericGuess, d.genericName) ? 0.1 : 0) +
    (strength && d.strength && sameStrength(strength, d.strength) ? 0.03 : 0)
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
  const suggestions = unique.slice(0, 3).map(strip)
  const top = unique[0]
  if (!top || !sameStrength(strength, top.strength)) return { match: null, suggestions, close: false }
  if (top.trigram >= 0.75) return { match: strip(top), suggestions, close: false }
  // a close match must stand out from the next different product, and something besides the name must agree
  const next = unique[1]
  const clearLead = !next || rank(top) - rank(next) >= 0.08
  const backedUp = Boolean(strength && top.strength) || sameGeneric(m.genericGuess, top.genericName)
  // a brand found only in part of the line ("Napa" in "Napa Extra") is suggested, never picked
  if (top.whole >= 0.7 && clearLead && backedUp) return { match: strip(top), suggestions, close: true }
  return { match: null, suggestions, close: false }
}
