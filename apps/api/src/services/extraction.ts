import type { ExtractionResult } from '@jotno/ai/extraction/schema'
import { ExtractionFailed, type MedicinePickItem } from '@jotno/ai/types'
import { families, members, users } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { labTests } from '@jotno/db/schema/reference'
import { clock } from '@jotno/shared/clock'
import { toLocalDate } from '@jotno/shared/dates'
import { decideType, lowConfidenceList, patientNameMismatch, validateDocDate } from '@jotno/shared/extraction/post'
import { normalizeLab } from '@jotno/shared/labs/normalize'
import { checkAllergies } from '@jotno/shared/rx/allergy'
import { parseDosePattern, parseDuration } from '@jotno/shared/rx/dose'
import { parseMedicineName } from '@jotno/shared/rx/tables'
import { autoTitle } from '@jotno/shared/schemas/records'
import { normalizeName } from '@jotno/shared/text/normalize'
import type { DraftMedicine, DraftTest, DrugSuggestion, ReviewDraft } from '@jotno/shared/types/review'
import { asc, sql as dsql, eq } from 'drizzle-orm'
import { db, sql } from '../db'
import { logger } from '../logger'
import { getObjectBytes } from '../storage/s3'
import { getExtractor, isAiReady, logAiUsage } from './ai'
import { straightenForAi } from './deskew'
import { matchDrug } from './drug-match'
import { toCatalog } from './lab-normalize'
import { findOnMedex, medexEnabled, sameBrand } from './medex'
import { notifyReviewReady } from './notify'
import { refundQuota, takeQuota } from './quota'

const MAX_AI_PAGES = 10
/**
 * Longest one document's reading may take, retries and the second look included. The jobs that read
 * (`READING_JOB_TIMEOUT_MS`) allow this plus the time to prepare the pages.
 */
export const READING_BUDGET_MS = 300_000
export const READING_JOB_TIMEOUT_MS = 480_000
/** Below this the AI wasn't sure it read the line right (05 §1.5.9). */
const LOW_CONFIDENCE = 0.75

async function directoryMatch(
  table: 'doctors' | 'facilities',
  familyId: string,
  name: string | null,
): Promise<{ id: string; name: string } | null> {
  if (!name) return null
  const q = normalizeName(name)
  const s = sql()
  const rows = await s<{ id: string; name: string; s: number }[]>`
    select id, name, similarity(name_normalized, ${q})::float as s from ${s(table)} where family_id = ${familyId} order by s desc limit 1`
  const r = rows[0]
  return r && r.s >= 0.6 ? { id: r.id, name: r.name } : null
}

/**
 * Match one medicine line to the list; when no brand like it is there, look it up on MedEx, save it, and
 * match again (the user is always asked to check a medicine found online).
 */
export async function matchMedicine(m: Parameters<typeof matchDrug>[0]) {
  let { match, suggestions, close, pool } = await matchDrug(m)
  let addedOnline = false
  const name = parseMedicineName(m.brand ?? m.rawText).name
  if (!match && medexEnabled() && name && !suggestions.some((d) => sameBrand(name, d.brandName))) {
    if (await findOnMedex(name)) {
      ;({ match, suggestions, close, pool } = await matchDrug(m))
      addedOnline = Boolean(match)
      close = close || addedOnline
    }
  }
  return { match, suggestions, close, addedOnline, pool }
}

/** At most this many medicine lines get a second look per document. */
const MAX_SECOND_LOOK = 10
export type SecondLook = (items: MedicinePickItem[]) => Promise<(number | null)[]>

const drugLabel = (d: DrugSuggestion) =>
  `${[d.brandName, d.strength, d.form].filter(Boolean).join(' ')}${d.genericName ? ` (${d.genericName})` : ''}`

/**
 * Unsure medicine lines (not in the list, a close match, or read with low confidence) are shown to the AI again
 * with the closest register products; a product it picks is filled in but still marked for the user to check.
 * A line it can't place is left as it was.
 */
async function applySecondLook(medicines: DraftMedicine[], pools: DrugSuggestion[][], look: SecondLook) {
  const unsure = medicines
    .flatMap((m, i) =>
      (pools[i]?.length ?? 0) > 0 && (!m.matched || m.closeMatch || m.confidence < LOW_CONFIDENCE) ? [i] : [],
    )
    .slice(0, MAX_SECOND_LOOK)
  if (!unsure.length) return
  const picks = await look(
    unsure.map((i) => ({ rawText: medicines[i]?.rawText ?? '', candidates: (pools[i] ?? []).map(drugLabel) })),
  )
  unsure.forEach((i, k) => {
    const choice = picks[k]
    const m = medicines[i]
    const d = choice === null || choice === undefined ? undefined : pools[i]?.[choice]
    if (!m || !d) return
    medicines[i] = {
      ...m,
      drugId: d.id,
      brand: d.brandName,
      generic: d.genericName,
      strength: d.strength ?? m.strength ?? null,
      form: d.form ?? m.form ?? null,
      matched: true,
      closeMatch: true,
      secondLook: true,
      suggestions: [d, ...m.suggestions.filter((x) => x.id !== d.id)].slice(0, 4),
    }
  })
}

/** Deterministic post-processing of a validated extraction into an editable draft (05 §1.5). */
export async function buildDraft(
  x: ExtractionResult,
  ctx: {
    familyId: string
    typeHint: string | null
    today: string
    memberNames: string[]
    allergies: { name: string }[]
    pagesNotRead: number
    /** The AI's second look at unsure medicine lines, when the provider offers one. */
    secondLook?: SecondLook | undefined
  },
): Promise<ReviewDraft> {
  const typeHint = (['prescription', 'test_report', 'bill', 'other'] as const).find((t) => t === ctx.typeHint) ?? null
  const { type, overridden } = decideType(typeHint, x.documentType, x.documentTypeConfidence)
  const recordDate = validateDocDate(x.documentDate, ctx.today)
  const medicines: DraftMedicine[] = []
  const pools: DrugSuggestion[][] = []
  for (const m of x.medicines) {
    const { match, suggestions, close, addedOnline, pool } = await matchMedicine(m)
    pools.push(pool)
    const dose = parseDosePattern(m.dosePattern ?? m.rawText)
    const dur =
      m.durationDays !== null || m.isContinuing
        ? { days: m.durationDays, continuing: m.isContinuing }
        : parseDuration(m.durationText)
    medicines.push({
      rawText: m.rawText,
      drugId: match?.id ?? null,
      brand: match?.brandName ?? m.brand,
      generic: match?.genericName ?? m.genericGuess,
      strength: m.strength ?? match?.strength ?? null,
      form: m.form ?? match?.form ?? null,
      dosePattern: dose?.normalized ?? m.dosePattern,
      timing: m.timing ?? 'none',
      durationDays: dur.continuing ? null : dur.days,
      isContinuing: dur.continuing,
      instructions: m.instructions,
      confidence: m.confidence,
      matched: Boolean(match),
      ...(close ? { closeMatch: true } : {}),
      ...(addedOnline ? { addedOnline: true } : {}),
      suggestions,
    })
  }
  if (ctx.secondLook) await applySecondLook(medicines, pools, ctx.secondLook)
  const labRows = await db().select().from(labTests)
  const catalog = toCatalog(labRows)
  const tests: DraftTest[] = x.tests.map((t) => {
    const n = normalizeLab(
      {
        rawName: t.rawName,
        panel: t.panel,
        valueText: t.valueText,
        valueNumber: t.valueNumber,
        unit: t.unit,
        refLow: t.refLow,
        refHigh: t.refHigh,
        flagText: t.flagText,
      },
      catalog,
    )
    const ct = labRows.find((c) => c.id === n.testId)
    const names = ct ? { en: ct.nameEn, bn: ct.nameBn } : null
    return {
      rawName: t.rawName,
      panel: t.panel,
      valueText: t.valueText,
      valueNumber: t.valueNumber,
      unit: t.unit,
      refLow: t.refLow,
      refHigh: t.refHigh,
      refText: t.refRangeText,
      flagText: t.flagText,
      confidence: t.confidence,
      testCode: n.testCode,
      testName: names,
      flag: n.flag,
      unitRecognised: n.unitRecognised,
    }
  })
  for (const im of x.imaging) {
    tests.push({
      rawName: im.modality,
      panel: im.modality,
      valueText: im.impression ?? '-',
      valueNumber: null,
      unit: null,
      refLow: null,
      refHigh: null,
      refText: null,
      flagText: null,
      imagingFindings: [im.findings, im.impression ? `Impression: ${im.impression}` : null].filter(Boolean).join('\n'),
      confidence: 0.9,
      testCode: null,
      testName: null,
      flag: 'unknown',
      unitRecognised: false,
    })
  }
  const doctorName = x.doctor?.name ?? null
  const facilityName = x.facility?.name ?? x.bill?.vendor ?? null
  const allergyHits = checkAllergies(
    ctx.allergies,
    medicines.map((m) => ({ label: m.brand ?? m.rawText, generic: m.generic ?? null, rawText: m.rawText })),
  )
  const fieldConfidence = Object.fromEntries(x.fieldConfidence.map((f) => [f.path, f.confidence]))
  const title =
    type === 'prescription'
      ? autoTitle([doctorName, x.doctor?.specialty ?? facilityName])
      : type === 'test_report'
        ? autoTitle([
            x.imaging[0]?.modality ??
              x.tests
                .slice(0, 3)
                .map((t) => t.rawName)
                .join(', '),
            facilityName,
          ])
        : type === 'bill'
          ? autoTitle([x.bill?.vendor ?? facilityName])
          : autoTitle([x.otherSummary?.split(/[.:]/)[0], facilityName])
  return {
    type,
    typeOverridden: overridden,
    modelType: x.documentType,
    recordDate,
    documentDateRaw: x.documentDateRaw,
    title,
    patientName: x.patient.name,
    doctorName,
    doctorSpecialty: x.doctor?.specialty ?? null,
    facilityName,
    doctorMatch: await directoryMatch('doctors', ctx.familyId, doctorName),
    facilityMatch: await directoryMatch('facilities', ctx.familyId, facilityName),
    complaints: x.complaints,
    diagnoses: x.diagnoses,
    advisedTests: x.advisedTests,
    followUpText: x.followUp?.text ?? null,
    followUpDays: x.followUp?.afterDays ?? null,
    followUpDate: x.followUp?.date ?? null,
    medicines,
    tests,
    bill: x.bill ? { vendor: x.bill.vendor, items: x.bill.items, total: x.bill.total } : null,
    summary:
      x.otherSummary ??
      (x.imaging.length
        ? x.imaging
            .map((i) => i.impression)
            .filter(Boolean)
            .join('\n') || null
        : null),
    fieldConfidence,
    checks: lowConfidenceList({
      fieldConfidence: x.fieldConfidence,
      medicines: medicines.map((m) => ({ confidence: m.confidence, matched: m.matched, close: m.closeMatch === true })),
      tests: x.tests,
      dateMissing: recordDate === null,
    }),
    warnings: {
      nameMismatch:
        patientNameMismatch(x.patient.name, ctx.memberNames) && x.patient.name ? { docName: x.patient.name } : null,
      allergies: allergyHits,
      unreadable: x.unreadable,
      pagesNotRead: ctx.pagesNotRead,
    },
  }
}

const setStatus = (
  id: string,
  status: 'file_only' | 'failed' | 'needs_review',
  meta: Record<string, unknown>,
  extra: Partial<typeof records.$inferInsert> = {},
) =>
  db()
    .update(records)
    .set({ status, extractionMeta: meta, updatedAt: clock.now(), ...extra })
    .where(eq(records.id, id))

/** While a reading that was counted is under way, the record says so: a second run of the job never counts it again. */
const markCharged = (id: string) =>
  db()
    .update(records)
    .set({ extractionMeta: dsql`coalesce(${records.extractionMeta}, '{}'::jsonb) || '{"charged":true}'::jsonb` })
    .where(eq(records.id, id))

/**
 * AI step of process_upload: quota → extract → post-process → needs_review (or file_only / failed).
 * `signal` (the job's time limit) and the reading budget stop the model calls; the reading then fails and the
 * quota it took is given back.
 */
export async function runExtraction(
  recordId: string,
  opts: { chargeQuota?: boolean; signal?: AbortSignal | undefined } = {},
): Promise<void> {
  const [rec] = await db().select().from(records).where(eq(records.id, recordId))
  // only a document waiting to be read: a job run again after its reading ended (or was confirmed by hand) does nothing
  if (rec?.status !== 'processing') return
  // an upload on a lifetime plan was counted when it started; a retry later is counted like any other reading.
  // `charged` is left by a run that took the quota and was killed before it could finish or give it back.
  const { prepaid, charged, ...baseMeta } = (rec.extractionMeta ?? {}) as Record<string, unknown>
  const charge = opts.chargeQuota !== false && prepaid !== true
  let paid = charged === true
  if (!isAiReady()) {
    if (paid) await refundQuota(rec.familyId, 'ai_uploads')
    return void (await setStatus(recordId, 'file_only', { ...baseMeta, reason: 'ai_not_configured' }))
  }
  if (charge && !paid) {
    if (!(await takeQuota(rec.familyId, 'ai_uploads'))) {
      return void (await setStatus(recordId, 'file_only', { ...baseMeta, reason: 'quota_exhausted' }))
    }
    paid = true
    await markCharged(recordId)
  }
  const budget = AbortSignal.timeout(READING_BUDGET_MS)
  const signal = opts.signal ? AbortSignal.any([budget, opts.signal]) : budget
  const [m] = await db()
    .select({
      displayName: members.displayName,
      allergies: members.allergies,
      userName: users.name,
      tz: families.timezone,
    })
    .from(members)
    .leftJoin(users, eq(users.id, members.userId))
    .innerJoin(families, eq(families.id, members.familyId))
    .where(eq(members.id, rec.memberId))
  const files = await db()
    .select()
    .from(recordFiles)
    .where(eq(recordFiles.recordId, recordId))
    .orderBy(asc(recordFiles.pageIndex))
  const forAi = files.slice(0, MAX_AI_PAGES)
  const started = Date.now()
  try {
    const pages = await Promise.all(
      forAi.map(async (f) => ({
        mime: 'image/jpeg' as const,
        // the AI reads a level copy; the stored page stays as the user took it
        data: await straightenForAi(
          await getObjectBytes(f.mime === 'application/pdf' ? (f.previewKey ?? f.originalKey) : f.originalKey),
        ),
        originalName: f.originalName,
      })),
    )
    const extractor = getExtractor()
    const { result, usage } = await extractor.extract({
      pages,
      typeHint: (rec.typeHint as never) ?? null,
      memberName: m?.displayName ?? '',
      locale: 'bn',
      signal,
    })
    await logAiUsage(usage, 'extraction', { familyId: rec.familyId })
    let looked = 0
    const pick = extractor.pickMedicines?.bind(extractor)
    const secondLook: SecondLook | undefined = pick
      ? async (items) => {
          looked = items.length
          try {
            const r = await pick({ pages, items, signal })
            await logAiUsage(r.usage, 'extraction', { familyId: rec.familyId })
            return r.picks
          } catch (e) {
            // the first reading stands; the user checks these lines anyway
            logger().warn('medicine second look failed', { recordId, err: e instanceof Error ? e.message : 'error' })
            return items.map(() => null)
          }
        }
      : undefined
    const draft = await buildDraft(result, {
      secondLook,
      familyId: rec.familyId,
      typeHint: rec.typeHint,
      today: toLocalDate(clock.now(), m?.tz ?? 'Asia/Dhaka'),
      memberNames: [m?.displayName ?? '', m?.userName ?? ''],
      allergies: m?.allergies ?? [],
      pagesNotRead: Math.max(0, files.length - MAX_AI_PAGES),
    })
    await setStatus(
      recordId,
      'needs_review',
      {
        ...baseMeta,
        reason: null,
        model: usage.model,
        provider: usage.provider,
        promptVersion: usage.promptVersion ?? null,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        durationMs: Date.now() - started,
        secondLook: { lines: looked, picked: draft.medicines.filter((x) => x.secondLook).length },
      },
      {
        extraction: draft as unknown as Record<string, unknown>,
        type: draft.type,
        recordDate: draft.recordDate,
        title: draft.title,
      },
    )
    if (rec.createdByUserId) await notifyReviewReady(rec.createdByUserId)
  } catch (e) {
    if (paid) await refundQuota(rec.familyId, 'ai_uploads')
    logger().warn('extraction failed', { recordId, err: e instanceof Error ? e.message : String(e) })
    const reason = e instanceof ExtractionFailed ? 'unreadable' : signal.aborted ? 'timeout' : 'error'
    await setStatus(recordId, 'failed', { ...baseMeta, reason })
  }
}
