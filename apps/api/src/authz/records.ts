import { members } from '@jotno/db/schema/identity'
import { records } from '@jotno/db/schema/records'
import { and, eq, inArray, or, type SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import { type DbOrTx, db } from '../db'
import { AppError, notFound } from '../http/errors'
import { type Actor, isFamilyAdmin } from './actor'

export const VISIBLE_STATUSES = ['confirmed', 'file_only'] as const

/**
 * The only way to scope record queries (03 §5.2): same family, and either shared with the family
 * or belonging to the actor's own member. Drafts are excluded unless asked for.
 */
export function visibleRecordsWhere(actor: Actor, opts: { includeDrafts?: boolean } = {}): SQL {
  const base = and(
    eq(records.familyId, actor.familyId),
    or(eq(records.visibility, 'family'), eq(records.memberId, actor.memberId)),
  )
  return opts.includeDrafts ? (base as SQL) : (and(base, inArray(records.status, [...VISIBLE_STATUSES])) as SQL)
}

/** Same rule for derived tables that carry denormalised family/member/visibility columns. */
export function visibleDerivedWhere(
  actor: Actor,
  cols: { familyId: PgColumn; memberId: PgColumn; visibility: PgColumn },
): SQL {
  return and(
    eq(cols.familyId, actor.familyId),
    or(eq(cols.visibility, 'family'), eq(cols.memberId, actor.memberId)),
  ) as SQL
}

type MemberLite = { id: string; familyId: string; userId: string | null; role: string }

/** Who may add/edit/delete records for a member (01 §3.6). */
export function canManageRecordsOf(actor: Actor, member: MemberLite): boolean {
  if (member.familyId !== actor.familyId) return false
  if (member.id === actor.memberId) return true
  return isFamilyAdmin(actor)
}

/** Private only by the member it belongs to, and only if that member has a login (01 §3.7). */
export function canSetPrivate(actor: Actor, record: { memberId: string }): boolean {
  return record.memberId === actor.memberId
}

export async function memberForRecords(actor: Actor, memberId: string, tx: DbOrTx = db()): Promise<MemberLite> {
  const [m] = await tx
    .select({ id: members.id, familyId: members.familyId, userId: members.userId, role: members.role })
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.familyId, actor.familyId)))
  if (!m) throw notFound()
  if (!canManageRecordsOf(actor, m)) throw new AppError(403, 'FORBIDDEN', 'Cannot add records for this member')
  return m
}

export type RecordRow = typeof records.$inferSelect

/** A visible record (drafts optional) or 404. */
export async function visibleRecord(
  actor: Actor,
  id: string,
  opts: { includeDrafts?: boolean } = {},
  tx: DbOrTx = db(),
): Promise<RecordRow> {
  const [r] = await tx
    .select()
    .from(records)
    .where(and(eq(records.id, id), visibleRecordsWhere(actor, opts)))
  if (!r) throw notFound()
  return r
}

/** A visible record the actor may edit, else 403 (404 if invisible). */
export async function editableRecord(
  actor: Actor,
  id: string,
  opts: { includeDrafts?: boolean } = {},
  tx: DbOrTx = db(),
): Promise<RecordRow> {
  const r = await visibleRecord(actor, id, opts, tx)
  const [m] = await tx
    .select({ id: members.id, familyId: members.familyId, userId: members.userId, role: members.role })
    .from(members)
    .where(eq(members.id, r.memberId))
  if (!m || !canManageRecordsOf(actor, m)) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this record')
  return r
}
