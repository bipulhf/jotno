import { toLatinDigits } from '../digits'
import type { RecordDetailsInput } from '../schemas/records'
import type { DraftMedicine, DraftTest, ReviewDraft } from '../types/review'

/**
 * What the AI read that a person can correct on the review screen. Counted per confirmed document so the
 * platform admin sees how often each part is changed, without seeing any content (01 §14).
 */
export const CORRECTION_FIELDS = [
  'type',
  'recordDate',
  'doctor',
  'facility',
  'complaints',
  'diagnoses',
  'followUp',
  'medicineName',
  'medicineStrength',
  'medicineDose',
  'medicineTiming',
  'medicineDuration',
  'medicineRemoved',
  'medicineAdded',
  'secondLookName',
  'testName',
  'testValue',
  'testUnit',
  'testRemoved',
  'testAdded',
  'billTotal',
  'billItems',
] as const
export type CorrectionField = (typeof CORRECTION_FIELDS)[number]
/** `total` things the AI gave (or could have given); `changed` of them the person changed. */
export type Tally = { total: number; changed: number }
export type Corrections = Record<CorrectionField, Tally>

/** What the person confirmed: the record's type, date and details as validated by ConfirmInput. */
export type Confirmed = {
  type: string
  recordDate: string
  details: Pick<
    RecordDetailsInput,
    'doctorName' | 'facilityName' | 'complaints' | 'diagnoses' | 'followUpDays' | 'followUpDate' | 'followUpText'
  > & {
    medicines?: ConfirmedMedicine[] | undefined
    tests?: ConfirmedTest[] | undefined
    bill?:
      | { items?: { description: string; amount: number }[] | undefined; total?: number | null | undefined }
      | null
      | undefined
  }
}
type ConfirmedMedicine = Partial<Pick<DraftMedicine, 'drugId' | 'brand' | 'strength' | 'dosePattern' | 'timing'>> & {
  rawText: string
  durationDays?: number | null | undefined
  isContinuing?: boolean | undefined
}
type ConfirmedTest = { rawName: string; valueText: string; unit?: string | null | undefined }

/** Case, spacing, Bangla digits and punctuation never count as a change. */
const norm = (v: string | null | undefined) =>
  toLatinDigits(v ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}+.]+/gu, ' ')
    .trim()
const same = (a: string | null | undefined, b: string | null | undefined) => norm(a) === norm(b)
const sameList = (a: string[] | undefined, b: string[] | undefined) =>
  (a ?? []).map(norm).sort().join('|') === (b ?? []).map(norm).sort().join('|')
const tally = (total: number, changed: number): Tally => ({ total, changed })
const one = (present: boolean, changed: boolean): Tally => tally(present ? 1 : 0, present && changed ? 1 : 0)

/** The medicine a line names: the register product when one is picked, else the name as written. */
const medName = (m: { drugId?: string | null | undefined; brand?: string | null | undefined; rawText: string }) =>
  m.drugId ? `id:${m.drugId}` : norm(m.brand ?? m.rawText)
const duration = (m: { durationDays?: number | null | undefined; isContinuing?: boolean | undefined }) =>
  m.isContinuing ? 'continuing' : String(m.durationDays ?? '')

/**
 * Pairs the AI's rows with the confirmed rows in order (edit-distance alignment): an edited row stays paired with
 * what the AI read, a removed or added row is counted as such. `cost` is 0 for an unchanged row, at most 1.
 */
export function alignRows<A, B>(
  a: readonly A[],
  b: readonly B[],
  cost: (x: A, y: B) => number,
): { pairs: [A, B][]; removed: number; added: number } {
  const w = b.length + 1
  // d[i * w + j]: cheapest way to turn the first i AI rows into the first j confirmed rows
  const d = new Float64Array((a.length + 1) * w)
  const at = (i: number, j: number) => d[i * w + j] ?? 0
  const sub = (i: number, j: number) => cost(a[i - 1] as A, b[j - 1] as B)
  for (let i = 0; i <= a.length; i++)
    for (let j = 0; j <= b.length; j++)
      d[i * w + j] =
        i === 0 || j === 0 ? i + j : Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + sub(i, j))
  const pairs: [A, B][] = []
  let removed = 0
  let added = 0
  let i = a.length
  let j = b.length
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && at(i, j) === at(i - 1, j - 1) + sub(i, j)) {
      pairs.unshift([a[i - 1] as A, b[j - 1] as B])
      i--
      j--
    } else if (i > 0 && at(i, j) === at(i - 1, j) + 1) {
      removed++
      i--
    } else {
      added++
      j--
    }
  }
  return { pairs, removed, added }
}

/**
 * Alignment cost of pairing two rows: 0 when nothing differs, growing with the share of parts that differ. Above 2
 * (a removal plus an addition) when almost everything differs, so a replaced row counts as removed and added.
 */
const rowCost = (diffs: [differs: boolean, weight: number][]) => {
  const all = diffs.reduce((s, [, w]) => s + w, 0)
  const off = diffs.reduce((s, [d, w]) => s + (d ? w : 0), 0)
  return off === 0 ? 0 : 0.6 + (1.6 * off) / all
}
/** The name says which row it is, so it weighs most when pairing rows. */
const medicineCost = (d: ReturnType<typeof medicineDiffs>) =>
  rowCost([
    [d.name, 3],
    [d.strength, 1],
    [d.dose, 1],
    [d.timing, 1],
    [d.duration, 1],
  ])
const testCost = (d: ReturnType<typeof testDiffs>) =>
  rowCost([
    [d.name, 2],
    [d.value, 1],
    [d.unit, 1],
  ])

function medicineDiffs(a: DraftMedicine, b: ConfirmedMedicine) {
  return {
    name: medName(a) !== medName(b),
    strength: !same(a.strength, b.strength),
    dose: !same(a.dosePattern, b.dosePattern),
    timing: (a.timing ?? 'none') !== (b.timing ?? 'none'),
    duration: duration(a) !== duration(b),
  }
}

function testDiffs(a: DraftTest, b: ConfirmedTest) {
  return { name: !same(a.rawName, b.rawName), value: !same(a.valueText, b.valueText), unit: !same(a.unit, b.unit) }
}

/** How the confirmed record differs from the AI's draft, counted per part. Never holds any of the text. */
export function compareReview(draft: ReviewDraft, confirmed: Confirmed): Corrections {
  const c = confirmed.details
  const meds = alignRows(draft.medicines, c.medicines ?? [], (a, b) => medicineCost(medicineDiffs(a, b)))
  const tests = alignRows(draft.tests, c.tests ?? [], (a, b) => testCost(testDiffs(a, b)))
  const medPairs = meds.pairs.map(([a, b]) => ({ a, d: medicineDiffs(a, b) }))
  const testPairs = tests.pairs.map(([a, b]) => testDiffs(a, b))
  const count = <T>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length
  const second = medPairs.filter((p) => p.a.secondLook)
  const draftFollow = [draft.followUpText, draft.followUpDays, draft.followUpDate].map((x) => norm(String(x ?? '')))
  const confFollow = [c.followUpText, c.followUpDays, c.followUpDate].map((x) => norm(String(x ?? '')))
  const billItems = (items: { description: string; amount: number }[] | undefined) =>
    (items ?? []).map((i) => `${norm(i.description)}=${i.amount}`).join('|')
  const hasBill = Boolean(draft.bill || c.bill)
  return {
    type: tally(1, draft.type === confirmed.type ? 0 : 1),
    recordDate: tally(1, draft.recordDate === confirmed.recordDate ? 0 : 1),
    doctor: one(Boolean(draft.doctorName || c.doctorName), !same(draft.doctorName, c.doctorName)),
    facility: one(Boolean(draft.facilityName || c.facilityName), !same(draft.facilityName, c.facilityName)),
    complaints: one(
      Boolean(draft.complaints.length || c.complaints?.length),
      !sameList(draft.complaints, c.complaints),
    ),
    diagnoses: one(Boolean(draft.diagnoses.length || c.diagnoses?.length), !sameList(draft.diagnoses, c.diagnoses)),
    followUp: one(
      draftFollow.some(Boolean) || confFollow.some(Boolean),
      draftFollow.join('|') !== confFollow.join('|'),
    ),
    medicineName: tally(
      medPairs.length,
      count(medPairs, (p) => p.d.name),
    ),
    medicineStrength: tally(
      medPairs.length,
      count(medPairs, (p) => p.d.strength),
    ),
    medicineDose: tally(
      medPairs.length,
      count(medPairs, (p) => p.d.dose),
    ),
    medicineTiming: tally(
      medPairs.length,
      count(medPairs, (p) => p.d.timing),
    ),
    medicineDuration: tally(
      medPairs.length,
      count(medPairs, (p) => p.d.duration),
    ),
    medicineRemoved: tally(draft.medicines.length, meds.removed),
    medicineAdded: tally(c.medicines?.length ?? 0, meds.added),
    secondLookName: tally(
      second.length,
      count(second, (p) => p.d.name),
    ),
    testName: tally(
      testPairs.length,
      count(testPairs, (d) => d.name),
    ),
    testValue: tally(
      testPairs.length,
      count(testPairs, (d) => d.value),
    ),
    testUnit: tally(
      testPairs.length,
      count(testPairs, (d) => d.unit),
    ),
    testRemoved: tally(draft.tests.length, tests.removed),
    testAdded: tally(c.tests?.length ?? 0, tests.added),
    billTotal: one(hasBill, (draft.bill?.total ?? null) !== (c.bill?.total ?? null)),
    billItems: one(hasBill, billItems(draft.bill?.items) !== billItems(c.bill?.items ?? undefined)),
  }
}
