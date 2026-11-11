import { episodes, recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { addDays } from '@jotno/shared/dates'
import { parseDosePattern } from '@jotno/shared/rx/dose'
import type { ConfirmInput } from '@jotno/shared/schemas/records'
import type { ConfirmResult, ReviewDraft, ReviewDto, SuggestedReminder } from '@jotno/shared/types/review'
import { and, asc, eq } from 'drizzle-orm'
import type { z } from 'zod'
import type { Actor } from '../authz/actor'
import { editableRecord, memberForRecords } from '../authz/records'
import { db } from '../db'
import { AppError } from '../http/errors'
import { enqueue } from '../jobs/queue'
import { recordCorrections } from './ai-quality'
import { writeDetails } from './record-details'
import { recordChanged } from './record-events'

type Confirm = z.output<typeof ConfirmInput>
const DRAFT_STATES = ['needs_review', 'failed', 'file_only'] as const

export async function getReview(actor: Actor, id: string): Promise<ReviewDto> {
  const r = await editableRecord(actor, id, { includeDrafts: true })
  const files = await db()
    .select()
    .from(recordFiles)
    .where(eq(recordFiles.recordId, id))
    .orderBy(asc(recordFiles.pageIndex))
  return {
    recordId: r.id,
    memberId: r.memberId,
    status: r.status,
    files: files.map((f) => ({
      id: f.id,
      pageIndex: f.pageIndex,
      mime: f.mime,
      width: f.width,
      height: f.height,
      ready: f.previewKey !== null,
    })),
    draft: r.status === 'needs_review' ? ((r.extraction as unknown as ReviewDraft | null) ?? null) : null,
    failureReason: ((r.extractionMeta as { reason?: string } | null)?.reason ?? null) as string | null,
    createdAt: r.createdAt.toISOString(),
  }
}

/** Reminder suggestions are computed, never saved here (05 §1.5, 01 §5.4). */
export function suggestReminders(d: Confirm['details'], recordDate: string, today: string): SuggestedReminder[] {
  const out: SuggestedReminder[] = []
  const start = recordDate > today ? recordDate : today
  d.medicines.forEach((m, i) => {
    const dose = parseDosePattern(m.dosePattern ?? m.rawText)
    if (!dose?.slots.length) return
    if (!m.isContinuing && !m.durationDays) return
    const end = m.isContinuing ? null : addDays(recordDate, (m.durationDays ?? 1) - 1)
    if (end && end < today) return
    out.push({
      kind: 'medicine',
      label: m.brand ?? m.rawText,
      prescriptionItemIndex: i,
      dosePattern: dose.normalized,
      slots: dose.slots,
      start,
      end,
    })
  })
  const due = d.followUpDate ?? (d.followUpDays ? addDays(recordDate, d.followUpDays) : null)
  if (due && due > today) out.push({ kind: 'follow_up', label: d.followUpText ?? '', at: due })
  return out
}

export async function confirmRecord(actor: Actor, id: string, input: Confirm): Promise<ConfirmResult> {
  const rec = await editableRecord(actor, id, { includeDrafts: true })
  if (!(DRAFT_STATES as readonly string[]).includes(rec.status))
    throw new AppError(409, 'CONFLICT', 'Already confirmed')
  if (input.memberId && input.memberId !== rec.memberId) await memberForRecords(actor, input.memberId)
  const memberId = input.memberId ?? rec.memberId
  const now = clock.now()
  await db().transaction(async (tx) => {
    const [updated] = await tx
      .update(records)
      .set({
        memberId,
        type: input.type,
        recordDate: input.recordDate,
        title: input.title?.trim() || rec.title,
        notes: input.notes ?? rec.notes,
        visibility: memberId === rec.memberId ? rec.visibility : 'family',
        status: 'confirmed',
        confirmedAt: now,
        confirmedByUserId: actor.userId,
        updatedAt: now,
      })
      .where(eq(records.id, id))
      .returning()
    if (!updated) throw new Error('confirm failed')
    await writeDetails(tx, updated, input.details)
  })
  await recordChanged(id)
  if (rec.status === 'needs_review') await recordCorrections(rec, input)
  const today = now.toISOString().slice(0, 10)
  const eps = await db()
    .select({ id: episodes.id, title: episodes.title })
    .from(episodes)
    .where(and(eq(episodes.memberId, memberId), eq(episodes.status, 'ongoing'), eq(episodes.familyId, actor.familyId)))
  return {
    recordId: id,
    suggestedReminders: input.type === 'prescription' ? suggestReminders(input.details, input.recordDate, today) : [],
    episodeSuggestions: eps,
  }
}

export async function saveFileOnly(actor: Actor, id: string): Promise<void> {
  const rec = await editableRecord(actor, id, { includeDrafts: true })
  if (!(DRAFT_STATES as readonly string[]).includes(rec.status)) throw new AppError(409, 'CONFLICT', 'Not a draft')
  await db().update(records).set({ status: 'file_only', updatedAt: clock.now() }).where(eq(records.id, id))
  await recordChanged(id)
}

/** Re-run AI reading: counts as a new AI upload (01 §5.4). */
export async function retryExtraction(actor: Actor, id: string): Promise<void> {
  const rec = await editableRecord(actor, id, { includeDrafts: true })
  if (!(DRAFT_STATES as readonly string[]).includes(rec.status)) throw new AppError(409, 'CONFLICT', 'Not a draft')
  await db().update(records).set({ status: 'processing', updatedAt: clock.now() }).where(eq(records.id, id))
  await enqueue('extract_record', { recordId: id }, { priority: 2 })
}
