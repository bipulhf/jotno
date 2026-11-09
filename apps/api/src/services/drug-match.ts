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
}

/**
 * Trigram match of a medicine line against brand names + aliases (and generic names when no brand) — 05 §1.5.4.
 * Auto-selects when score ≥ 0.75 and the strength agrees (if both present).
 */
export async function matchDrug(m: {
  brand: string | null
  rawText: string
  genericGuess: string | null
  strength: string | null
}): Promise<{ match: DrugSuggestion | null; suggestions: DrugSuggestion[] }> {
  const base = normalizeDrugText(m.brand ?? m.rawText)
  const q = base.name
  const strength = m.strength ?? base.strength
  if (q.length < 2) return { match: null, suggestions: [] }
  const useGeneric = !m.brand && m.genericGuess ? m.genericGuess.toLowerCase() : null
  const s = sql()
  // trigram hits through the GIN indexes; aliases (a few hundred rows) checked separately so the
  // brand/generic branches keep their index scans on the full register
  const rows = await s<Row[]>`
    with hits as (
      select id from drugs where lower(brand_name) % ${q} or lower(brand_name) = ${q}
      ${useGeneric ? s`or lower(generic_name) % ${useGeneric}` : s``}
      union
      select id from drugs
       where cardinality(aliases) > 0 and exists (select 1 from unnest(aliases) a where lower(a) % ${q})
    )
    select d.id, d.brand_name, d.generic_name, d.strength, d.form,
      greatest(
        similarity(lower(d.brand_name), ${q}),
        coalesce((select max(similarity(lower(a), ${q})) from unnest(d.aliases) a), 0),
        ${useGeneric ? s`similarity(lower(d.generic_name), ${useGeneric})` : s`0`}
      )::float as score
    from drugs d join hits using (id)
    order by score desc, d.brand_name
    limit 40`
  const all = rows.map((r) => ({
    id: r.id,
    brandName: r.brand_name,
    genericName: r.generic_name,
    strength: r.strength,
    form: r.form,
    score: Math.round(r.score * 100) / 100,
  }))
  // prefer the row whose strength agrees when several share the top score
  all.sort(
    (a, b) =>
      b.score - a.score ||
      Number(sameStrength(strength, b.strength) && Boolean(strength)) -
        Number(sameStrength(strength, a.strength) && Boolean(strength)),
  )
  // one entry per product (the register lists each manufacturing plant separately)
  const seen = new Set<string>()
  const unique = all.filter((d) => {
    const k = `${d.brandName.toLowerCase()}|${d.strength ?? ''}|${d.form ?? ''}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  const suggestions = unique.slice(0, 3)
  const top = suggestions[0]
  const match = top && top.score >= 0.75 && sameStrength(strength, top.strength) ? top : null
  return { match, suggestions }
}
