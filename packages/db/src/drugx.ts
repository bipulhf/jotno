import { CsvStream } from './csv'
import type { MonographSection } from './schema/reference'

/**
 * Converter for the DrugX dataset (drugx.com.bd, allopathic brands): one row per brand with its generic,
 * price, packs and the generic's prescribing information (one column per monograph section).
 */
export const DRUGX_SOURCE = 'drugx'

export type DrugxGeneric = {
  externalId: string
  name: string
  therapeuticClass: string | null
  sections: MonographSection[]
  monographUrl: string | null
}

export type DrugxBrand = {
  externalId: string
  genericExternalId: string
  brandName: string
  genericName: string
  strength: string | null
  form: string | null
  manufacturer: string | null
  unitPrice: number | null
  packageInfo: string | null
  inProduction: boolean | null
}

/** Names come with leading spaces and non-breaking spaces. */
export const cleanText = (s: string | undefined): string => (s ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim()

/** Multi-line text (monograph sections): tidy line ends and spaces, keep the lines. */
const cleanBody = (s: string | undefined): string =>
  (s ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

const REQUIRED = [
  'brand_id',
  'brand_name',
  'dosage_form',
  'strength',
  'generic_id',
  'generic_name',
  'manufacturer',
  'unit_price_bdt',
  'package_info',
  'medicine_for',
  'current_production',
  'generic_innovators_monograph_url',
  'manufacturer_description',
] as const

/** Section columns that are not prescribing text ("Therapeutic Class" has its own field; "0"/"1" are noise). */
const NOT_A_SECTION = (title: string) => title === 'Therapeutic Class' || /^\d+$/.test(title) || !title.trim()

export type DrugxColumns = {
  at: Record<(typeof REQUIRED)[number], number>
  packs: number[]
  sections: [string, number][]
}

/** Column positions from the header; the monograph sections are every column after the maker's description. */
export function drugxColumns(header: string[]): DrugxColumns {
  const names = header.map((h) => h.trim())
  const at = Object.fromEntries(REQUIRED.map((c) => [c, names.indexOf(c)])) as DrugxColumns['at']
  const missing = REQUIRED.filter((c) => at[c] < 0)
  if (missing.length) throw new Error(`Not a DrugX export (missing columns: ${missing.join(', ')})`)
  const packs = names.flatMap((n, i) => (/^package_info\d*$/.test(n) ? [i] : []))
  const sections = names
    .map((n, i) => [n, i] as [string, number])
    .slice(at.manufacturer_description + 1)
    .filter(([n]) => !NOT_A_SECTION(n))
  const therapeutic = names.indexOf('Therapeutic Class')
  if (therapeutic >= 0) sections.push(['Therapeutic Class', therapeutic])
  return { at, packs, sections }
}

/** One CSV row → its brand and generic, or null for veterinary products and rows without an id or name. */
export function drugxRow(cols: DrugxColumns, row: string[]): { brand: DrugxBrand; generic: DrugxGeneric } | null {
  const get = (c: keyof DrugxColumns['at']) => row[cols.at[c]] ?? ''
  if (get('medicine_for').trim() === '2') return null
  const externalId = get('brand_id').trim()
  const genericExternalId = get('generic_id').trim()
  const brandName = cleanText(get('brand_name'))
  const genericName = cleanText(get('generic_name'))
  if (!externalId || !genericExternalId || !brandName || !genericName) return null
  const price = Number.parseFloat(get('unit_price_bdt'))
  const production = get('current_production').trim()
  const packs = cols.packs.map((i) => cleanText(row[i])).filter(Boolean)
  let therapeuticClass: string | null = null
  const sections: MonographSection[] = []
  for (const [title, i] of cols.sections) {
    const body = cleanBody(row[i])
    if (!body) continue
    if (title === 'Therapeutic Class') therapeuticClass = cleanText(body)
    else sections.push({ title, body })
  }
  return {
    brand: {
      externalId,
      genericExternalId,
      brandName,
      genericName,
      strength: cleanText(get('strength')) || null,
      form: cleanText(get('dosage_form')).toLowerCase() || null,
      manufacturer: cleanText(get('manufacturer')) || null,
      unitPrice: Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null,
      packageInfo: packs.length ? packs.join('\n') : null,
      inProduction: production === '1' ? true : production === '0' ? false : null,
    },
    generic: {
      externalId: genericExternalId,
      name: genericName,
      therapeuticClass,
      sections,
      monographUrl: cleanText(get('generic_innovators_monograph_url')) || null,
    },
  }
}

/**
 * Read a whole DrugX export from text pieces (a file stream or one string): every human brand once, and each
 * generic once with the first non-empty monograph seen for it.
 */
export async function readDrugx(
  pieces: AsyncIterable<string> | Iterable<string>,
): Promise<{ brands: DrugxBrand[]; generics: DrugxGeneric[]; skipped: number }> {
  const csv = new CsvStream()
  let cols: DrugxColumns | null = null
  const brands = new Map<string, DrugxBrand>()
  const generics = new Map<string, DrugxGeneric>()
  let skipped = 0
  const take = (rows: string[][]) => {
    for (const row of rows) {
      if (!cols) {
        cols = drugxColumns(row)
        continue
      }
      const r = drugxRow(cols, row)
      if (!r || brands.has(r.brand.externalId)) {
        skipped++
        continue
      }
      brands.set(r.brand.externalId, r.brand)
      const known = generics.get(r.generic.externalId)
      if (!known || (!known.sections.length && r.generic.sections.length)) generics.set(r.generic.externalId, r.generic)
    }
  }
  for await (const piece of pieces) take(csv.push(piece))
  take(csv.end())
  if (!cols) throw new Error('Not a DrugX export (empty file)')
  return { brands: [...brands.values()], generics: [...generics.values()], skipped }
}
