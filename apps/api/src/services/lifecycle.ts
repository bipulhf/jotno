import { families, members, sessions, users } from '@jotno/db/schema/identity'
import { recordFiles, records } from '@jotno/db/schema/records'
import { reminderRecipients, reminders } from '@jotno/db/schema/reminders'
import { clock } from '@jotno/shared/clock'
import { defaultFamilyName } from '@jotno/shared/schemas/family'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { type Actor, isFamilyAdmin } from '../authz/actor'
import { db, type Tx } from '../db'
import { AppError, notFound } from '../http/errors'
import { enqueue } from '../jobs/queue'
import { moveMember } from './member-move'
import { carryLifetimeUsage } from './quota'
import { recomputeStorage } from './register-scoped'
import { securityEvent } from './security-events'

/** Words that confirm deleting an account (01 §3.9). */
export const DELETE_WORDS = ['DELETE', 'মুছে ফেলুন']

const norm = (s: string) => s.trim().toLocaleLowerCase()

/** Stored files of these members (originals and variants), for deletion after the transaction. */
async function fileKeysOf(tx: Tx, where: ReturnType<typeof eq>): Promise<string[]> {
  const rows = await tx
    .select({ o: recordFiles.originalKey, p: recordFiles.previewKey, t: recordFiles.thumbKey })
    .from(recordFiles)
    .innerJoin(records, eq(records.id, recordFiles.recordId))
    .where(where)
  return [...new Set(rows.flatMap((r) => [r.o, r.p, r.t]).filter((k): k is string => Boolean(k)))]
}

/**
 * A login member leaves, or is removed (01 §3.8): they move into a new family of their own with all
 * their records; reminders where they were only a recipient in the old family stop reaching them.
 */
async function moveOut(
  memberId: string,
  userId: string,
  fromFamilyId: string,
  notice: 'moved_to_new_family' | 'removed_from_family',
) {
  await db().transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.id, userId))
    const [oldFam] = await tx.select().from(families).where(eq(families.id, fromFamilyId))
    if (!u || !oldFam) throw notFound()
    const now = clock.now()
    const [fam] = await tx
      .insert(families)
      .values({ name: defaultFamilyName(u.name, u.locale), ownerUserId: userId, createdAt: now, updatedAt: now })
      .returning({ id: families.id })
    if (!fam) throw new Error('family insert failed')
    await carryLifetimeUsage(tx, fromFamilyId, fam.id)
    // they stop receiving the old family's reminders about other people
    const others = await tx
      .select({ id: reminders.id })
      .from(reminders)
      .where(and(eq(reminders.familyId, fromFamilyId), ne(reminders.memberId, memberId)))
    if (others.length)
      await tx.delete(reminderRecipients).where(
        and(
          eq(reminderRecipients.userId, userId),
          inArray(
            reminderRecipients.reminderId,
            others.map((r) => r.id),
          ),
        ),
      )
    await moveMember(
      tx,
      { memberId, fromFamilyId, toFamilyId: fam.id, userId },
      { role: 'owner', relation: 'self', colorIndex: 0, updatedAt: now },
    )
    await tx
      .update(users)
      .set({ notice: { kind: notice, at: now.toISOString(), familyName: oldFam.name }, updatedAt: now })
      .where(eq(users.id, userId))
    await securityEvent(userId, notice === 'moved_to_new_family' ? 'left_family' : 'removed_from_family', {}, tx)
  })
}

/** Settings → Family → Leave (non-owner with a login). */
export async function leaveFamily(actor: Actor): Promise<void> {
  if (actor.role === 'owner') throw new AppError(409, 'OWNER_CANNOT_LEAVE', 'Transfer ownership first')
  await moveOut(actor.memberId, actor.userId, actor.familyId, 'moved_to_new_family')
}

/**
 * Admin removes a member (01 §3.8): a login member keeps their records in a family of their own;
 * a profile-only member is deleted with all their records after typing their name.
 */
export async function removeMember(
  actor: Actor,
  memberId: string,
  confirm: string | undefined,
): Promise<'moved' | 'deleted'> {
  const [m] = await db()
    .select()
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.familyId, actor.familyId)))
  if (!m) throw notFound()
  if (!isFamilyAdmin(actor)) throw new AppError(403, 'FORBIDDEN', 'Only admins can remove members')
  if (m.id === actor.memberId) throw new AppError(409, 'CONFLICT', 'Use "Leave family" for yourself')
  if (m.role === 'owner') throw new AppError(403, 'FORBIDDEN', 'The owner cannot be removed')
  if (m.role === 'admin' && actor.role !== 'owner')
    throw new AppError(403, 'FORBIDDEN', 'Only the owner removes admins')
  if (m.userId) {
    await moveOut(m.id, m.userId, actor.familyId, 'removed_from_family')
    return 'moved'
  }
  if (!confirm || norm(confirm) !== norm(m.displayName))
    throw new AppError(400, 'VALIDATION_FAILED', 'Type the member name to confirm', { field: 'confirm' })
  await db().transaction(async (tx) => {
    const keys = await fileKeysOf(tx, eq(records.memberId, m.id))
    await tx.delete(members).where(eq(members.id, m.id))
    await recomputeStorage(tx, [actor.familyId])
    const all = m.photoKey ? [...keys, m.photoKey] : keys
    if (all.length) await enqueue('delete_objects', { keys: all }, { tx, priority: 8 })
  })
  return 'deleted'
}

/** Everything of a family: members, records, files, and every login in it (01 §3.8). */
async function wipeFamily(tx: Tx, familyId: string): Promise<void> {
  const keys = await fileKeysOf(tx, eq(records.familyId, familyId))
  const ms = await tx
    .select({ userId: members.userId, photo: members.photoKey })
    .from(members)
    .where(eq(members.familyId, familyId))
  const userIds = ms.map((m) => m.userId).filter((x): x is string => Boolean(x))
  const photos = ms.map((m) => m.photo).filter((x): x is string => Boolean(x))
  await tx.delete(families).where(eq(families.id, familyId))
  if (userIds.length) {
    await tx.delete(sessions).where(inArray(sessions.userId, userIds))
    await tx.delete(users).where(inArray(users.id, userIds))
  }
  const all = [...keys, ...photos]
  if (all.length) await enqueue('delete_objects', { keys: all }, { tx, priority: 8 })
}

/** Owner deletes the whole family after typing its name. */
export async function deleteFamily(actor: Actor, confirm: string): Promise<void> {
  if (actor.role !== 'owner') throw new AppError(403, 'FORBIDDEN', 'Only the owner can delete the family')
  const [fam] = await db().select().from(families).where(eq(families.id, actor.familyId))
  if (!fam) throw notFound()
  if (norm(confirm) !== norm(fam.name))
    throw new AppError(400, 'VALIDATION_FAILED', 'Type the family name to confirm', { field: 'confirm' })
  await db().transaction((tx) => wipeFamily(tx, actor.familyId))
}

/**
 * Delete my account (01 §3.9): the user, their member row, records, files, chats, push subscriptions and
 * sessions. An owner with others in the family transfers ownership first; an owner alone deletes the family.
 */
export async function deleteAccount(actor: Actor, confirm: string): Promise<void> {
  if (!DELETE_WORDS.some((w) => norm(w) === norm(confirm)))
    throw new AppError(400, 'VALIDATION_FAILED', 'Type the word to confirm', { field: 'confirm' })
  const others = await db()
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.familyId, actor.familyId), ne(members.id, actor.memberId)))
  if (actor.role === 'owner' && others.length)
    throw new AppError(409, 'OWNER_CANNOT_LEAVE', 'Transfer ownership before deleting your account')
  await db().transaction(async (tx) => {
    if (actor.role === 'owner') return wipeFamily(tx, actor.familyId)
    const [m] = await tx.select({ photo: members.photoKey }).from(members).where(eq(members.id, actor.memberId))
    const keys = await fileKeysOf(tx, eq(records.memberId, actor.memberId))
    await tx.delete(members).where(eq(members.id, actor.memberId))
    await tx.delete(sessions).where(eq(sessions.userId, actor.userId))
    await tx.delete(users).where(eq(users.id, actor.userId))
    await recomputeStorage(tx, [actor.familyId])
    const all = m?.photo ? [...keys, m.photo] : keys
    if (all.length) await enqueue('delete_objects', { keys: all }, { tx, priority: 8 })
  })
}
