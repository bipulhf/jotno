import { families, members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { ageInYears } from '@jotno/shared/dates'
import { e164ToLocal } from '@jotno/shared/phone'
import type { AddMemberInput, UpdateFamilyInput, UpdateMemberInput } from '@jotno/shared/schemas/family'
import type { AddMemberResult, FamilyDto, MemberDto } from '@jotno/shared/types/api'
import { and, asc, eq } from 'drizzle-orm'
import type { z } from 'zod'
import { hashPassword } from '../auth/password'
import { type Actor, isFamilyAdmin } from '../authz/actor'
import { type DbOrTx, db } from '../db'
import { AppError, notFound } from '../http/errors'
import { reindexMembers } from './indexing'
import { inviteExistingUser } from './invitations'
import { toMemberDto } from './member-dto'
import { assertMemberCapacity, familyPlan } from './plans'

type AddMember = z.output<typeof AddMemberInput>
type UpdateMember = z.output<typeof UpdateMemberInput>
type UpdateFamily = z.output<typeof UpdateFamilyInput>

export async function nextColorIndex(familyId: string, tx: DbOrTx = db()): Promise<number> {
  const rows = await tx.select({ c: members.colorIndex }).from(members).where(eq(members.familyId, familyId))
  const used = new Set(rows.map((r) => r.c))
  for (let i = 0; i < 16; i++) if (!used.has(i)) return i
  return rows.length % 16
}

function birthFields(dob: string | null | undefined, approxAge: number | null | undefined) {
  if (dob) return { dob, approxBirthYear: null }
  if (approxAge !== null && approxAge !== undefined) {
    return { dob: null, approxBirthYear: Number(clock.now().toISOString().slice(0, 4)) - approxAge }
  }
  return {}
}

/** A member of the actor's family, or 404 (also for other families' ids). */
export async function memberInFamily(actor: Actor, memberId: string, tx: DbOrTx = db()) {
  const [row] = await tx
    .select({ m: members, phone: users.phone })
    .from(members)
    .leftJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.id, memberId), eq(members.familyId, actor.familyId)))
  if (!row) throw notFound()
  return row
}

const reveal = (actor: Actor, memberId: string) => isFamilyAdmin(actor) || actor.memberId === memberId

export async function getMember(actor: Actor, memberId: string): Promise<MemberDto> {
  const row = await memberInFamily(actor, memberId)
  return toMemberDto(row.m, row.phone ? { phone: row.phone } : null, { revealPhone: reveal(actor, memberId) })
}

export async function getFamily(actor: Actor): Promise<FamilyDto> {
  const [fam] = await db().select().from(families).where(eq(families.id, actor.familyId))
  if (!fam) throw notFound()
  const plan = await familyPlan(actor.familyId)
  const rows = await db()
    .select({ m: members, phone: users.phone })
    .from(members)
    .leftJoin(users, eq(users.id, members.userId))
    .where(eq(members.familyId, actor.familyId))
    .orderBy(asc(members.createdAt))
  return {
    id: fam.id,
    name: fam.name,
    planCode: plan.code,
    planName: { en: plan.nameEn, bn: plan.nameBn },
    planExpiresAt: fam.planExpiresAt?.toISOString() ?? null,
    limits: plan.limits,
    reminderSlots: fam.reminderSlots,
    members: rows.map((r) =>
      toMemberDto(r.m, r.phone ? { phone: r.phone } : null, { revealPhone: reveal(actor, r.m.id) }),
    ),
  }
}

export async function updateFamily(actor: Actor, input: UpdateFamily): Promise<void> {
  await db()
    .update(families)
    .set({ ...input, updatedAt: clock.now() })
    .where(eq(families.id, actor.familyId))
}

export async function addMember(actor: Actor, input: AddMember): Promise<AddMemberResult> {
  if (input.kind === 'login') {
    const [existing] = await db().select({ id: users.id }).from(users).where(eq(users.phone, input.phone))
    if (existing) {
      const invitation = await inviteExistingUser(actor, existing.id, input.relation)
      return { kind: 'invited', invitation }
    }
  }
  await assertMemberCapacity(actor.familyId)
  const member = await db().transaction(async (tx) => {
    let userId: string | null = null
    if (input.kind === 'login') {
      const now = clock.now()
      const [u] = await tx
        .insert(users)
        .values({
          phone: input.phone,
          name: input.name,
          passwordHash: await hashPassword(e164ToLocal(input.phone)),
          mustChangePassword: true,
          locale: actor.locale,
          consentTermsAt: now,
          consentAiAt: now,
        })
        .returning({ id: users.id })
      userId = u?.id ?? null
    }
    const [m] = await tx
      .insert(members)
      .values({
        familyId: actor.familyId,
        userId,
        role: userId ? 'member' : 'profile',
        displayName: input.name,
        relation: input.relation,
        sex: input.sex ?? null,
        colorIndex: await nextColorIndex(actor.familyId, tx),
        ...birthFields(input.dob, input.approxAge),
      })
      .returning()
    if (!m) throw new Error('member insert failed')
    return m
  })
  const phone = input.kind === 'login' ? input.phone : null
  return {
    kind: 'created',
    member: toMemberDto(member, phone ? { phone } : null, { revealPhone: true }),
    tempPassword: phone ? e164ToLocal(phone) : null,
  }
}

export async function updateMember(actor: Actor, memberId: string, input: UpdateMember): Promise<MemberDto> {
  const row = await memberInFamily(actor, memberId)
  if (!isFamilyAdmin(actor) && actor.memberId !== memberId)
    throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
  const patch: Partial<typeof members.$inferInsert> = { updatedAt: clock.now() }
  if (input.name !== undefined) patch.displayName = input.name
  if (input.relation !== undefined) patch.relation = input.relation
  if (input.sex !== undefined) patch.sex = input.sex
  if (input.bloodGroup !== undefined) patch.bloodGroup = input.bloodGroup
  if (input.allergies !== undefined)
    patch.allergies = input.allergies.map((a) => ({
      name: a.name,
      severity: a.severity,
      drugId: a.drugId ?? null,
      reaction: a.reaction ?? null,
    }))
  if (input.conditions !== undefined)
    patch.conditions = input.conditions.map((c) => ({
      name: c.name,
      sinceYear: c.sinceYear ?? null,
      note: c.note ?? null,
    }))
  if (input.colorIndex !== undefined) patch.colorIndex = input.colorIndex
  if (input.dob !== undefined || input.approxAge !== undefined)
    Object.assign(patch, birthFields(input.dob, input.approxAge))
  if (input.dob === null && input.approxAge === null) Object.assign(patch, { dob: null, approxBirthYear: null })
  if (input.heightCm !== undefined || input.weightKg !== undefined) {
    if (input.heightCm !== undefined) patch.heightCm = input.heightCm === null ? null : String(input.heightCm)
    if (input.weightKg !== undefined) patch.weightKg = input.weightKg === null ? null : String(input.weightKg)
    patch.bodyUpdatedAt = clock.now().toISOString().slice(0, 10)
  }
  const [m] = await db().update(members).set(patch).where(eq(members.id, memberId)).returning()
  if (!m) throw notFound()
  // search text carries the member's name and relation words
  if (input.name !== undefined || input.relation !== undefined) await reindexMembers([memberId])
  return toMemberDto(m, row.phone ? { phone: row.phone } : null, { revealPhone: reveal(actor, memberId) })
}

export async function upgradeMember(actor: Actor, memberId: string, phone: string): Promise<AddMemberResult> {
  const row = await memberInFamily(actor, memberId)
  if (row.m.userId) throw new AppError(409, 'CONFLICT', 'Member already has a login')
  const [existing] = await db().select({ id: users.id }).from(users).where(eq(users.phone, phone))
  if (existing) throw new AppError(409, 'PHONE_TAKEN', 'Phone already registered', { field: 'phone' })
  const now = clock.now()
  const member = await db().transaction(async (tx) => {
    const [u] = await tx
      .insert(users)
      .values({
        phone,
        name: row.m.displayName,
        passwordHash: await hashPassword(e164ToLocal(phone)),
        mustChangePassword: true,
        locale: actor.locale,
        consentTermsAt: now,
        consentAiAt: now,
      })
      .returning({ id: users.id })
    const [m] = await tx
      .update(members)
      .set({ userId: u?.id ?? null, role: 'member', updatedAt: now })
      .where(eq(members.id, memberId))
      .returning()
    if (!m) throw notFound()
    return m
  })
  return {
    kind: 'created',
    member: toMemberDto(member, { phone }, { revealPhone: true }),
    tempPassword: e164ToLocal(phone),
  }
}

export async function setRole(actor: Actor, memberId: string, role: 'admin' | 'member'): Promise<void> {
  const row = await memberInFamily(actor, memberId)
  if (!row.m.userId || row.m.role === 'owner') throw new AppError(409, 'CONFLICT', 'Role cannot be changed')
  await db().update(members).set({ role, updatedAt: clock.now() }).where(eq(members.id, memberId))
}

export async function transferOwnership(actor: Actor, memberId: string): Promise<void> {
  const row = await memberInFamily(actor, memberId)
  if (row.m.id === actor.memberId || !row.m.userId || row.m.role !== 'admin') {
    throw new AppError(409, 'CONFLICT', 'New owner must be another admin with a login')
  }
  await db().transaction(async (tx) => {
    await tx.update(members).set({ role: 'admin' }).where(eq(members.id, actor.memberId))
    await tx.update(members).set({ role: 'owner' }).where(eq(members.id, memberId))
    await tx
      .update(families)
      .set({ ownerUserId: row.m.userId, updatedAt: clock.now() })
      .where(eq(families.id, actor.familyId))
  })
}

/** Who may reset whose password (01 §3.6): owner → anyone else; admin → anyone except the owner. */
export async function assertCanResetPassword(actor: Actor, memberId: string): Promise<string> {
  const row = await memberInFamily(actor, memberId)
  if (!row.m.userId || row.m.id === actor.memberId) throw new AppError(409, 'CONFLICT', 'No login to reset')
  if (row.m.role === 'owner' && actor.role !== 'owner') throw new AppError(403, 'FORBIDDEN', 'Cannot reset the owner')
  return row.m.userId
}

export function memberAge(m: { dob: string | null; approxBirthYear: number | null }, today: string): number | null {
  if (m.dob) return ageInYears(m.dob, today)
  if (m.approxBirthYear) return Number(today.slice(0, 4)) - m.approxBirthYear
  return null
}
