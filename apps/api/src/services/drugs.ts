import type { DrugDto } from '@jotno/shared/types/records'
import { sql } from 'drizzle-orm'
import { db } from '../db'
import { allowedEdits } from './drug-match'
import { findOnMedex } from './medex'

type Row = {
  id: string
  brand_name: string
  generic_name: string
  strength: string | null
  form: string | null
  manufacturer: string | null
  unit_price: string | number | null
  package_info: string | null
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
    select d.id, d.brand_name, d.generic_name, d.strength, d.form, d.manufacturer, d.unit_price, d.package_info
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
      unitPrice: r.unit_price === null ? null : Number(r.unit_price),
      packageInfo: r.package_info,
    })
    if (out.length === limit) break
  }
  return out
}

/** Leaflet sections the chat may quote, each trimmed so a lookup stays short. */
const LEAFLET: [Exclude<keyof DrugLeaflet, 'therapeuticClass'>, string[]][] = [
  ['indications', ['Indications']],
  ['dosage', ['Dosage & Administration', 'Dosage']],
  ['sideEffects', ['Side Effects']],
  ['contraindications', ['Contraindications']],
  ['precautions', ['Precautions & Warnings']],
]
const LEAFLET_CHARS = 600

export type DrugLeaflet = {
  therapeuticClass: string | null
  indications: string | null
  dosage: string | null
  sideEffects: string | null
  contraindications: string | null
  precautions: string | null
}

const trim = (text: string) => {
  const t = text.replace(/\s+\n/g, '\n').trim()
  if (t.length <= LEAFLET_CHARS) return t
  const cut = t.slice(0, LEAFLET_CHARS)
  return `${cut.slice(0, Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('\n'), LEAFLET_CHARS * 0.6)).trim()} …`
}

/** The sections the chat may quote from a generic's monograph, each trimmed. */
export function leafletOf(therapeuticClass: string | null, sections: { title: string; body: string }[]): DrugLeaflet {
  const pick = (titles: string[]) => {
    const found = titles.map((t) => sections.find((x) => x.title === t)).find(Boolean)
    return found ? trim(found.body) : null
  }
  const info = Object.fromEntries(LEAFLET.map(([k, titles]) => [k, pick(titles)])) as Omit<
    DrugLeaflet,
    'therapeuticClass'
  >
  return { therapeuticClass, ...info }
}

/**
 * Chat lookup: matching products plus, for the first two generics among them, the general leaflet
 * information (class, uses, usual dosage, side effects, contraindications, precautions).
 */
export async function drugLookup(
  q: string,
): Promise<{ drugs: DrugDto[]; leaflets: (DrugLeaflet & { generic: string })[]; note: string }> {
  let found = await searchDrugs(q, 5)
  if (!found.length && q.trim().length >= 4 && (await findOnMedex(q))) found = await searchDrugs(q, 5)
  const leaflets: (DrugLeaflet & { generic: string })[] = []
  if (found.length) {
    const rows = (await db().execute(sql`
      select distinct on (g.id) g.id, g.name, g.therapeutic_class, g.sections
        from drugs d join drug_generics g on g.id = d.generic_ref
       where d.id in ${found.map((d) => d.id)}`)) as unknown as {
      id: string
      name: string
      therapeutic_class: string | null
      sections: { title: string; body: string }[]
    }[]
    // in the order the products were found
    const order = new Map(found.map((d, i) => [d.genericName.toLowerCase(), i]))
    rows.sort((a, b) => (order.get(a.name.toLowerCase()) ?? 99) - (order.get(b.name.toLowerCase()) ?? 99))
    for (const g of rows.slice(0, 2)) leaflets.push({ generic: g.name, ...leafletOf(g.therapeutic_class, g.sections) })
  }
  return {
    drugs: found,
    leaflets,
    note: 'General leaflet information, not advice for this person. A doctor or pharmacist must confirm anything about taking it.',
  }
}
