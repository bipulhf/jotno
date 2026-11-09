import { toLatinDigits } from '../digits'
import type { Relation } from '../schemas/family'
import { RELATION_WORDS } from './relations'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const TYPE_LABEL: Record<string, string> = {
  prescription: 'Prescription প্রেসক্রিপশন',
  test_report: 'Test report টেস্ট রিপোর্ট',
  bill: 'Bill বিল',
  pharmacy_entry: 'Pharmacy medicine ফার্মেসির ওষুধ',
  vaccination: 'Vaccination টিকা',
  other: 'Document ডকুমেন্ট',
}

export type ChunkRecord = {
  type: string
  status: string
  title: string | null
  recordDate: string | null
  notes: string | null
  member: { name: string; relation: Relation }
  doctor?: { name: string; specialty: string | null } | null
  facility?: { name: string } | null
  episode?: { title: string } | null
  complaints?: string[]
  diagnoses?: string[]
  medicines?: {
    name: string
    generic: string | null
    strength: string | null
    dosePattern: string | null
    timing: string | null
    durationDays: number | null
    isContinuing: boolean
    /** Drug-database aliases (e.g. Bangla brand spelling "নাপা"). */
    aliases?: string[]
  }[]
  tests?: {
    name: string
    aliases?: string[]
    value: string
    unit: string | null
    flag: string | null
    refLow: number | null
    refHigh: number | null
  }[]
  imaging?: string | null
  bill?: { vendor: string | null; total: number | null; categories: string[] } | null
  pharmacyReason?: string | null
  summary?: string | null
}

const join = (xs: (string | null | undefined | false)[], sep = ' · ') => xs.filter(Boolean).join(sep)

/** Plain-text chunk for one record (05 §3). File-only records keep title, date, type, member, notes. */
export function buildChunkText(r: ChunkRecord): string {
  const date = r.recordDate
  const monthYear = date ? `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}` : null
  const rel = RELATION_WORDS[r.member.relation].join(', ')
  const lines: string[] = [
    `[${join([`${r.member.name}${rel ? ` (${rel})` : ''}`, TYPE_LABEL[r.type] ?? r.type, date, monthYear])}]`,
  ]
  if (r.title) lines.push(r.title)
  if (r.status !== 'file_only') {
    const doc = r.doctor ? join([r.doctor.name, r.doctor.specialty], ', ') : null
    if (doc || r.facility) lines.push(join([doc && `Doctor: ${doc}`, r.facility && `Facility: ${r.facility.name}`]))
    if (r.episode) lines.push(`Episode: ${r.episode.title}`)
    if (r.complaints?.length || r.diagnoses?.length)
      lines.push(
        join([
          r.complaints?.length ? `Complaints: ${r.complaints.join(', ')}` : null,
          r.diagnoses?.length ? `Diagnoses: ${r.diagnoses.join(', ')}` : null,
        ]),
      )
    if (r.medicines?.length)
      lines.push(
        `Medicines: ${r.medicines
          .map((m) =>
            join(
              [
                m.name,
                ...(m.aliases ?? []),
                m.strength && !m.name.includes(m.strength) ? m.strength : null,
                m.generic ? `(${m.generic})` : null,
                m.dosePattern ? toLatinDigits(m.dosePattern) : null,
                m.timing && m.timing !== 'none' ? m.timing.replace('_', ' ') : null,
                m.isContinuing ? 'continue' : m.durationDays ? `${m.durationDays} days` : null,
              ],
              ' ',
            ),
          )
          .join('; ')}`,
      )
    if (r.tests?.length)
      lines.push(
        `Tests: ${r.tests
          .map((x) => {
            const range = x.refLow !== null || x.refHigh !== null ? `ref ${x.refLow ?? ''}–${x.refHigh ?? ''}` : null
            const meta = join([x.flag && x.flag !== 'unknown' ? x.flag : null, range], ', ')
            return join(
              [x.name, ...(x.aliases ?? []), `${x.value}${x.unit ? ` ${x.unit}` : ''}`, meta && `(${meta})`],
              ' ',
            )
          })
          .join('; ')}`,
      )
    if (r.imaging) lines.push(`Imaging: ${r.imaging}`)
    if (r.bill)
      lines.push(
        `Bill: ${join([r.bill.vendor, r.bill.total !== null ? `total ৳${r.bill.total}` : null, r.bill.categories.length ? `(${r.bill.categories.join(', ')})` : null], ', ')}`,
      )
    if (r.pharmacyReason) lines.push(`Pharmacy: ${r.pharmacyReason}`)
    if (r.summary) lines.push(`Summary: ${r.summary}`)
  }
  if (r.notes) lines.push(`Notes: ${r.notes}`)
  return lines.join('\n')
}

/** ~700 tokens ≈ 2,800 characters. Splits on line boundaries; every chunk repeats the header line. */
export function splitChunks(text: string, maxChars = 2800): string[] {
  if (text.length <= maxChars) return [text]
  const [header = '', ...rest] = text.split('\n')
  const out: string[] = []
  let cur = header
  for (const line of rest) {
    const pieces =
      line.length > maxChars - header.length - 1
        ? (line.match(new RegExp(`.{1,${maxChars - header.length - 1}}`, 'gs')) ?? [])
        : [line]
    for (const p of pieces) {
      if (cur.length + 1 + p.length > maxChars && cur !== header) {
        out.push(cur)
        cur = header
      }
      cur += `\n${p}`
    }
  }
  if (cur !== header) out.push(cur)
  return out
}
