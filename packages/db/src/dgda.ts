import type { DrugCsvRow } from './csv'
import { parseCsv } from './csv'

/**
 * Converter for the DGDA (Directorate General of Drug Administration, Bangladesh) allopathic
 * medicine export: `SL, Company, Trade Name, Generic Name With Strength, Dosage Form, DAR No`.
 * Source: http://180.211.137.202:9310/Allopathic/ → Medicine Information → export (owner-provided).
 */
export const DGDA_SOURCE = 'dgda'

/** Dosage forms that are not medicines a family records (raw materials, devices, veterinary). */
const EXCLUDED_FORMS = new Set(
  [
    '',
    'kg',
    'liter',
    'raw materials',
    'bolus',
    'pour on (solution)',
    'water soluble powder',
    'blood bag',
    'pvc bag',
    'blood tubing set',
    'butterfly',
    'needle for syringe',
    'condom',
    'kit',
    'repacking',
    'gas',
  ].map((f) => f.toLowerCase()),
)

const UNIT =
  '(?:mg|mcg|µg|ug|gm|g|kg|ml|mL|l|L|IU|MIU|iu|units?|Unit|%|mmol|mEq|meq|ppm|w/w|w/v|v/v|million|billion|lac|lakh|cfu|CFU|gm/|mg/|mcg/|ml/)'
const STRENGTH_START = new RegExp(`^(?:\\d|\\.\\d)[\\d.,]*\\s*${UNIT}`)
const FORM_WORDS =
  /\s+(?:tablets?|tab\.?|capsules?|cap\.?|syrup|injection|inj\.?|suspension|cream|ointment|drops?|gel|solution|powder|suppository|inhaler|spray|lotion)$/i
const TRAILING_STRENGTH = new RegExp(`\\s+\\d[\\d.,]*\\s*${UNIT}(?:\\s*/\\s*\\d*\\s*${UNIT})?$`)

/** "Paracetamol + Caffeine 500 mg + 65 mg" → generic "Paracetamol + Caffeine", strength "500 mg + 65 mg". */
export function splitGenericStrength(text: string): { generic: string; strength: string | null } {
  const s = text.replace(/\s+/g, ' ').trim()
  for (let i = s.indexOf(' '); i !== -1; i = s.indexOf(' ', i + 1)) {
    if (STRENGTH_START.test(s.slice(i + 1))) {
      return { generic: s.slice(0, i).trim(), strength: s.slice(i + 1).trim() }
    }
  }
  return { generic: s, strength: null }
}

/** "F-2 Tablet 40 mg" → "F-2"; "gemcit 1000" → "Gemcit 1000". Marketed numbers ("Esmax 20") stay. */
export function cleanTradeName(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim()
  for (let k = 0; k < 3; k++) {
    const before = s
    s = s.replace(TRAILING_STRENGTH, '').replace(FORM_WORDS, '').trim()
    if (s === before) break
  }
  if (!s) s = raw.trim()
  if (s === s.toLowerCase()) s = s.replace(/(^|[\s-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())
  // "LOSECTIL V 40" → "Losectil V 40" (short all-caps tokens such as "SR", "DS", "XR" stay)
  else if (s === s.toUpperCase()) s = s.replace(/\p{Lu}{4,}/gu, (w) => w.charAt(0) + w.slice(1).toLowerCase())
  return s
}

function isVeterinary(trade: string, company: string): boolean {
  return /\bvet\b|\(vet\)|veterinary/i.test(`${trade} ${company}`)
}

function isRawMaterial(trade: string, generic: string): boolean {
  return /\(API\)|\bAPI\b/.test(trade) || /\(API\)/.test(generic)
}

export type DgdaDrug = DrugCsvRow & { registrationNo: string | null }

/** One export row → a drug row, or null when it isn't something families take. */
export function dgdaToDrug(cols: {
  company: string
  trade: string
  genericWithStrength: string
  form: string
  dar: string
}): DgdaDrug | null {
  const form = cols.form.trim().toLowerCase()
  if (EXCLUDED_FORMS.has(form)) return null
  if (!cols.trade.trim() || !cols.genericWithStrength.trim()) return null
  if (isVeterinary(cols.trade, cols.company) || isRawMaterial(cols.trade, cols.genericWithStrength)) return null
  const { generic, strength } = splitGenericStrength(cols.genericWithStrength)
  return {
    brandName: cleanTradeName(cols.trade),
    genericName: generic,
    strength,
    form: form || null,
    manufacturer: cols.company.trim() || null,
    aliases: [],
    verified: true,
    source: DGDA_SOURCE,
    registrationNo: cols.dar.trim() || null,
  }
}

/** Parse the whole export; duplicates (same registration number) keep the first row. */
export function parseDgdaExport(text: string): { rows: DgdaDrug[]; skipped: number } {
  const [header, ...lines] = parseCsv(text.replace(/^﻿/, ''))
  const idx = (name: string) => header?.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase()) ?? -1
  const col = {
    company: idx('Company'),
    trade: idx('Trade Name'),
    generic: idx('Generic Name With Strength'),
    form: idx('Dosage Form'),
    dar: idx('DAR No'),
  }
  if (Object.values(col).some((i) => i < 0)) throw new Error('Not a DGDA medicine export (missing columns)')
  const seen = new Set<string>()
  const rows: DgdaDrug[] = []
  let skipped = 0
  for (const l of lines) {
    const d = dgdaToDrug({
      company: l[col.company] ?? '',
      trade: l[col.trade] ?? '',
      genericWithStrength: l[col.generic] ?? '',
      form: l[col.form] ?? '',
      dar: l[col.dar] ?? '',
    })
    const key = d ? (d.registrationNo ?? `${d.brandName}|${d.strength}|${d.form}|${d.manufacturer}`) : ''
    if (!d || seen.has(key)) {
      skipped++
      continue
    }
    seen.add(key)
    rows.push(d)
  }
  return { rows, skipped }
}
