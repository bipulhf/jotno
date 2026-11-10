import type { DrugDto } from '@jotno/shared/types/records'
import { sql } from 'drizzle-orm'
import { db } from '../db'
import { allowedEdits } from './drug-match'

type Row = {
  id: string
  brand_name: string
  generic_name: string
  strength: string | null
  form: string | null
  manufacturer: string | null
}

/**
 * Autocomplete over the full DGDA register (~40k rows). Brand/generic prefix and trigram matches go
 * through the GIN trigram indexes; Bangla/colloquial aliases are a small separate set. The same
 * product made at several plants appears once.
 */
export async function searchDrugs(q: string, limit = 8): Promise<DrugDto[]> {
  const term = q.trim().toLowerCase()
  if (term.length < 1) return []
  const prefix = `${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  // a typed name a letter or two off ("seklo") still finds the brand ("Seclo")
  const k = allowedEdits(term.length)
  const typo =
    k > 0
      ? sql`case when left(lower(d.brand_name), 1) = left(${term}, 1)
               and levenshtein_less_equal(lower(d.brand_name), ${term}, ${k}) <= ${k}
             then 1 - levenshtein_less_equal(lower(d.brand_name), ${term}, ${k})::float
                      / greatest(length(d.brand_name), ${term.length})
             else 0 end`
      : sql`0`
  const rows = (await db().execute(sql`
    with hits as (
      select id from drugs
       where lower(brand_name) like ${prefix} or lower(generic_name) like ${prefix}
          or lower(brand_name) % ${term} or lower(generic_name) % ${term}
      union
      select id from drugs
       where cardinality(aliases) > 0 and exists (select 1 from unnest(aliases) a where lower(a) like ${prefix})
      ${
        k > 0
          ? sql`union
      select id from drugs
       where left(lower(brand_name), 1) = left(${term}, 1)
         and length(brand_name) between ${term.length - k} and ${term.length + k}
         and levenshtein_less_equal(lower(brand_name), ${term}, ${k}) <= ${k}`
          : sql``
      }
    )
    select d.id, d.brand_name, d.generic_name, d.strength, d.form, d.manufacturer
      from drugs d join hits using (id)
     order by (lower(d.brand_name) = ${term}
               or exists (select 1 from unnest(d.aliases) a where lower(a) like ${prefix})) desc,
              (lower(d.brand_name) like ${prefix}) desc,
              greatest(similarity(lower(d.brand_name), ${term}), similarity(lower(d.generic_name), ${term}), ${typo}) desc,
              length(d.brand_name), d.brand_name, d.strength nulls last, d.form
     limit ${limit * 5}
  `)) as unknown as Row[]
  const seen = new Set<string>()
  const out: DrugDto[] = []
  for (const r of rows) {
    const key = `${r.brand_name.toLowerCase()}|${r.strength ?? ''}|${r.form ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      id: r.id,
      brandName: r.brand_name,
      genericName: r.generic_name,
      strength: r.strength,
      form: r.form,
      manufacturer: r.manufacturer,
    })
    if (out.length === limit) break
  }
  return out
}
