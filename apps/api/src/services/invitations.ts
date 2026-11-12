import { families, invitations, members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import type { Relation } from '@jotno/shared/schemas/family'
import type { InvitationDto } from '@jotno/shared/types/api'
import { and, count, eq, inArray } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Actor } from '../authz/actor'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { nextColorIndex } from './family'
import { moveMember } from './member-move'
import { assertMemberCapacity } from './plans'
import { carryLifetimeUsage } from './quota'
import { securityEvent } from './security-events'

export const INVITE_TTL_MS = 7 * 86_400_000

const inviter = alias(users, 'inviter')
const invitee = alias(users, 'invitee')

async function loadDtos(where: ReturnType<typeof and>, opts: { revealPhone: boolean }): Promise<InvitationDto[]> {
  const rows = await db()
    .select({
      inv: invitations,
      familyName: families.name,
      inviterName: inviter.name,
      inviteeName: invitee.name,
      inviteePhone: invitee.phone,
    })
    .from(invitations)
    .innerJoin(families, eq(families.id, invitations.familyId))
    .innerJoin(invitee, eq(invitee.id, invitations.inviteeUserId))
    .leftJoin(inviter, eq(inviter.id, invitations.invitedByUserId))
    .where(where)
  const now = clock.nowMs()
  return rows.map((r) => ({
    id: r.inv.id,
    familyName: r.familyName,
    invitedByName: r.inviterName,
    inviteeName: r.inviteeName,
    inviteePhone: opts.revealPhone ? r.inviteePhone : null,
    relation: r.inv.relation,
    status: r.inv.status === 'pending' && r.inv.expiresAt.getTime() <= now ? 'expired' : r.inv.status,
    expiresAt: r.inv.expiresAt.toISOString(),
  }))
}

async function familySize(familyId: string): Promise<number> {
  const [r] = await db().select({ n: count() }).from(members).where(eq(members.familyId, familyId))
  return r?.n ?? 0
}

/** Invite a user who already has an account. Only possible when they are alone in their own family (01 §3.4). */
export async function inviteExistingUser(
  actor: Actor,
  inviteeUserId: string,
  relation: Relation,
): Promise<InvitationDto> {
  const [m] = await db().select({ familyId: members.familyId }).from(members).where(eq(members.userId, inviteeUserId))
  if (!m || m.familyId === actor.familyId) throw new AppError(409, 'CONFLICT', 'Already in this family')
  if ((await familySize(m.familyId)) > 1) throw new AppError(409, 'ALREADY_IN_FAMILY', 'User belongs to another family')
  await assertMemberCapacity(actor.familyId)
  const pending = await loadDtos(
    and(
      eq(invitations.familyId, actor.familyId),
      eq(invitations.inviteeUserId, inviteeUserId),
      eq(invitations.status, 'pending'),
    ),
    { revealPhone: true },
  )
  const live = pending.find((p) => p.status === 'pending')
  if (live) return live
  const [row] = await db()
    .insert(invitations)
    .values({
      familyId: actor.familyId,
      invitedByUserId: actor.userId,
      inviteeUserId,
      relation,
      expiresAt: new Date(clock.nowMs() + INVITE_TTL_MS),
      createdAt: clock.now(),
    })
    .returning({ id: invitations.id })
  const [dto] = await loadDtos(eq(invitations.id, row?.id ?? ''), { revealPhone: true })
  if (!dto) throw new Error('invitation insert failed')
  return dto
}

export function listMyInvitations(actor: Actor): Promise<InvitationDto[]> {
  return loadDtos(and(eq(invitations.inviteeUserId, actor.userId), eq(invitations.status, 'pending')), {
    revealPhone: false,
  }).then((l) => l.filter((i) => i.status === 'pending'))
}

export function listFamilyInvitations(actor: Actor): Promise<InvitationDto[]> {
  return loadDtos(and(eq(invitations.familyId, actor.familyId), eq(invitations.status, 'pending')), {
    revealPhone: true,
  })
}

async function pendingForInvitee(actor: Actor, id: string) {
  const [inv] = await db()
    .select()
    .from(invitations)
    .where(and(eq(invitations.id, id), eq(invitations.inviteeUserId, actor.userId), eq(invitations.status, 'pending')))
  if (!inv) throw notFound()
  if (inv.expiresAt <= clock.now()) {
    await db().update(invitations).set({ status: 'expired' }).where(eq(invitations.id, id))
    throw new AppError(400, 'TOKEN_EXPIRED', 'Invitation expired')
  }
  return inv
}

export async function acceptInvitation(actor: Actor, id: string): Promise<void> {
  const inv = await pendingForInvitee(actor, id)
  if ((await familySize(actor.familyId)) > 1)
    throw new AppError(409, 'ALREADY_IN_FAMILY', 'Leave your current family first')
  await assertMemberCapacity(inv.familyId)
  await db().transaction(async (tx) => {
    await moveMember(
      tx,
      { memberId: actor.memberId, fromFamilyId: actor.familyId, toFamilyId: inv.familyId, userId: actor.userId },
      {
        role: 'member',
        relation: inv.relation,
        colorIndex: await nextColorIndex(inv.familyId, tx),
        updatedAt: clock.now(),
      },
    )
    await tx.update(invitations).set({ status: 'accepted' }).where(eq(invitations.id, id))
    await tx
      .update(invitations)
      .set({ status: 'cancelled' })
      .where(and(eq(invitations.inviteeUserId, actor.userId), eq(invitations.status, 'pending')))
    await carryLifetimeUsage(tx, actor.familyId, inv.familyId)
    // The invitee's old (now empty) family is removed.
    await tx.delete(families).where(eq(families.id, actor.familyId))
    await securityEvent(actor.userId, 'joined_family', {}, tx)
  })
}

export async function declineInvitation(actor: Actor, id: string): Promise<void> {
  await pendingForInvitee(actor, id)
  await db().update(invitations).set({ status: 'declined' }).where(eq(invitations.id, id))
}

export async function cancelInvitation(actor: Actor, id: string): Promise<void> {
  const rows = await db()
    .update(invitations)
    .set({ status: 'cancelled' })
    .where(
      and(eq(invitations.id, id), eq(invitations.familyId, actor.familyId), inArray(invitations.status, ['pending'])),
    )
    .returning({ id: invitations.id })
  if (rows.length === 0) throw notFound()
}
