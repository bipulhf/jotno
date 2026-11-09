import { drugs } from '@jotno/db/schema/reference'
import type { DrugDto } from '@jotno/shared/types/records'
import { sql } from 'drizzle-orm'
import { db } from '../db'

/** Autocomplete: prefix/alias matches first, then trigram similarity on brand/generic. */
export async function searchDrugs(q: string, limit = 8): Promise<DrugDto[]> {
  const term = q.trim().toLowerCase()
  if (term.length < 1) return []
  const rows = await db()
    .select({
      id: drugs.id,
      brandName: drugs.brandName,
      genericName: drugs.genericName,
      strength: drugs.strength,
      form: drugs.form,
    })
    .from(drugs)
    .where(
      sql`lower(${drugs.brandName}) like ${`${term}%`} or lower(${drugs.genericName}) like ${`${term}%`}
        or exists (select 1 from unnest(${drugs.aliases}) a where lower(a) like ${`${term}%`})
        or similarity(lower(${drugs.brandName}), ${term}) > 0.3 or similarity(lower(${drugs.genericName}), ${term}) > 0.3`,
    )
    .orderBy(
      sql`(lower(${drugs.brandName}) like ${`${term}%`} or exists (select 1 from unnest(${drugs.aliases}) a where lower(a) like ${`${term}%`})) desc`,
      sql`greatest(similarity(lower(${drugs.brandName}), ${term}), similarity(lower(${drugs.genericName}), ${term})) desc`,
      drugs.brandName,
    )
    .limit(limit)
  return rows
}
