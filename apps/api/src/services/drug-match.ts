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
  const rows = await s<Row[]>`
    select id, brand_name, generic_name, strength, form,
      greatest(
        similarity(lower(brand_name), ${q}),
        coalesce((select max(similarity(lower(a), ${q})) from unnest(aliases) a), 0),
        ${useGeneric ? s`similarity(lower(generic_name), ${useGeneric})` : s`0`}
      )::float as score
    from drugs
    where lower(brand_name) % ${q} or lower(brand_name) = ${q}
      or exists (select 1 from unnest(aliases) a where lower(a) % ${q})
      ${useGeneric ? s`or lower(generic_name) % ${useGeneric}` : s`and true`}
    order by score desc, brand_name
    limit 6`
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
  const suggestions = all.slice(0, 3)
  const top = suggestions[0]
  const match = top && top.score >= 0.75 && sameStrength(strength, top.strength) ? top : null
  return { match, suggestions }
}
