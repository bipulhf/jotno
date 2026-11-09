import type { labTests } from '@jotno/db/schema/reference'
import { type CatalogTest, type LabInput, type NormalizedLab, normalizeLab } from '@jotno/shared/labs/normalize'

type LabRow = typeof labTests.$inferSelect

export function toCatalog(rows: LabRow[]): CatalogTest[] {
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    nameEn: r.nameEn,
    category: r.category,
    aliases: r.aliases,
    canonicalUnit: r.canonicalUnit,
    conversions: r.conversions,
    valueType: r.valueType,
  }))
}

export function normalizeLabResult(t: LabInput, rows: LabRow[]): NormalizedLab {
  return normalizeLab(t, toCatalog(rows))
}
