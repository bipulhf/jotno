import { drugs } from '@jotno/db/schema/reference'
import { parseMedicineName } from '@jotno/shared/rx/tables'
import { and, eq, sql } from 'drizzle-orm'
import type { Tx } from '../db'

/** Medicines families saved that were in no list (DrugX, MedEx): unverified until an admin checks them. */
export const USER_SOURCE = 'user'

/** "MIXTARD" → "Mixtard"; names already in mixed case ("ErtuMet") stay as written. */
function tidyName(name: string): string {
  const s = name.replace(/\s+/g, ' ').trim()
  if (s !== s.toUpperCase()) return s
  return s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())
}

/**
 * The medicine list row for a saved medicine that has none: the same brand, strength and form if it is
 * already there (case and spaces ignored), else a new unverified row so the next prescription with it
 * matches. Returns null when the line has no usable name.
 */
export async function findOrAddDrug(
  tx: Tx,
  m: {
    brand?: string | null | undefined
    rawText: string
    generic?: string | null | undefined
    strength?: string | null | undefined
    form?: string | null | undefined
  },
): Promise<string | null> {
  const raw = m.brand?.trim() || parseMedicineName(m.rawText).name
  const name = raw ? tidyName(raw).slice(0, 80) : ''
  // a medicine name has letters and is short; anything else (a sentence, a dose) is not added
  if (name.length < 2 || !/\p{L}{2}/u.test(name) || name.split(' ').length > 5) return null
  const strength = m.strength?.trim() || null
  const form = m.form?.trim().toLowerCase() || null
  const norm = (col: unknown) => sql`regexp_replace(lower(coalesce(${col}, '')), '\\s+', '', 'g')`
  const [found] = await tx
    .select({ id: drugs.id })
    .from(drugs)
    .where(
      and(
        sql`${norm(drugs.brandName)} = ${name.toLowerCase().replace(/\s+/g, '')}`,
        sql`${norm(drugs.strength)} = ${(strength ?? '').toLowerCase().replace(/\s+/g, '')}`,
        form ? eq(drugs.form, form) : sql`true`,
      ),
    )
    .limit(1)
  if (found) return found.id
  // Bangla and other spellings of the same brand (another strength or form) carry over
  const sameBrand = await tx
    .select({ aliases: drugs.aliases })
    .from(drugs)
    .where(sql`${norm(drugs.brandName)} = ${name.toLowerCase().replace(/\s+/g, '')}`)
  const aliases = [...new Set(sameBrand.flatMap((r) => r.aliases))]
  const [row] = await tx
    .insert(drugs)
    .values({
      brandName: name,
      genericName: m.generic?.trim() || '',
      strength,
      form,
      aliases,
      verified: false,
      source: USER_SOURCE,
    })
    .returning({ id: drugs.id })
  return row?.id ?? null
}
